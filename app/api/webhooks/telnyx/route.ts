import { createPublicKey, verify } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { scheduleWhatsAppReplies } from "../../../../lib/qstash";
import { recordWhatsAppMessage } from "../../../../lib/supabase";
import { defaultBusinessPhone, isAllowedWhatsAppRecipient, phoneDigits } from "../../../../lib/whatsapp";

export const runtime = "nodejs";

type TelnyxPhone = { phone_number?: string };

type TelnyxEvent = {
  data?: {
    event_type?: string;
    payload?: {
      id?: string;
      type?: string;
      direction?: string;
      origin?: string;
      from?: TelnyxPhone;
      to?: string | TelnyxPhone[];
      text?: string;
      body?: string | { type?: string; text?: { body?: string } };
    };
  };
};

const ed25519SpkiPrefix = Buffer.from("302a300506032b6570032100", "hex");

function hasValidSignature(body: Buffer, headers: Headers, publicKey: string) {
  const timestamp = headers.get("telnyx-timestamp");
  const signature = headers.get("telnyx-signature-ed25519");
  if (!timestamp || !/^\d+$/.test(timestamp) || !signature || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
    return false;
  }

  const keyBytes = Buffer.from(publicKey, "base64");
  const signatureBytes = Buffer.from(signature, "base64");
  if (keyBytes.length !== 32 || signatureBytes.length !== 64) return false;

  const key = createPublicKey({ format: "der", type: "spki", key: Buffer.concat([ed25519SpkiPrefix, keyBytes]) });
  return verify(null, Buffer.concat([Buffer.from(`${timestamp}|`), body]), key, signatureBytes);
}

export async function POST(request: NextRequest) {
  const acknowledgement = NextResponse.json({ status: "ok" });

  try {
    const publicKey = process.env.TELNYX_PUBLIC_KEY?.trim();
    if (!publicKey) {
      console.error("[Telnyx] Nedostaje TELNYX_PUBLIC_KEY.");
      return acknowledgement;
    }

    const rawBody = Buffer.from(await request.arrayBuffer());
    if (!hasValidSignature(rawBody, request.headers, publicKey)) {
      console.warn("[Telnyx] Dojava ima nevaljan ili istekao potpis.");
      return acknowledgement;
    }

    const event: TelnyxEvent | null = JSON.parse(rawBody.toString("utf8"));
    const { event_type: eventType, payload } = event?.data ?? {};
    const direction = payload?.direction;
    console.log("[Telnyx] Zaprimljena dojava", { event_type: eventType, direction });

    if (!payload?.id || (payload.type && payload.type.toUpperCase() !== "WHATSAPP")) return acknowledgement;

    const inbound = eventType === "message.received" && (!direction || direction === "inbound");
    const fromBusinessApp = payload.origin === "whatsapp_business_app"
      || (eventType === "message.echo" && payload.origin === undefined);
    const ownerReply = direction === "outbound" && fromBusinessApp
      && (eventType === "message.echo" || eventType === "message.sent");
    if (!inbound && !ownerReply) return acknowledgement;

    const from = phoneDigits(payload.from?.phone_number);
    const to = phoneDigits(typeof payload.to === "string" ? payload.to : payload.to?.[0]?.phone_number);
    const customerPhone = inbound ? from : to;
    if (!customerPhone || (inbound && !isAllowedWhatsAppRecipient(customerPhone))) return acknowledgement;

    const body = payload.body;
    const messageType = typeof body === "object" ? body?.type : undefined;
    if (messageType === "edit" || messageType === "revoke") return acknowledgement;

    const text = payload.text || (typeof body === "string" ? body : body?.text?.body);
    if (!text && !messageType && !ownerReply) return acknowledgement;

    const job = await recordWhatsAppMessage({
      p_phone_number_id: (inbound ? to : from) || defaultBusinessPhone,
      p_customer_phone: customerPhone,
      p_wa_message_id: payload.id,
      p_sender: inbound ? "customer" : "owner",
      p_content: text || (messageType ? `[WhatsApp poruka, vrsta ${messageType}]` : "[WhatsApp odgovor vlasnika]"),
    });
    if (inbound && job) await scheduleWhatsAppReplies([job]);
  } catch (error) {
    const errorType = error instanceof Error ? error.name : "nepoznata pogreška";
    console.error(`[Telnyx] Obrada dojave nije uspjela (${errorType}).`);
  }

  return acknowledgement;
}
