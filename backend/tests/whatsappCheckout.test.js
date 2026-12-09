const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = ':memory:';
process.env.APP_ORIGIN = 'http://localhost:5173';
delete process.env.VERCEL;
delete process.env.DB_PROVIDER;

test('pedido WhatsApp sem login aparece no painel, baixa estoque uma vez e protege administração', async () => {
  const db = require('../src/config/database');
  let server;
  try {
    await require('../src/config/initDb')();
    const Product = require('../src/models/Product');
    const Admin = require('../src/models/Admin');
    const product = await Product.create({ name: 'Brownie', price: 8.5, category: 'Doces', stock_quantity: 3 });
    await Admin.create('tester', 'test-password-only');
    server = require('../src/app').listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (path, body, origin = process.env.APP_ORIGIN) => fetch(`${base}${path}`, {
      method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body)
    });
    const payload = { request_id: randomUUID(), customer_name: '  Maria   Silva  ', customer_id: 'forged', customer_email: 'forged@test.com', total_amount: 1, items: [{ product_id: product.id, quantity: 2 }] };
    assert.equal((await post('/api/orders/whatsapp', payload, 'https://evil.test')).status, 403);
    assert.equal((await post('/api/orders/whatsapp', { ...payload, items: [] })).status, 400);
    for (const customer_name of [null, '', '   ', 'a'.repeat(101), 123]) {
      assert.equal((await post('/api/orders/whatsapp', { ...payload, customer_name })).status, 400);
    }
    const response = await post('/api/orders/whatsapp', payload);
    assert.equal(response.status, 201);
    const { order } = await response.json();
    assert.equal(order.total_amount, 17);
    assert.equal(order.customer_name, 'Maria Silva');
    assert.equal(order.items[0].name, 'Brownie');
    assert.equal((await (await post('/api/orders/whatsapp', payload)).json()).order.id, order.id);
    assert.equal((await Product.getById(product.id)).stock_quantity, 1);
    assert.equal((await post('/api/orders/whatsapp', { ...payload, request_id: randomUUID() })).status, 409);
    assert.equal((await fetch(`${base}/api/admin/orders`)).status, 401);
    const login = await post('/api/admin/login', { username: 'tester', password: 'test-password-only' });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    for (const path of ['/api/admin/orders', '/api/admin/dashboard']) {
      const result = await (await fetch(`${base}${path}`, { headers: { cookie } })).json();
      assert.equal(result.orders.length, 1);
      assert.equal(result.orders[0].id, order.id);
      assert.equal(result.orders[0].status, 'pending');
      assert.equal(result.orders[0].customer_name, 'Maria Silva');
      assert.equal(result.orders[0].customer_email, null);
      assert.equal(result.orders[0].customer_id, `whatsapp:${payload.request_id}`);
    }
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await new Promise(resolve => db.close(resolve));
  }
});
