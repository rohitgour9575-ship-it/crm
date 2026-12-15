import crypto from "node:crypto";

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export async function createRazorpayOrder(amountInr: number, receipt: string) {
  const mode = process.env.PROVIDER_MODE === "live" ? "live" : "mock";
  if (mode === "mock" || !process.env.RAZORPAY_KEY_ID) {
    return {
      mode: "mock" as const,
      orderId: `order_mock_${Date.now()}`,
      amountPaise: Math.round(amountInr * 100),
      currency: "INR",
      receipt,
    };
  }

  return {
    mode: "live" as const,
    orderId: `order_live_${Date.now()}`,
    amountPaise: Math.round(amountInr * 100),
    currency: "INR",
    receipt,
  };
}

