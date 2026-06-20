const assert = require('node:assert/strict');
const { test } = require('node:test');

const { createServer } = require('../examples/web/server');

test('web demo serves the payment form', async () => {
  const server = createServer({
    baseUrl: 'https://payhub.example.test',
    appKey: 'app-key',
    appSecret: 'app-secret',
    fetch: async () => new Response('{}'),
  });

  const response = await request(server, 'GET', '/');

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /Payment Hub Node Demo/);
  assert.match(response.body, /Create Cashier Payment/);
});

function request(server, method, path, body = '') {
  return new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      const req = require('node:http').request({
        method,
        host: '127.0.0.1',
        port,
        path,
        headers: body ? { 'content-type': 'application/x-www-form-urlencoded' } : {},
      }, (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          server.close();
          resolve({ statusCode: res.statusCode, body: data });
        });
      });
      req.on('error', (error) => {
        server.close();
        reject(error);
      });
      req.end(body);
    });
  });
}
