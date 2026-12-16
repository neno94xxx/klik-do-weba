begin;

-- Databases created by the initial migration use the shorter column names.
do $$
begin
  if not exists (select 1 from pg_attribute where attrelid = 'public.tenants'::regclass
                 and attname = 'whatsapp_phone_number_id' and not attisdropped) then
    alter table public.tenants rename column phone_number_id to whatsapp_phone_number_id;
  end if;

  if not exists (select 1 from pg_attribute where attrelid = 'public.tenants'::regclass
                 and attname = 'whatsapp_access_token' and not attisdropped) then
    alter table public.tenants rename column access_token to whatsapp_access_token;
  end if;

  if not exists (select 1 from pg_attribute where attrelid = 'public.messages'::regclass
                 and attname = 'id' and atthasdef) then
    alter table public.messages alter column id set default gen_random_uuid();
  end if;

  if not exists (select 1 from pg_attribute where attrelid = 'public.messages'::regclass
                 and attname = 'created_at' and atthasdef) then
    alter table public.messages alter column created_at set default clock_timestamp();
  end if;

  if not exists (
    select 1 from pg_constraint
    where contype = 'f' and conrelid = 'public.conversations'::regclass
      and confrelid = 'public.tenants'::regclass
      and conkey = array[(select attnum from pg_attribute
                         where attrelid = 'public.conversations'::regclass and attname = 'tenant_id')]
      and confkey = array[(select attnum from pg_attribute
                          where attrelid = 'public.tenants'::regclass and attname = 'id')]
  ) then
    alter table public.conversations add constraint conversations_whatsapp_tenant_fkey
      foreign key (tenant_id) references public.tenants(id) not valid;
  end if;
end;
$$;

alter table public.conversations add column if not exists updated_at timestamptz not null default clock_timestamp();
alter table public.messages add column if not exists ai_reply_claimed_at timestamptz;

create unique index if not exists tenants_phone_number_id_key on public.tenants (whatsapp_phone_number_id);
create unique index if not exists conversations_tenant_id_customer_phone_key
  on public.conversations (tenant_id, customer_phone);
create unique index if not exists messages_wa_message_id_key on public.messages (wa_message_id);
create index if not exists messages_conversation_history_idx
  on public.messages (conversation_id, created_at desc, id desc);

grant select on public.tenants to service_role;
grant select, insert, update on public.conversations, public.messages to service_role;

create or replace function public.record_whatsapp_message(
  p_phone_number_id text,
  p_customer_phone text,
  p_wa_message_id text,
  p_sender text,
  p_content text
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tenant public.tenants%rowtype;
  v_conversation public.conversations%rowtype;
  v_message_id uuid;
  v_received_at timestamptz;
begin
  if p_sender is null or p_sender not in ('customer', 'owner') then
    raise exception 'Unsupported WhatsApp sender';
  end if;

  select * into v_tenant from public.tenants
    where whatsapp_phone_number_id = p_phone_number_id and is_active is true;
  if not found or exists (select 1 from public.messages where wa_message_id = p_wa_message_id) then
    return null;
  end if;

  if p_sender = 'customer' then
    insert into public.conversations (id, tenant_id, customer_phone, ai_paused, updated_at)
      values (gen_random_uuid(), v_tenant.id, p_customer_phone, false, clock_timestamp())
      on conflict (tenant_id, customer_phone) do nothing;
  end if;

  select * into v_conversation from public.conversations
    where tenant_id = v_tenant.id and customer_phone = p_customer_phone
    for update;
  if not found then return null; end if;

  v_received_at := greatest(
    clock_timestamp(),
    greatest(v_conversation.last_customer_message_at, v_conversation.last_owner_reply_at) + interval '1 microsecond'
  );

  insert into public.messages (conversation_id, wa_message_id, sender, content, created_at)
    values (v_conversation.id, p_wa_message_id, p_sender, p_content, v_received_at)
    on conflict (wa_message_id) do nothing
    returning id into v_message_id;
  if not found then return null; end if;

  if p_sender = 'owner' then
    update public.conversations set last_owner_reply_at = v_received_at, updated_at = v_received_at
      where id = v_conversation.id;
    return null;
  end if;

  update public.conversations set last_customer_message_at = v_received_at, updated_at = v_received_at
    where id = v_conversation.id;
  if v_conversation.ai_paused then return null; end if;

  return jsonb_build_object(
    'conversationId', v_conversation.id,
    'messageId', v_message_id,
    'triggeredAt', v_received_at,
    'delay', coalesce(v_tenant.ai_delay_seconds, 300)
  );
end;
$$;

create or replace function public.check_whatsapp_reply(
  p_conversation_id uuid,
  p_message_id uuid,
  p_triggered_at timestamptz,
  p_claim boolean
) returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_conversation public.conversations%rowtype;
  v_latest_message public.messages%rowtype;
begin
  select * into v_conversation from public.conversations where id = p_conversation_id for update;
  if not found then return 'conversation_missing'; end if;

  if not exists (select 1 from public.tenants where id = v_conversation.tenant_id and is_active is true) then
    return 'tenant_inactive';
  end if;
  if v_conversation.ai_paused is not false then return 'ai_paused'; end if;
  if v_conversation.last_customer_message_at > p_triggered_at then return 'newer_customer_message'; end if;
  if v_conversation.last_owner_reply_at >= p_triggered_at then return 'owner_replied'; end if;

  select * into v_latest_message from public.messages
    where conversation_id = p_conversation_id order by created_at desc, id desc limit 1;
  if not found then return 'no_messages'; end if;
  if v_latest_message.sender = 'owner' then return 'owner_replied'; end if;
  if v_latest_message.sender = 'ai' then return 'ai_replied'; end if;
  if v_latest_message.id <> p_message_id or v_conversation.last_customer_message_at is distinct from p_triggered_at then
    return 'stale_message';
  end if;
  if v_latest_message.ai_reply_claimed_at is not null then return 'reply_already_claimed'; end if;

  if p_claim then
    update public.messages set ai_reply_claimed_at = clock_timestamp() where id = v_latest_message.id;
  end if;
  return null;
end;
$$;

revoke execute on function public.record_whatsapp_message(text, text, text, text, text)
  from public, anon, authenticated;
revoke execute on function public.check_whatsapp_reply(uuid, uuid, timestamptz, boolean)
  from public, anon, authenticated;
grant execute on function public.record_whatsapp_message(text, text, text, text, text) to service_role;
grant execute on function public.check_whatsapp_reply(uuid, uuid, timestamptz, boolean) to service_role;

notify pgrst, 'reload schema';

commit;
