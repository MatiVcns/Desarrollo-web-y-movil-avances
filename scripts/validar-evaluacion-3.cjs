const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { mkdir, readFile, writeFile } = require('node:fs/promises');
const { promisify } = require('node:util');
const { chromium } = require('playwright');

const exec = promisify(execFile);
const baseURL = 'http://127.0.0.1:4000';
const folder = 'evidencia-evaluacion-3';
const mobile = process.env.EVAL3_VIEWPORT === 'movil';
const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const run = {
  id: `${process.env.GITHUB_RUN_ID || 'local'}-${process.env.GITHUB_RUN_ATTEMPT || '1'}-${mobile ? 'movil' : 'escritorio'}`,
  fecha: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || 'local',
  ejecutor: process.env.GITHUB_ACTOR || 'local',
  entorno: 'Docker Compose, MongoDB y Chromium',
  viewport,
  emulacionMovil: mobile,
  pruebas: []
};

async function main() {
  await mkdir(folder, { recursive: true });
  const browser = await chromium.launch();
  run.navegador = `Chromium ${browser.version()}`;
  const context = await browser.newContext({ baseURL, viewport, isMobile: mobile, hasTouch: mobile });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const suffix = randomUUID();
  const email = `eval3-${suffix}@example.com`;
  const password = randomUUID();
  let product, order, payment;

  function response(method, path, query) {
    return page.waitForResponse(r => new URL(r.url()).pathname === path && r.request().method() === method
      && (!query || r.request().postDataJSON().query.includes(query)));
  }

  async function clickAndRead(selector, path, query) {
    const received = response('POST', path, query);
    await page.locator(selector).click();
    return received;
  }

  async function check(id, esperado, operation) {
    const entry = { id, esperado };
    run.pruebas.push(entry);
    try {
      entry.observado = await operation();
      entry.estado = 'aprobada';
      console.log(`${id} aprobada`);
    } catch (error) {
      entry.estado = 'fallida';
      entry.observado = error instanceof assert.AssertionError
        ? 'Una aserción del protocolo no coincidió con el resultado esperado.'
        : 'No se completó la interacción o la comunicación con un servicio.';
      throw error;
    }
  }

  async function login() {
    await page.getByRole('link', { name: 'Mi cuenta', exact: true }).click();
    await page.locator('#cuenta-email').fill(email);
    await page.locator('#cuenta-password').fill(password);
    const received = await clickAndRead('#boton-login', '/api/auth/login');
    assert.equal(received.status(), 200);
    await page.locator('#estado-cuenta').filter({ hasText: 'Sesión iniciada' }).waitFor();
    await page.locator('#cuenta-password').fill('');
  }

  try {
    await check('P01', 'El catálogo de Chromium coincide con GraphQL y se puede usar en el viewport declarado.', async () => {
      const catalog = response('POST', '/graphql', 'Catalogo');
      await page.goto('/');
      const received = await catalog;
      assert.equal(received.status(), 200);
      product = (await received.json()).data.getProductos.find(item => item.activo && item.stock >= 2);
      assert.ok(product);
      const card = page.locator('.producto').filter({ hasText: product.nombre });
      await card.locator(`button[data-producto-id="${product.id}"]`).waitFor();
      assert.equal(await card.locator('.precio').textContent(), '$' + product.precio.toLocaleString('es-CL'));
      await page.locator('.titulo-seccion').first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${folder}/P01-catalogo.png` });
      return { http: 200, producto: product.nombre, productoId: product.id, precio: product.precio, stock: product.stock };
    });
    await check('P02', 'La interfaz pide iniciar sesión antes de comprar y registra una cuenta ficticia.', async () => {
      assert.equal(await page.locator('#cuenta').isVisible(), false);
      assert.equal(await page.locator('#compra').isVisible(), false);
      await page.getByRole('link', { name: 'Carrito', exact: true }).click();
      await page.locator('#boton-finalizar-pedido').click();
      await page.locator('#estado-pedido').filter({ hasText: 'Inicia sesión para crear el pedido' }).waitFor();
      await page.getByRole('link', { name: 'Mi cuenta', exact: true }).click();
      await page.locator('#cuenta-nombre').fill('Cliente de prueba');
      await page.locator('#cuenta-email').fill(email);
      await page.locator('#cuenta-password').fill(password);
      const registration = await clickAndRead('#boton-registro', '/api/auth/register');
      assert.equal(registration.status(), 201);
      await page.locator('#estado-cuenta').filter({ hasText: 'Cuenta creada' }).waitFor();
      await login();
      return { registro: 201, inicioSesion: 200, bloqueoEnPantalla: true };
    });
    await check('P03', 'La compra exige el número de domicilio, guarda la dirección, inicia el pago y reserva una unidad.', async () => {
      await page.locator('.menu').getByRole('link', { name: 'Productos' }).click();
      const card = page.locator('.producto').filter({ hasText: product.nombre });
      await card.getByRole('button', { name: 'Agregar al carrito' }).click();
      await page.getByRole('link', { name: 'Carrito', exact: true }).click();
      await page.locator('#correo-seguimiento').filter({ hasText: email }).waitFor();
      await page.locator('#direccion-entrega').fill('Calle Ficticia');
      await page.locator('#boton-finalizar-pedido').click();
      await page.locator('#estado-pedido').filter({ hasText: 'Ingresa el número de casa o edificio' }).waitFor();
      assert.equal(await page.locator('#numero-domicilio:focus').count(), 1);
      await page.locator('#numero-domicilio').fill('123-B');
      if (mobile) await page.locator('#departamento-entrega').fill('402');
      const [orderResponse, paymentResponse] = await Promise.all([
        response('POST', '/api/pedidos'),
        page.waitForResponse(r => new URL(r.url()).pathname.startsWith('/api/pagos/pedidos/')
          && r.request().method() === 'POST'),
        page.locator('#boton-finalizar-pedido').click()
      ]);
      assert.equal(orderResponse.status(), 201);
      order = await orderResponse.json();
      assert.equal(order.direccion_entrega, mobile ? 'Calle Ficticia 123-B, depto. 402' : 'Calle Ficticia 123-B');
      assert.equal(paymentResponse.status(), 201);
      payment = await paymentResponse.json();
      assert.equal(payment.pedido_id, order.id);
      assert.equal(order.total, product.precio);
      assert.equal(payment.monto, order.total);
      assert.equal(order.items[0].cantidad, 1);
      await page.locator('#estado-pedido').filter({ hasText: order.id }).filter({ hasText: 'Pago sandbox pendiente' }).waitFor();
      const stock = await context.request.get(`/api/productos/${product.id}`);
      assert.equal(stock.status(), 200);
      assert.equal((await stock.json()).stock, product.stock - 1);
      const requestId = orderResponse.headers()['x-request-id'];
      assert.ok(requestId);
      const { stdout } = await exec('docker', ['compose', 'logs', '--no-color', 'gateway', 'clients', 'orders', 'inventory']);
      for (const tag of ['[gateway]', '[auth]', '[orders]', '[inventory]', '[persistence]']) {
        assert.ok(stdout.split('\n').some(line => line.includes(tag) && line.includes(`request_id=${requestId}`)));
      }
      await page.screenshot({ path: `${folder}/P03-compra.png` });
      return { pedido: order.id, solicitud: requestId, total: order.total, stockFinal: product.stock - 1, pedidoHttp: 201, pagoHttp: 201, direccionEntrega: order.direccion_entrega };
    });
    await check('P04', 'El webhook sandbox confirma el pedido y el historial lo recupera tras iniciar una nueva sesión.', async () => {
      const secret = (await readFile('.secrets/payment_webhook_secret', 'utf8')).trim();
      const webhook = await context.request.post('/api/pagos/webhook/sandbox', {
        headers: { 'X-Webhook-Secret': secret },
        data: { event_id: `eval3-${suffix}`, payment_id: payment.id, status: 'approved' }
      });
      assert.equal(webhook.status(), 200);
      assert.equal((await webhook.json()).status, 'processed');
      await page.reload();
      await login();
      const received = await clickAndRead('#boton-historial', '/graphql', 'misPedidos');
      assert.equal(received.status(), 200);
      const item = (await received.json()).data.misPedidos.find(item => item.id === order.id);
      assert.equal(item.estado, 'pagado');
      const row = page.locator('#lista-pedidos li').filter({ hasText: order.id });
      await row.filter({ hasText: 'pagado' }).waitFor();
      const summary = await clickAndRead('#lista-pedidos li button', '/graphql', 'resumenPedido');
      const data = (await summary.json()).data.resumenPedido;
      assert.equal(data.pedido_id, order.id);
      assert.equal(data.lineas[0].precio_actual, product.precio);
      await row.filter({ hasText: product.nombre }).waitFor();
      await page.screenshot({ path: `${folder}/P04-historial.png` });
      return { pedido: order.id, estado: item.estado, precioActual: data.lineas[0].precio_actual, webhook: 200 };
    });
    await check('P05', 'El resumen comunica caída real de Inventory y se recupera al restaurarlo.', async () => {
      await exec('docker', ['compose', 'stop', 'inventory']);
      let code;
      try {
        const failed = await clickAndRead('#lista-pedidos li button', '/graphql', 'resumenPedido');
        code = (await failed.json()).errors[0].extensions.code;
        assert.equal(code, 'UPSTREAM_UNAVAILABLE');
        await page.locator('#lista-pedidos li').filter({ hasText: 'Servicio backend temporalmente no disponible' }).waitFor();
        await page.screenshot({ path: `${folder}/P05-indisponibilidad.png` });
      } finally {
        await exec('docker', ['compose', 'up', '-d', '--wait', '--wait-timeout', '90', 'inventory']);
      }
      const recovered = await clickAndRead('#lista-pedidos li button', '/graphql', 'resumenPedido');
      assert.equal((await recovered.json()).data.resumenPedido.estado, 'pagado');
      await page.locator('#lista-pedidos li').filter({ hasText: product.nombre }).waitFor();
      await page.screenshot({ path: `${folder}/P05-recuperacion.png` });
      return { pedido: order.id, error: code, estadoTrasRecuperar: 'pagado' };
    });
    await check('P06', 'Al cerrar sesión, el historial se oculta y el servidor rechaza una consulta sin sesión.', async () => {
      await page.locator('#boton-logout').click();
      assert.equal(await page.locator('#lista-pedidos li').count(), 0, 'El cierre de sesión debe vaciar el historial');
      await page.locator('#boton-historial').click();
      await page.locator('#estado-historial').filter({ hasText: 'Inicia sesión para consultar tu historial' }).waitFor();
      const denied = await context.request.get('/api/pedidos/mios');
      assert.equal(denied.status(), 401);
      return { bloqueoEnPantalla: true, filasVisibles: 0, http: 401 };
    });
  } finally {
    await writeFile(`${folder}/registro.json`, JSON.stringify(run, null, 2));
    await browser.close();
  }
}

main().catch(error => {
  console.error(`Validación interrumpida en ${run.pruebas.at(-1)?.id || 'preparación'} (${error.name}). Consultar registro y trazas.`);
  process.exitCode = 1;
});
