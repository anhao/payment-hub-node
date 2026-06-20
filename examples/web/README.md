# Node Web Demo

Run from `sdks/node`:

```bash
PAYMENT_HUB_BASE_URL=https://payhub.alapi.cn \
PAYMENT_HUB_APP_KEY=your_app_key \
PAYMENT_HUB_APP_SECRET=your_app_secret \
node examples/web/server.js
```

Open `http://127.0.0.1:8083`.

Use `http://127.0.0.1:8083/webhook` as the demo Webhook endpoint when testing through a tunnel.
