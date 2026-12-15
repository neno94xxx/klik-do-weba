create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  phone_number_id text not null,
  access_token text,
  is_active boolean not null default true,
  ai_delay_seconds integer default 300 check (ai_delay_seconds >= 0),
  system_prompt text not null default '',
  knowledge_base text not null default ''
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id),
  customer_phone text not null,
  ai_paused boolean not null default false,
  last_customer_message_at timestamptz,
  last_owner_reply_at timestamptz
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id),
  wa_message_id text not null,
  sender text not null check (sender in ('customer', 'owner', 'ai')),
  content text not null,
  created_at timestamptz not null default clock_timestamp()
);

alter table public.messages add column if not exists ai_reply_claimed_at timestamptz;
create unique index if not exists tenants_phone_number_id_key on public.tenants (phone_number_id);
create unique index if not exists conversations_tenant_id_customer_phone_key
  on public.conversations (tenant_id, customer_phone);
create unique index if not exists messages_wa_message_id_key on public.messages (wa_message_id);
create index if not exists messages_conversation_history_idx
  on public.messages (conversation_id, created_at desc, id desc);

alter table public.tenants enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
grant select, insert, update on public.tenants, public.conversations, public.messages to service_role;

-- Lock the conversation before assigning timestamps so concurrent events have a stable order.
create or replace function public.record_whatsapp_message(
  p_phone_number_id text,
  p_customer_phone text,
  p_wa_message_id text,
  p_sender text,
  p_content text
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_tenant public.tenants%rowtype;
  v_conversation public.conversations%rowtype;
  v_message_id uuid;
  v_received_at timestamptz;
begin
  if p_sender not in ('customer', 'owner') then
    raise exception 'Unsupported WhatsApp sender';
  end if;

  select * into v_tenant from public.tenants
    where phone_number_id = p_phone_number_id and is_active is true;
  if not found or exists (select 1 from public.messages where wa_message_id = p_wa_message_id) then
    return null;
  end if;

  if p_sender = 'customer' then
    insert into public.conversations (tenant_id, customer_phone)
      values (v_tenant.id, p_customer_phone)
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
    update public.conversations set last_owner_reply_at = v_received_at where id = v_conversation.id;
    return null;
  end if;

  update public.conversations set last_customer_message_at = v_received_at where id = v_conversation.id;
  if v_conversation.ai_paused then return null; end if;

  return jsonb_build_object(
    'conversationId', v_conversation.id,
    'messageId', v_message_id,
    'triggeredAt', v_received_at,
    'delay', coalesce(v_tenant.ai_delay_seconds, 300)
  );
end;
$$;

-- The final check reserves the outgoing send under the same lock used by customer and owner events.
create or replace function public.check_whatsapp_reply(
  p_conversation_id uuid,
  p_message_id uuid,
  p_triggered_at timestamptz,
  p_claim boolean
) returns text
language plpgsql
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
  if v_latest_message.id <> p_message_id or v_latest_message.created_at is distinct from p_triggered_at then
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
