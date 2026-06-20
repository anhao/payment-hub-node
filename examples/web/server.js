const http = require('node:http');
const { URLSearchParams } = require('node:url');
const { PaymentHubClient, verifyWebhookSignature } = require('../../src');

function createServer(options = {}) {
  const baseUrl = options.baseUrl || process.env.PAYMENT_HUB_BASE_URL || 'https://payhub.alapi.cn';
  const appKey = options.appKey || process.env.PAYMENT_HUB_APP_KEY || '';
  const appSecret = options.appSecret || process.env.PAYMENT_HUB_APP_SECRET || '';
  const client = new PaymentHubClient({
    baseUrl,
    appKey,
    appSecret,
    fetch: options.fetch,
  });

  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'POST' && req.url === '/webhook') {
        const body = await readBody(req);
        if (!verifyWebhookSignature(req.headers, body, appSecret)) {
          sendText(res, 401, 'invalid signature');
          return;
        }
        sendJson(res, 200, { code: 0 });
        return;
      }

      if (req.method === 'POST' && req.url === '/pay') {
        const form = new URLSearchParams(await readBody(req));
        const amount = Math.max(1, Number(form.get('amount') || '1'));
        const response = await client.createPayment({
          out_order_no: `NODE_DEMO_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`,
          title: form.get('title') || 'Node SDK Demo',
          amount,
          mode: 'CASHIER',
          return_url: absoluteUrl(req, '/'),
        });
        sendHtml(res, page('Payment Created', resultHtml(response), baseUrl, appKey, absoluteUrl(req, '/webhook')));
        return;
      }

      sendHtml(res, page('Payment Hub Node Demo', formHtml(), baseUrl, appKey, absoluteUrl(req, '/webhook')));
    } catch (error) {
      sendHtml(res, page('Create Payment Failed', `<pre>${escapeHtml(error.message)}</pre>`, baseUrl, appKey, absoluteUrl(req, '/webhook')));
    }
  });
}

function formHtml() {
  return `
    <form method="post" action="/pay">
      <label>Title <input name="title" value="Node SDK Demo"></label>
      <label>Amount cents <input name="amount" type="number" min="1" value="1"></label>
      <button type="submit">Create Cashier Payment</button>
    </form>
  `;
}

function resultHtml(response) {
  const data = response.data || {};
  return `
    <p>Payment No: <code>${escapeHtml(data.payment_no || '')}</code></p>
    <p><a href="${escapeHtml(data.payment_url || '')}" target="_blank" rel="noreferrer">Open cashier</a></p>
    <pre>${escapeHtml(JSON.stringify(response, null, 2))}</pre>
    <p><a href="/">Back</a></p>
  `;
}

function page(title, body, baseUrl, appKey, webhookUrl) {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <style>
    body{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.5}
    form{display:grid;gap:12px;max-width:360px}
    input{display:block;width:100%;box-sizing:border-box;padding:8px;margin-top:4px}
    button{padding:10px 14px}
    pre{background:#f6f8fa;padding:16px;overflow:auto}
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p>Base URL: <code>${escapeHtml(baseUrl)}</code></p>
  <p>App Key: <code>${escapeHtml(appKey || 'not set')}</code></p>
  ${body}
  <p>Webhook URL for this demo: <code>${escapeHtml(webhookUrl)}</code></p>
</body>
</html>`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function absoluteUrl(req, path) {
  const proto = req.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${req.headers.host || '127.0.0.1:8083'}${path}`;
}

function sendHtml(res, html) {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html);
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'content-type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(text);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8083);
  createServer().listen(port, '127.0.0.1', () => {
    console.log(`Node demo listening on http://127.0.0.1:${port}`);
  });
}

module.exports = { createServer };
