import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDirectCheckout, registerWhatsAppCheckout } from './directCheckout.js';

const mainSource = await readFile(new URL('./main.jsx', import.meta.url), 'utf8');

test('finalização cria link direto do WhatsApp com os itens e total', () => {
  const checkout = createDirectCheckout([
    { id: 7, name: 'Brownie', price: 8.5, quantity: 2 },
    { id: 9, name: 'Morango do amor', price: 12, quantity: 1 }
  ], 29);

  const url = new URL(checkout.url);
  assert.equal(url.hostname, 'wa.me');
  assert.equal(url.pathname, '/5547984572173');
  assert.match(url.searchParams.get('text'), /2x Brownie/);
  assert.match(url.searchParams.get('text'), /1x Morango do amor/);
  assert.match(url.searchParams.get('text'), /R\$\s*29,00/);
});

test('site não oferece login de cliente e finaliza direto pelo WhatsApp', () => {
  assert.doesNotMatch(mainSource, /Continuar com Google|Faça login para finalizar|Trocar conta/);
  assert.match(mainSource, /await registerWhatsAppCheckout\(cartItems,/);
});

test('registra antes de abrir WhatsApp e usa número e preços persistidos', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  const calls = [];
  const api = { createWhatsAppOrder: async payload => {
    calls.push(payload);
    return { success: true, order: { id: 42, customer_name: 'Maria Silva', total_amount: 17, items: [{ name: 'Brownie', price: 8.5, quantity: 2 }] } };
  } };
  const result = await registerWhatsAppCheckout([{ id: 7, name: 'Brownie', price: 1, quantity: 2 }], { api, storage, customerName: '  Maria   Silva  ', randomUUID: () => 'request-test' });
  assert.deepEqual(calls, [{ request_id: 'request-test', customer_name: 'Maria Silva', items: [{ product_id: 7, quantity: 2 }] }]);
  const message = new URL(result.url).searchParams.get('text');
  assert.match(message, /Pedido #42/);
  assert.match(message, /Cliente: Maria Silva/);
  assert.match(message, /R\$\s*17,00/);
});

test('falha mantém token para repetir sem duplicar; sacola diferente recebe novo token', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  const calls = [];
  let sequence = 0;
  const options = { storage, customerName: 'Maria Silva', randomUUID: () => `request-${++sequence}`, api: { createWhatsAppOrder: async payload => {
    calls.push(payload);
    throw new Error('Conexão perdida');
  } } };
  for (const quantity of [1, 1, 2]) {
    await assert.rejects(registerWhatsAppCheckout([{ id: 7, quantity }], options), /Conexão perdida/);
  }
  assert.deepEqual(calls.map(call => call.request_id), ['request-1', 'request-1', 'request-2']);
});

test('nome obrigatório é validado antes de registrar o pedido', async () => {
  for (const customerName of [undefined, '', '   ', 'a'.repeat(101)]) {
    await assert.rejects(registerWhatsAppCheckout([{ id: 7, quantity: 1 }], {
      customerName, api: { createWhatsAppOrder: () => assert.fail('Não deve chamar a API') }
    }), /Informe seu nome/);
  }
});
