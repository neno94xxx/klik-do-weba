type TextMessage = {
  phoneNumberId: string;
  accessToken?: string | null;
  to: string;
  text: string;
};

export const defaultBusinessPhone = "385998439311";

export function phoneDigits(phone: unknown) {
  return typeof phone === "string" ? phone.replace(/\D/g, "") : "";
}

export function isAllowedWhatsAppRecipient(phone: string) {
  const whitelist = process.env.TEST_WHITELIST_PHONE?.trim();
  if (!whitelist) return true;

  const allowed = phoneDigits(whitelist);
  return allowed !== "" && phoneDigits(phone) === allowed;
}

export function formatWhatsAppReply(text: string) {
  const body = text.trim().slice(0, 4096).toWellFormed();
  if (!process.env.TELNYX_API_KEY?.trim()) return body;

  const bytes = Buffer.from(body);
  if (bytes.length <= 4096) return body;

  // Telnyx limits the body in UTF-8 bytes. Keep the final character intact.
  let end = 4096;
  while ((bytes[end] & 0xc0) === 0x80) end--;
  return bytes.toString("utf8", 0, end);
}

export class WhatsAppSendError extends Error {
  constructor(readonly status: number, provider: "Meta" | "Telnyx") {
    super(`${provider} vratio je HTTP ${status}.`);
    this.name = "WhatsAppSendError";
  }
}

export async function sendWhatsAppTextMessage({ phoneNumberId, accessToken, to, text }: TextMessage) {
  const telnyxKey = process.env.TELNYX_API_KEY?.trim();
  const token = telnyxKey || accessToken?.trim() || process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if (!token) throw new Error("Nedostaje pristupni token za WhatsApp.");

  const message = { type: "text", text: { body: text } };
  let url = `https://graph.facebook.com/v22.0/${encodeURIComponent(phoneNumberId)}/messages`;
  let body: Record<string, unknown> = { messaging_product: "whatsapp", to, ...message };

  if (telnyxKey) {
    const recipient = phoneDigits(to);
    if (!/^[1-9]\d{7,14}$/.test(recipient)) throw new Error("Primatelj mora imati valjan E.164 broj.");

    // Bare Croatian numbers are supported alongside explicit international numbers and Meta IDs.
    const sender = phoneNumberId.trim();
    const from = /^\+[1-9]\d{7,14}$/.test(sender) || /^385[1-9]\d{7,8}$/.test(sender)
      ? `+${phoneDigits(sender)}`
      : `+${defaultBusinessPhone}`;
    const messagingProfileId = process.env.TELNYX_MESSAGING_PROFILE_ID?.trim();
    url = "https://api.telnyx.com/v2/messages/whatsapp";
    body = { from, to: `+${recipient}`, whatsapp_message: message };
    if (messagingProfileId) body.messaging_profile_id = messagingProfileId;
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8_000),
    redirect: "error",
  });

  if (!response.ok) {
    await response.body?.cancel();
    throw new WhatsAppSendError(response.status, telnyxKey ? "Telnyx" : "Meta");
  }

  const result: { data?: { id?: string }; messages?: { id?: string }[] } = await response.json();
  const messageId = telnyxKey ? result.data?.id : result.messages?.[0]?.id;
  if (typeof messageId !== "string" || !messageId) throw new Error("API nije vratio ID poslane poruke.");
  return messageId;
}
