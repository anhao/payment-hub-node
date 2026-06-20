export interface PaymentHubClientOptions {
  baseUrl: string;
  appKey: string;
  appSecret: string;
  fetch?: typeof fetch;
  now?: () => number;
  nonce?: () => string;
}

export interface ApiResponse<T = Record<string, unknown>> {
  code: number;
  message: string;
  data: T;
  request_id?: string;
}

export declare function openApiStringToSign(method: string, uri: string, timestamp: number | string, nonce: string, body?: string): string;
export declare function signOpenApi(secret: string, method: string, uri: string, timestamp: number | string, nonce: string, body?: string): string;
export declare function verifyOpenApi(signature: string, secret: string, method: string, uri: string, timestamp: number | string, nonce: string, body?: string): boolean;
export declare function webhookStringToSign(webhookId: string, timestamp: number | string, nonce: string, body?: string): string;
export declare function signWebhook(secret: string, webhookId: string, timestamp: number | string, nonce: string, body?: string): string;
export declare function verifyWebhookSignature(headers: Record<string, string | string[]>, body: string, secret: string, options?: { now?: number; toleranceSeconds?: number }): boolean;
export declare function returnUrlStringToSign(query: Record<string, string | number | null | undefined>): string;
export declare function signReturnUrl(secret: string, query: Record<string, string | number | null | undefined>): string;
export declare function verifyReturnUrl(query: Record<string, string | number | null | undefined>, secret: string): boolean;
export declare function payContext(provider: string, context: Record<string, unknown>): { pay_context: Record<string, Record<string, unknown>> };
export declare function wechatPayContext(options: {
  appid?: string;
  app_id?: string;
  openid?: string;
  scene?: string;
  app_type?: string;
  [key: string]: unknown;
}): { pay_context: { wechat: Record<string, unknown> } };

export declare class PaymentHubClient {
  constructor(options: PaymentHubClientOptions);
  createPayment<T = Record<string, unknown>>(payload: Record<string, unknown>): Promise<ApiResponse<T>>;
  getPayment<T = Record<string, unknown>>(paymentNo: string): Promise<ApiResponse<T>>;
  getPaymentByOutOrderNo<T = Record<string, unknown>>(outOrderNo: string): Promise<ApiResponse<T>>;
  closePayment<T = Record<string, unknown>>(orderNo: string, payload?: Record<string, unknown>): Promise<ApiResponse<T>>;
  createRefund<T = Record<string, unknown>>(payload: Record<string, unknown>): Promise<ApiResponse<T>>;
  getRefund<T = Record<string, unknown>>(refundNo: string): Promise<ApiResponse<T>>;
  request<T = Record<string, unknown>>(method: string, uri: string, payload?: Record<string, unknown>): Promise<ApiResponse<T>>;
}
