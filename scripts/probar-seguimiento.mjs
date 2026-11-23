import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.WEIRD_STYLE_GATEWAY || 'http://127.0.0.1:4000';
const suffix = randomUUID();
const email = `seguimiento-${suffix}@example.com`;
const password = randomUUID();
const orderKey = `video-${suffix}`;

async function check(path, expected, { method = 'GET', token, body } = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000)
  });
  const id = response.headers.get('x-request-id');
  console.log(`${method} ${path} → ${response.status}${id ? ` request_id=${id}` : ''}`);
  assert.equal(response.status, expected);
  return response;
}

const page = await check('/', 200);
assert.match(await page.text(), /weird\s*style/i);
const products = await (await check('/api/productos', 200)).json();
const product = products.find(item => item.activo && item.stock > 0);
assert.ok(product, 'Se requiere un producto de prueba con stock');
await check('/api/auth/register', 201, {
  method: 'POST', body: { nombre: 'Cliente de seguimiento', email, password }
});
const { access_token: token } = await (await check('/api/auth/login', 200, {
  method: 'POST', body: { email, password }
})).json();
assert.ok(token, 'El login debe emitir un JWT');
const body = {
  items: [{ producto_id: product.id, cantidad: 1, talla: product.talla }],
  direccion_entrega: 'Dirección ficticia 123',
  idempotency_key: orderKey
};
await check('/api/pedidos', 401, { method: 'POST', body });
const rejected = await check('/api/pedidos', 401, { method: 'POST', token: 'invalid', body });
const accepted = await check('/api/pedidos', 201, { method: 'POST', token, body });
assert.ok(rejected.headers.get('x-request-id'));
assert.ok(accepted.headers.get('x-request-id'));
const order = await accepted.json();
assert.equal(order.estado, 'pendiente_pago');
assert.equal(order.items[0].producto_id, product.id);
const replay = await (await check('/api/pedidos', 201, { method: 'POST', token, body })).json();
assert.equal(replay.id, order.id);
const history = await (await check('/api/pedidos/mios', 200, { token })).json();
assert.equal(history.length, 1, 'La cuenta de prueba debe tener un solo pedido');
assert.equal(history[0].id, order.id);
console.log(`order_id=${order.id} estado=${order.estado}`);
