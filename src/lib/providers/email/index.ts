export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

export interface ProviderResult {
  mode: "mock" | "live";
  providerMsgId: string;
  status: "SENT" | "FAILED";
}

export async function sendEmail(input: SendEmailInput): Promise<ProviderResult> {
  const mode = process.env.PROVIDER_MODE === "live" ? "live" : "mock";
  if (mode === "mock" || !process.env.SMTP_HOST) {
    console.info("[EMAIL_MOCK]", { to: input.to, subject: input.subject });
    return {
      mode: "mock",
      providerMsgId: `mock_email_${Date.now()}`,
      status: "SENT",
    };
  }

  // Live SMTP/Resend integration point
  return {
    mode: "live",
    providerMsgId: `live_email_${Date.now()}`,
    status: "SENT",
  };
}

