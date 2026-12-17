import { Receiver } from "@upstash/qstash";
import { type NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { replyJobUrl, type ReplyJob } from "../../../../lib/qstash";
import { getSupabaseServerClient } from "../../../../lib/supabase";
import { formatWhatsAppReply, isAllowedWhatsAppRecipient, sendWhatsAppTextMessage, WhatsAppSendError } from "../../../../lib/whatsapp";

export const runtime = "nodejs";
export const maxDuration = 45;

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const defaultPrompt = "Odgovaraj sažeto na jeziku kupca. Koristi dostupne informacije i ne izmišljaj podatke.";

function skipped(reason: string) {
  return NextResponse.json({ status: "skipped", reason });
}

export async function POST(request: NextRequest) {
  const signature = request.headers.get("upstash-signature");
  if (!signature) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });

  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY;
  if (!currentSigningKey || !nextSigningKey) {
    console.error("[WhatsApp zadatak] Nedostaju QStash ključevi za potpis.");
    return NextResponse.json({ error: "configuration_unavailable" }, { status: 503 });
  }

  const body = await request.text();
  const receiver = new Receiver({ currentSigningKey, nextSigningKey });
  const verified = await receiver.verify({ signature, body, url: replyJobUrl }).catch(() => false);
  if (!verified) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });

  let job: ReplyJob | null;
  try {
    job = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "invalid_job" }, { status: 400 });
  }

  if (
    typeof job?.conversationId !== "string" || !uuid.test(job.conversationId) ||
    typeof job.messageId !== "string" || !uuid.test(job.messageId) ||
    typeof job.triggeredAt !== "string" || !Number.isFinite(Date.parse(job.triggeredAt))
  ) {
    return NextResponse.json({ error: "invalid_job" }, { status: 400 });
  }

  const { conversationId, messageId, triggeredAt } = job;

  try {
    const supabase = getSupabaseServerClient();
    const checks = { p_conversation_id: conversationId, p_message_id: messageId, p_triggered_at: triggeredAt };
    const { data: reason, error: checkError } = await supabase.rpc("check_whatsapp_reply", {
      ...checks, p_claim: false,
    });
    if (checkError) throw new Error(`Provjera razgovora nije uspjela (${checkError.code}).`);
    if (reason) return skipped(reason);

    const [conversationResult, historyResult] = await Promise.all([
      supabase.from("conversations")
        .select("customer_phone, tenant:tenants(whatsapp_phone_number_id, whatsapp_access_token, system_prompt, knowledge_base)")
        .eq("id", conversationId).maybeSingle(),
      supabase.from("messages").select("sender, content")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(10),
    ]);
    if (conversationResult.error || historyResult.error) throw new Error("Dohvat razgovora nije uspio.");
    if (!conversationResult.data?.tenant) return skipped("conversation_missing");

    const { tenant, customer_phone: customerPhone } = conversationResult.data;
    if (!isAllowedWhatsAppRecipient(customerPhone)) return skipped("test_whitelist");

    const accessToken = tenant.whatsapp_access_token?.trim() || process.env.WHATSAPP_ACCESS_TOKEN?.trim();
    if (!accessToken && !process.env.TELNYX_API_KEY?.trim()) throw new Error("Nedostaje pristupni token za WhatsApp.");

    const openai = new OpenAI({ timeout: 15_000, maxRetries: 0 });
    const answer = await openai.responses.create({
      model: "gpt-4o-mini",
      instructions: [tenant.system_prompt || defaultPrompt, tenant.knowledge_base].filter(Boolean).join("\n\n"),
      input: historyResult.data.reverse().map(({ sender, content }) => ({
        role: sender === "customer" ? "user" : "assistant",
        content,
      })),
      max_output_tokens: 512,
      store: false,
    });

    const text = formatWhatsAppReply(answer.output_text);
    if (!text) return skipped("empty_ai_reply");

    // The owner or customer can send a message while OpenAI is generating the reply.
    const { data: finalReason, error: claimError } = await supabase.rpc("check_whatsapp_reply", {
      ...checks, p_claim: true,
    });
    if (claimError) throw new Error(`Rezervacija odgovora nije uspjela (${claimError.code}).`);
    if (finalReason) return skipped(finalReason);

    let waMessageId: string;
    try {
      waMessageId = await sendWhatsAppTextMessage({
        phoneNumberId: tenant.whatsapp_phone_number_id,
        accessToken,
        to: customerPhone,
        text,
      });
    } catch (error) {
      // Only a definitive rejection can release the send for a QStash retry.
      if (error instanceof WhatsAppSendError && error.status >= 400 && error.status < 500 && error.status !== 408) {
        const { error: releaseError } = await supabase.from("messages").update({ ai_reply_claimed_at: null })
          .eq("id", messageId).eq("conversation_id", conversationId);
        if (releaseError) console.error(`[WhatsApp zadatak] Rezervacija ${messageId} nije oslobođena (${releaseError.code}).`);
      }
      throw error;
    }

    const { error: saveError } = await supabase.from("messages").upsert({
      conversation_id: conversationId,
      wa_message_id: waMessageId,
      content: text,
      sender: "ai",
    }, { onConflict: "wa_message_id", ignoreDuplicates: true });
    if (saveError) throw new Error(`Upis poslanog odgovora nije uspio (${saveError.code}).`);

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    const detail = error instanceof WhatsAppSendError ? error.message
      : error instanceof Error ? error.name : "nepoznata pogreška";
    console.error(`[WhatsApp zadatak] Obrada ${messageId} nije uspjela (${detail}).`);
    return NextResponse.json({ error: "reply_failed" }, { status: 503 });
  }
}
