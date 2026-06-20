const assert = require('node:assert/strict');
const { test } = require('node:test');
const crypto = require('node:crypto');

const {
  PaymentHubClient,
  signOpenApi,
  openApiStringToSign,
  signWebhook,
  verifyWebhookSignature,
  returnUrlStringToSign,
  signReturnUrl,
  verifyReturnUrl,
  payContext,
  wechatPayContext,
} = require('../src');

test('signs OpenAPI requests', () => {
  const body = '{"amount":9900}';
  const stringToSign = openApiStringToSign('post', '/api/payments', 1781690400, 'nonce-001', body);
  assert.equal(stringToSign, `POST\n/api/payments\n1781690400\nnonce-001\n${crypto.createHash('md5').update(body).digest('hex')}`);

  const signature = signOpenApi('app-secret', 'POST', '/api/payments', 1781690400, 'nonce-001', body);
  assert.equal(signature, crypto.createHmac('sha256', 'app-secret').update(stringToSign).digest('hex'));
});

test('verifies webhook signatures', () => {
  const body = '{"event":"payment.success"}';
  const signature = signWebhook('app-secret', 'WH01HZTEST', 1781690400, 'nonce-wh-001', body);

  assert.equal(verifyWebhookSignature({
    'x-hub-webhook-id': 'WH01HZTEST',
    'x-hub-timestamp': '1781690400',
    'x-hub-nonce': 'nonce-wh-001',
    'x-hub-signature': signature,
  }, body, 'app-secret', { now: 1781690400 }), true);
});

test('verifies return url signatures', () => {
  const query = {
    payment_no: 'PH001',
    out_order_no: 'OUT001',
    status: 'PAID',
    amount: '9900',
    paid_at: '1781690400',
    timestamp: '1781690401',
    nonce: 'nonce-return-001',
  };

  assert.equal(
    returnUrlStringToSign(query),
    'amount=9900&nonce=nonce-return-001&out_order_no=OUT001&paid_at=1781690400&payment_no=PH001&status=PAID&timestamp=1781690401',
  );

  query.sign = signReturnUrl('app-secret', query);
  assert.equal(verifyReturnUrl(query, 'app-secret'), true);
});

test('builds payment context helpers', () => {
  assert.deepEqual(payContext('alipay', { app_id: '2021000000000001' }), {
    pay_context: {
      alipay: {
        app_id: '2021000000000001',
      },
    },
  });

  assert.deepEqual(wechatPayContext({
    appid: 'wx-mini-appid',
    openid: 'openid-from-miniapp',
  }), {
    pay_context: {
      wechat: {
        appid: 'wx-mini-appid',
        openid: 'openid-from-miniapp',
        scene: 'MINI',
      },
    },
  });
});

test('client creates signed payment requests', async () => {
  const captured = {};
  const client = new PaymentHubClient({
    baseUrl: 'https://payhub.example.test',
    appKey: 'app-key',
    appSecret: 'app-secret',
    now: () => 1781690400,
    nonce: () => 'nonce-001',
    fetch: async (url, init) => {
      captured.url = url;
      captured.init = init;

      return new Response(JSON.stringify({
        code: 0,
        message: 'success',
        data: { payment_no: 'PH001' },
        request_id: 'REQ001',
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    },
  });

  const response = await client.createPayment({
    out_order_no: 'OUT001',
    title: '测试订单',
    amount: 9900,
    mode: 'CASHIER',
  });

  assert.equal(response.data.payment_no, 'PH001');
  assert.equal(captured.url, 'https://payhub.example.test/api/payments');
  assert.equal(captured.init.method, 'POST');
  assert.equal(captured.init.headers['X-App-Key'], 'app-key');
  assert.equal(captured.init.headers['X-Nonce'], 'nonce-001');
  assert.ok(captured.init.headers['X-Sign']);
});
