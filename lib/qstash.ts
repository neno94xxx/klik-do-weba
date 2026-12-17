import { Client } from "@upstash/qstash";

export const replyJobUrl = "https://www.klikdoweba.eu/api/jobs/check-reply";

export type ReplyJob = {
  conversationId: string;
  messageId: string;
  triggeredAt: string;
};

export type ScheduledReply = ReplyJob & { delay: number };

export async function scheduleWhatsAppReplies(jobs: ScheduledReply[]) {
  if (jobs.length === 0) return;

  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    console.error("[WhatsApp] Nedostaje QSTASH_TOKEN.");
    return;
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
