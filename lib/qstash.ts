export const replyJobUrl = "https://www.klikdoweba.eu/api/jobs/check-reply";

export type ReplyJob = {
  conversationId: string;
  messageId: string;
  triggeredAt: string;
};
