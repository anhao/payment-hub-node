const crypto = require('node:crypto');

function openApiStringToSign(method, uri, timestamp, nonce, body = '') {
  return [
    String(method).toUpperCase(),
    uri,
    String(timestamp),
    nonce,
    crypto.createHash('md5').update(body || '').digest('hex'),
  ].join('\n');
}

function signOpenApi(secret, method, uri, timestamp, nonce, body = '') {
  return crypto
    .createHmac('sha256', secret)
    .update(openApiStringToSign(method, uri, timestamp, nonce, body))
    .digest('hex');
}

function verifyOpenApi(signature, secret, method, uri, timestamp, nonce, body = '') {
  const expected = signOpenApi(secret, method, uri, timestamp, nonce, body);
  return timingSafeEqual(expected, String(signature).toLowerCase());
}

function webhookStringToSign(webhookId, timestamp, nonce, body = '') {
  return [
    webhookId,
    String(timestamp),
    nonce,
    crypto.createHash('sha256').update(body || '').digest('hex'),
  ].join('\n');
}

function signWebhook(secret, webhookId, timestamp, nonce, body = '') {
  return crypto
    .createHmac('sha256', secret)
    .update(webhookStringToSign(webhookId, timestamp, nonce, body))
    .digest('hex');
}

function returnUrlStringToSign(query) {
  return Object.entries(query || {})
    .filter(([key]) => key !== 'sign')
    .sort(([left], [right]) => String(left).localeCompare(String(right)))
    .map(([key, value]) => `${rfc3986Encode(key)}=${rfc3986Encode(value ?? '')}`)
    .join('&');
}

function signReturnUrl(secret, query) {
  return crypto
    .createHmac('sha256', secret)
    .update(returnUrlStringToSign(query))
    .digest('hex');
}

function verifyReturnUrl(query, secret) {
  if (!query || !query.sign) {
    return false;
  }

  return timingSafeEqual(signReturnUrl(secret, query), String(query.sign).toLowerCase());
}

function payContext(provider, context) {
  return {
    pay_context: {
      [provider]: { ...(context || {}) },
    },
  };
}

function wechatPayContext(options) {
  const context = { ...(options || {}) };
  if (!context.scene) {
    context.scene = 'MINI';
  }

  return payContext('wechat', context);
}

function verifyWebhookSignature(headers, body, secret, options = {}) {
  const normalized = normalizeHeaders(headers);
  const webhookId = normalized['x-hub-webhook-id'] || '';
  const timestamp = normalized['x-hub-timestamp'] || '';
  const nonce = normalized['x-hub-nonce'] || '';
  const signature = normalized['x-hub-signature'] || '';
  const tolerance = options.toleranceSeconds ?? 300;
  const now = options.now ?? Math.floor(Date.now() / 1000);

  if (!webhookId || !timestamp || !nonce || !signature || !/^\d+$/.test(String(timestamp))) {
    return false;
  }
  if (Math.abs(Number(now) - Number(timestamp)) > tolerance) {
    return false;
  }

  return timingSafeEqual(signWebhook(secret, webhookId, timestamp, nonce, body), String(signature).toLowerCase());
}

class PaymentHubClient {
  constructor(options) {
    this.baseUrl = String(options.baseUrl || '').replace(/\/+$/, '');
    this.appKey = options.appKey;
    this.appSecret = options.appSecret;
    this.fetch = options.fetch || globalThis.fetch;
    this.now = options.now || (() => Math.floor(Date.now() / 1000));
    this.nonce = options.nonce || (() => crypto.randomBytes(16).toString('hex'));

    if (typeof this.fetch !== 'function') {
      throw new Error('fetch is required. Use Node.js >=18 or pass options.fetch.');
    }
  }

  createPayment(payload) {
    return this.request('POST', '/api/payments', payload);
  }

  getPayment(paymentNo) {
    return this.request('GET', `/api/payments/${encodeURIComponent(paymentNo)}`);
  }

  getPaymentByOutOrderNo(outOrderNo) {
    return this.request('GET', `/api/payments?out_order_no=${encodeURIComponent(outOrderNo)}`);
  }

  closePayment(orderNo, payload = {}) {
    return this.request('POST', `/api/orders/${encodeURIComponent(orderNo)}/close`, payload);
  }

  createRefund(payload) {
    return this.request('POST', '/api/refunds', payload);
  }

  getRefund(refundNo) {
    return this.request('GET', `/api/refunds/${encodeURIComponent(refundNo)}`);
  }

  async request(method, uri, payload) {
    const upperMethod = String(method).toUpperCase();
    const body = payload == null || upperMethod === 'GET'
      ? ''
      : JSON.stringify(payload);
    const timestamp = this.now();
    const nonce = this.nonce();
    const headers = {
      'Content-Type': 'application/json',
      'X-App-Key': this.appKey,
      'X-Timestamp': String(timestamp),
      'X-Nonce': nonce,
      'X-Sign': signOpenApi(this.appSecret, upperMethod, uri, timestamp, nonce, body),
    };
    const response = await this.fetch(this.baseUrl + uri, {
      method: upperMethod,
      headers,
      body: body === '' ? undefined : body,
    });
    const text = await response.text();
    const parsed = text === '' ? {} : JSON.parse(text);

    if (!response.ok || Number(parsed.code ?? 0) !== 0) {
      const error = new Error(parsed.message || `Payment Hub request failed: ${response.status}`);
      error.status = response.status;
      error.response = parsed;
      throw error;
    }

    return parsed;
  }
}

function normalizeHeaders(headers) {
  const normalized = {};
  for (const [key, value] of Object.entries(headers || {})) {
    normalized[String(key).toLowerCase()] = Array.isArray(value) ? String(value[0] || '') : String(value);
  }
  return normalized;
}

function timingSafeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function rfc3986Encode(value) {
  return encodeURIComponent(String(value))
    .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

module.exports = {
  PaymentHubClient,
  openApiStringToSign,
  signOpenApi,
  verifyOpenApi,
  webhookStringToSign,
  signWebhook,
  verifyWebhookSignature,
  returnUrlStringToSign,
  signReturnUrl,
  verifyReturnUrl,
  payContext,
  wechatPayContext,
};
