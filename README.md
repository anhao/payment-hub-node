# Payment Hub Node.js SDK

npm 包名：`@alone88/payment-hub`

开源仓库：`https://github.com/anhao/payment-hub-node`

许可证：MIT

## 安装

```bash
npm install @alone88/payment-hub
```

本仓库内开发测试：

```bash
npm test
```

## 创建收银台支付

```js
import { PaymentHubClient, wechatPayContext } from '@alone88/payment-hub';

const client = new PaymentHubClient({
  baseUrl: 'https://payhub.alapi.cn',
  appKey: 'your_app_key',
  appSecret: 'your_app_secret',
});

const response = await client.createPayment({
  out_order_no: 'WPUSH202606180001',
  title: 'WPUSH 年费会员',
  amount: 9900,
  mode: 'CASHIER',
  // 微信 JSAPI / 小程序收银台支付时传入；普通扫码支付可不传。
  extra: wechatPayContext({
    scene: 'MINI',
    appid: 'wx-mini-appid',
    openid: 'openid-from-miniapp',
  }),
});

console.log(response.data.payment_url);
```

CommonJS 也支持：

```js
const { PaymentHubClient } = require('@alone88/payment-hub');
```

`wechatPayContext()` 会生成 `extra.pay_context.wechat`，Hub 会用其中的 `appid` 过滤支付账户，并在微信 JSAPI / 小程序下单时传递 `openid`。

## 查询和退款

```js
const payment = await client.getPayment('PH20260618ABC123XYZ0');

const refund = await client.createRefund({
  payment_no: 'PH20260618ABC123XYZ0',
  out_refund_no: 'WPUSH_REFUND_001',
  amount: 9900,
  reason: '用户申请退款',
});
```

## Webhook 验签

```js
const { verifyWebhookSignature } = require('@alone88/payment-hub');

const ok = verifyWebhookSignature(req.headers, rawBody, 'your_app_secret');
if (!ok) {
  res.statusCode = 401;
  res.end('invalid signature');
  return;
}

// 幂等处理 payment.success / refund.success ...
res.setHeader('content-type', 'application/json');
res.end(JSON.stringify({ code: 0 }));
```

## 支付完成跳转验签

```js
import { verifyReturnUrl } from '@alone88/payment-hub';

const query = Object.fromEntries(new URL(req.url, 'https://merchant.example').searchParams);

if (!verifyReturnUrl(query, 'your_app_secret')) {
  res.statusCode = 401;
  res.end('invalid signature');
  return;
}

// 仅用于页面展示或定位订单；最终发货仍以 Webhook / 主动查询为准。
const paymentNo = query.payment_no;
```
