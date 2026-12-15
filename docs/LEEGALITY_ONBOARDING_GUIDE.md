# Leegality e-Sign Onboarding Guide (For Client)

**Prepared for:** Intake Research  
**Purpose:** Step-by-step guide to create your Leegality Business Account and obtain API credentials for CRM e-Signature integration.

---

## Step 1: Submit Business Onboarding Request
1. Open **https://www.leegality.com/contact-us** (or **https://www.leegality.com/** and click **Book a Demo / Get Started**).
2. Fill in your details:
   - **Company Name:** Intake Research
   - **Work Email & Mobile Number**
   - **Use Case:** Client Agreement & MITC e-Signing (Aadhaar eSign / Virtual Sign)
3. Submit the form. Leegality's onboarding team will contact you to schedule account activation.

---

## Step 2: Keep KYC & Compliance Documents Ready
Leegality will request standard business KYC documents to enable **Aadhaar eSign** and **Production API** access:
- Company PAN Card
- Certificate of Incorporation / Business Registration
- GST Certificate (if applicable)
- SEBI Research Analyst Registration Certificate (if applicable)
- Authorized Signatory ID & Board Resolution / Authorization Letter

---

## Step 3: Receive Sandbox & Production Dashboard Access
1. Once KYC is approved, Leegality will send you login credentials for the **Leegality Dashboard** (Sandbox first, then Production).
2. Log in to the Leegality Dashboard.

---

## Step 4: Create Your Agreement Workflow
1. In the Leegality Dashboard, go to **Workflows → Create Workflow**.
2. Upload your **Terms & Conditions + MITC** PDF template.
3. Place the **Client Signature** field on the required page(s).
4. Enable **Aadhaar eSign** (and/or Virtual Sign / DSC as required).
5. Save the workflow and copy the **Workflow ID**.

---

## Step 5: Generate API Keys & Share with Technical Team
1. In the Leegality Dashboard, go to **Settings → API / Integrations**.
2. Copy and securely share the following 3 items with your CRM developer:
   - **API Auth Token (`X-Auth-Token`)**
   - **Workflow ID** (from Step 4)
   - **Webhook Secret**
3. Set the **Webhook URL** in Leegality to:
   - `https://<your-crm-domain>/api/webhooks/esign`

---

## Step 6: Go Live
Once your developer adds these credentials to the CRM `.env` and switches `PROVIDER_MODE="live"`, you can send legally valid Aadhaar e-Sign agreements directly from **Admin → Agreements**.
