import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ScheduledReply } from "./qstash";

type Tenant = {
  id: string;
  whatsapp_phone_number_id: string;
  whatsapp_access_token: string | null;
  is_active: boolean;
  ai_delay_seconds: number | null;
  system_prompt: string;
  knowledge_base: string;
};

type Conversation = {
  id: string;
  tenant_id: string;
  customer_phone: string;
  ai_paused: boolean;
  last_customer_message_at: string | null;
  last_owner_reply_at: string | null;
  updated_at: string;
};

type Message = {
  id: string;
  conversation_id: string;
  wa_message_id: string | null;
  sender: "customer" | "owner" | "ai";
  content: string;
  created_at: string;
  ai_reply_claimed_at: string | null;
};

type Table<Row, Relationships = []> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

type Database = {
  public: {
    Tables: {
      tenants: Table<Tenant>;
      conversations: Table<Conversation, [{
        foreignKeyName: "conversations_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "tenants";
        referencedColumns: ["id"];
      }]>;
      messages: Table<Message>;
    };
    Views: Record<never, never>;
    Functions: {
      record_whatsapp_message: {
        Args: {
          p_phone_number_id: string;
          p_customer_phone: string;
          p_wa_message_id: string;
          p_sender: "customer" | "owner";
          p_content: string;
        };
        Returns: ScheduledReply | null;
      };
      check_whatsapp_reply: {
        Args: {
          p_conversation_id: string;
          p_message_id: string;
          p_triggered_at: string;
          p_claim: boolean;
        };
        Returns: string | null;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

let serverClient: SupabaseClient<Database> | undefined;

export function getSupabaseServerClient() {
  if (!serverClient) {
    const url = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceRoleKey) {
      throw new Error("Nedostaje SUPABASE_URL ili SUPABASE_SERVICE_ROLE_KEY.");
    }

    serverClient = createClient<Database>(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
  }

  return serverClient;
}

export async function recordWhatsAppMessage(args: Database["public"]["Functions"]["record_whatsapp_message"]["Args"]) {
  const { data, error } = await getSupabaseServerClient().rpc("record_whatsapp_message", args);
  if (error) throw new Error(`Upis WhatsApp poruke nije uspio (${error.code}).`);
  return data;
}
