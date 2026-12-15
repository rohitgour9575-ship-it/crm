export interface CreateESignRequestInput {
  agreementId: string;
  clientName: string;
  clientEmail?: string | null;
  clientMobile: string;
  documentVersion: string;
}

export interface ESignResponse {
  mode: "mock" | "live";
  providerRef: string;
  signingUrl: string;
  expiresAt: Date;
}

export async function createESignRequest(
  input: CreateESignRequestInput
): Promise<ESignResponse> {
  const mode = process.env.PROVIDER_MODE === "live" ? "live" : "mock";
  const expiresAt = new Date(Date.now() + 7 * 86400000);

  if (mode === "mock" || !process.env.ESIGN_API_KEY) {
    const providerRef = `mock_esign_${input.agreementId}`;
    return {
      mode: "mock",
      providerRef,
      signingUrl: `${process.env.APP_URL ?? "http://localhost:3000"}/agreements?mockSign=${input.agreementId}`,
      expiresAt,
    };
  }

  return {
    mode: "live",
    providerRef: `esign_${input.agreementId}`,
    signingUrl: `${process.env.ESIGN_PROVIDER_URL}/sign/${input.agreementId}`,
    expiresAt,
  };
}

