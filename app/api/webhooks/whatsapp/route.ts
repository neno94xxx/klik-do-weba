import { createHmac, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const testReply = "Hvala na poruci! Ovo je automatski testni odgovor projekta Klik do weba.";

type WhatsAppWebhookPayload = {
  entry?: {
    changes?: {
      value?: {
        messages?: {
          type?: unknown;
          from?: unknown;
          text?: { body?: unknown };
        }[];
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
    const message = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (message?.type !== "text") return acknowledgement;

    const sender = message.from;
    const incomingText = message.text?.body;
    if (typeof sender !== "string" || !sender || typeof incomingText !== "string") {
      return acknowledgement;
    }

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!accessToken || !phoneNumberId) {
      console.error("[WhatsApp] Nedostaje WHATSAPP_ACCESS_TOKEN ili WHATSAPP_PHONE_NUMBER_ID.");
      return acknowledgement;
    }

    const response = await fetch(`https://graph.facebook.com/v25.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: sender,
        type: "text",
        text: { body: testReply },
      }),
      signal: AbortSignal.timeout(5_000),
    });

    if (!response.ok) {
      console.error(`[WhatsApp] Meta Graph API vratio je HTTP ${response.status}.`);
    }
    await response.body?.cancel();
  } catch (error) {
    const errorType = error instanceof Error ? error.name : "nepoznata pogreška";
    console.error(`[WhatsApp] Obrada dojave ili slanje odgovora nije uspjelo (${errorType}).`);
  }

  return acknowledgement;
}
