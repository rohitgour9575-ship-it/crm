import type { ProviderResult } from "../email";

export interface SendWhatsAppTemplateInput {
  toMobile: string;
  templateName: string;
  variables: string[];
}

export async function sendWhatsAppTemplate(
  input: SendWhatsAppTemplateInput
): Promise<ProviderResult> {
  const mode = process.env.PROVIDER_MODE === "live" ? "live" : "mock";
  if (mode === "mock" || !process.env.WHATSAPP_ACCESS_TOKEN) {
    console.info("[WHATSAPP_MOCK]", {
      to: input.toMobile,
      template: input.templateName,
      variables: input.variables,
    });
    return {
      mode: "mock",
      providerMsgId: `mock_wa_${Date.now()}`,
      status: "SENT",
    };
  }

  const url = `${process.env.WHATSAPP_API_URL}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: `91${input.toMobile}`,
      type: "template",
      template: {
        name: input.templateName,
        language: { code: "en" },
        components: [
          {
            type: "body",
            parameters: input.variables.map((text) => ({ type: "text", text })),
          },
        ],
      },
    }),
  });

  if (!res.ok) {
    return { mode: "live", providerMsgId: "", status: "FAILED" };
  }

  const data = await res.json();
  return {
    mode: "live",
    providerMsgId: data.messages?.[0]?.id ?? `wa_${Date.now()}`,
    status: "SENT",
  };
}

