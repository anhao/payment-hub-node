import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PaymentHubClient, signOpenApi, verifyReturnUrl, verifyWebhookSignature, wechatPayContext } from '../src/index.mjs';

test('supports ESM named imports', async () => {
  assert.equal(typeof PaymentHubClient, 'function');
  assert.equal(typeof signOpenApi, 'function');
  assert.equal(typeof verifyWebhookSignature, 'function');
  assert.equal(typeof verifyReturnUrl, 'function');
  assert.equal(typeof wechatPayContext, 'function');

  const client = new PaymentHubClient({
    baseUrl: 'https://payhub.example.test',
    appKey: 'app-key',
    appSecret: 'app-secret',
    now: () => 1781690400,
    nonce: () => 'nonce-001',
    fetch: async () => new Response(JSON.stringify({
      code: 0,
      message: 'success',
      data: { payment_no: 'PH001' },
      request_id: 'REQ001',
    })),
  });

  const response = await client.createPayment({
    out_order_no: 'OUT001',
    title: '测试订单',
    amount: 9900,
    mode: 'CASHIER',
  });

  assert.equal(response.data.payment_no, 'PH001');
});
