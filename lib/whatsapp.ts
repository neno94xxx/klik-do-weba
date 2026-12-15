type TextMessage = {
  phoneNumberId: string;
  accessToken?: string | null;
  to: string;
  text: string;
};

export class WhatsAppSendError extends Error {
  constructor(readonly status: number) {
    super(`Meta Graph API vratio je HTTP ${status}.`);
    this.name = "WhatsAppSendError";
  }
}

export async function sendWhatsAppTextMessage({ phoneNumberId, accessToken, to, text }: TextMessage) {
  const token = accessToken?.trim() || process.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) throw new Error("Nedostaje pristupni token za WhatsApp.");

  const response = await fetch(`https://graph.facebook.com/v22.0/${encodeURIComponent(phoneNumberId)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text } }),
    signal: AbortSignal.timeout(8_000),
    redirect: "error",
  });

  if (!response.ok) {
    await response.body?.cancel();
    throw new WhatsAppSendError(response.status);
  }

  const result: { messages?: { id?: string }[] } = await response.json();
  const messageId = result.messages?.[0]?.id;
  if (!messageId) throw new Error("Meta nije vratila ID poslane poruke.");
  return messageId;
}
