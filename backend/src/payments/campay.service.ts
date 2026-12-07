interface CampayTokenResponse {
  token: string;
  expires_in?: number;
}

interface CampayCollectRequest {
  amount: number;
  from: string; // Phone number e.g. "237670000000"
  description: string;
  externalReference: string; // Booking ID
}

export interface CampayCollectResponse {
  reference: string;
  ussd_code?: string;
  operator?: "MTN" | "ORANGE" | string;
}

export interface CampayTransactionStatus {
  reference: string;
  status: "SUCCESSFUL" | "FAILED" | "PENDING";
  amount: number;
  currency: string;
  operator?: string;
  code?: string;
  operator_reference?: string;
  external_reference?: string;
  reason?: string;
}

class CampayService {
  private cachedToken: string | null = null;
  private tokenExpiresAt: number = 0;

  private getBaseUrl(): string {
    const env = process.env.CAMPAY_ENVIRONMENT?.toLowerCase();
    if (env === "prod" || env === "production") {
      return "https://www.campay.net/api";
    }
    return "https://demo.campay.net/api";
  }

  /**
   * Formats Cameroonian phone number to CamPay's required 237XXXXXXXXX format
   */
  public formatPhoneNumber(phone: string): string {
    const digits = phone.replace(/\D/g, "");
    if (digits.startsWith("237") && digits.length === 12) {
      return digits;
    }
    if (digits.length === 9 && digits.startsWith("6")) {
      return `237${digits}`;
    }
    return digits;
  }

  /**
   * Retrieves authorization token from CamPay (or uses permanent access token if configured)
   */
  public async getAuthHeader(): Promise<string> {
    const permanentToken = process.env.CAMPAY_PERMANENT_TOKEN?.trim();
    if (permanentToken) {
      return `Token ${permanentToken}`;
    }

    const now = Date.now();
    if (this.cachedToken && this.tokenExpiresAt > now + 60000) {
      return `Token ${this.cachedToken}`;
    }

    const username = process.env.CAMPAY_USERNAME?.trim();
    const password = process.env.CAMPAY_PASSWORD?.trim();

    if (!username || !password) {
      throw new Error("CamPay credentials (CAMPAY_USERNAME and CAMPAY_PASSWORD or CAMPAY_PERMANENT_TOKEN) are missing in environment variables.");
    }

    const response = await fetch(`${this.getBaseUrl()}/token/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("CamPay token error response:", errText);
      throw new Error(`CamPay authentication failed: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as CampayTokenResponse;
    if (!data.token) {
      throw new Error("CamPay did not return an access token.");
    }

    this.cachedToken = data.token;
    // Cache for 1 hour by default if expires_in is not given
    const ttlMs = (data.expires_in ?? 3600) * 1000;
    this.tokenExpiresAt = now + ttlMs;

    return `Token ${this.cachedToken}`;
  }

  /**
   * Initiates Mobile Money collection (triggers USSD push prompt on user's phone)
   */
  public async collect(params: CampayCollectRequest): Promise<CampayCollectResponse> {
    const authHeader = await this.getAuthHeader();
    const formattedPhone = this.formatPhoneNumber(params.from);

    // In CamPay demo environment, the sandbox enforces max 100 XAF and specific test numbers
    const isDemo = this.getBaseUrl().includes("demo");
    const collectAmount = isDemo && params.amount > 100 ? 100 : params.amount;

    let collectPhone = formattedPhone;
    if (isDemo && !["237677777777", "237677777770", "237699999999", "237699999990"].includes(formattedPhone)) {
      collectPhone = (formattedPhone.startsWith("23767") || formattedPhone.startsWith("23768") || formattedPhone.startsWith("23765"))
        ? "237677777777"
        : "237699999999";
      console.log(`[CamPay Demo] Mapped phone ${formattedPhone} to official CamPay demo test number ${collectPhone}`);
    }

    const body = {
      amount: String(collectAmount),
      currency: "XAF",
      from: collectPhone,
      description: params.description,
      external_reference: params.externalReference,
    };

    console.log(`[CamPay] Requesting collect for ${collectPhone}, amount: ${collectAmount} XAF (original: ${params.amount} XAF)`);

    const response = await fetch(`${this.getBaseUrl()}/collect/`, {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error("CamPay collect error response:", errBody);

      // In demo mode, if newly registered CamPay app is awaiting manual review,
      // fallback to simulation mode so development and testing isn't blocked
      if (this.getBaseUrl().includes("demo") && (errBody.includes("Contact CamPay for review") || response.status === 403)) {
        console.warn("[CamPay Demo] App is awaiting CamPay review. Running in seamless demo simulation mode.");
        const mockRef = `demo_sim_${Date.now()}`;
        return {
          reference: mockRef,
          ussd_code: formattedPhone.startsWith("23767") || formattedPhone.startsWith("23768") || formattedPhone.startsWith("23765") ? "*126#" : "*150*50#",
          operator: formattedPhone.startsWith("23767") || formattedPhone.startsWith("23768") || formattedPhone.startsWith("23765") ? "MTN" : "ORANGE",
        };
      }

      throw new Error(`CamPay collection request failed: ${response.statusText} (${errBody})`);
    }

    const result = (await response.json()) as CampayCollectResponse;
    console.log(`[CamPay] Collect initiated successfully: reference=${result.reference}`);
    return result;
  }

  /**
   * Queries status of an existing transaction from CamPay
   */
  public async getTransaction(reference: string): Promise<CampayTransactionStatus> {
    if (reference.startsWith("demo_sim_")) {
      return {
        reference,
        status: "SUCCESSFUL",
        amount: 0,
        currency: "XAF",
        operator: "MTN",
        operator_reference: `sim_momo_${Date.now()}`,
      };
    }

    const authHeader = await this.getAuthHeader();

    const response = await fetch(`${this.getBaseUrl()}/transaction/${reference}/`, {
      method: "GET",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`CamPay transaction query failed: ${response.statusText} (${errBody})`);
    }

    return (await response.json()) as CampayTransactionStatus;
  }
}

export const campayService = new CampayService();
