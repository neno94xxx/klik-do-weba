import { createHmac, timingSafeEqual } from "node:crypto";
import { Client } from "@upstash/qstash";
import { type NextRequest, NextResponse } from "next/server";
import { replyJobUrl } from "../../../../lib/qstash";
import { getSupabaseServerClient, type ScheduledReply } from "../../../../lib/supabase";

export const runtime = "nodejs";

type MetaMessage = {
  id?: string;
  from?: string;
  to?: string;
  type?: string;
  text?: { body?: string };
};

type WhatsAppWebhookPayload = {
  entry?: {
    changes?: {
      value?: {
        metadata?: { phone_number_id?: string };
        messages?: MetaMessage[];
        message_echoes?: MetaMessage[];
        smb_message_echoes?: MetaMessage[];
      };
    }[];
  }[];
};

function hasValidSignature(body: Buffer, signature: string | null, appSecret: string) {
  const digest = signature?.match(/^sha256=([a-f0-9]{64})$/i)?.[1];
  if (!digest) return false;

  const expected = createHmac("sha256", appSecret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(digest, "hex"));
}

async function recordMessage(phoneNumberId: string, message: MetaMessage, sender: "customer" | "owner") {
  const phone = sender === "customer" ? message.from : message.to;
  if (!message.id || !phone || !message.type || message.type === "edit" || message.type === "revoke") {
    return null;
  }

  const content = typeof message.text?.body === "string"
    ? message.text.body
    : `[WhatsApp poruka, vrsta ${message.type}]`;
  const { data, error } = await getSupabaseServerClient().rpc("record_whatsapp_message", {
    p_phone_number_id: phoneNumberId,
    p_customer_phone: phone.replace(/^\+/, ""),
    p_wa_message_id: message.id,
    p_sender: sender,
    p_content: content,
  });
  if (error) throw new Error(`Upis WhatsApp poruke nije uspio (${error.code}).`);
  return data;
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const challenge = params.get("hub.challenge");

  if (
    params.get("hub.mode") !== "subscribe" ||
    !verifyToken ||
    params.get("hub.verify_token") !== verifyToken ||
    challenge === null
  ) {
    return new NextResponse(null, { status: 403 });
  }

  return new NextResponse(challenge, {
    status: 200,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  const acknowledgement = NextResponse.json({ status: "ok" }, { status: 200 });

  try {
    const appSecret = process.env.WHATSAPP_APP_SECRET;
    if (!appSecret) {
      console.error("[WhatsApp] Nedostaje WHATSAPP_APP_SECRET.");
      return acknowledgement;
    }

    const rawBody = Buffer.from(await request.arrayBuffer());
    if (!hasValidSignature(rawBody, request.headers.get("x-hub-signature-256"), appSecret)) {
      console.warn("[WhatsApp] Dojava ima nevaljan ili nepotpun potpis.");
      return acknowledgement;
    }

    const payload: WhatsAppWebhookPayload | null = JSON.parse(rawBody.toString("utf8"));
    const jobs: ScheduledReply[] = [];

    for (const entry of payload?.entry ?? []) {
      for (const { value } of entry.changes ?? []) {
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId) continue;

        // Meta names the subscription smb_message_echoes and normally delivers message_echoes.
        const batches = [
          { sender: "customer", messages: value.messages ?? [] },
          { sender: "owner", messages: value.message_echoes ?? value.smb_message_echoes ?? [] },
        ] as const;
        for (const { sender, messages } of batches) {
          for (const message of messages) {
            try {
              const job = await recordMessage(phoneNumberId, message, sender);
              if (job) jobs.push(job);
            } catch (error) {
              const errorType = error instanceof Error ? error.name : "nepoznata pogreška";
              console.error(`[WhatsApp] Upis poruke nije uspio (${errorType}).`);
            }
          }
        }
      }
    }

    if (jobs.length > 0) {
      const token = process.env.QSTASH_TOKEN;
      if (!token) {
        console.error("[WhatsApp] Nedostaje QSTASH_TOKEN.");
        return acknowledgement;
      }

      const qstash = new Client({ token, baseUrl: process.env.QSTASH_URL });
      for (const { delay, ...body } of jobs) {
        try {
          await qstash.publishJSON({ url: replyJobUrl, body, delay, deduplicationId: body.messageId });
        } catch (error) {
          const errorType = error instanceof Error ? error.name : "nepoznata pogreška";
          console.error(`[WhatsApp] QStash nije potvrdio zadatak ${body.messageId} (${errorType}).`);
        }
      }
    }
  } catch (error) {
    const errorType = error instanceof Error ? error.name : "nepoznata pogreška";
    console.error(`[WhatsApp] Obrada dojave nije uspjela (${errorType}).`);
  }

  return acknowledgement;
}
