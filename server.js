// API Gateway público: única entrada del navegador a REST y GraphQL.
const express = require('express');
const { randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const https = require('node:https');
const path = require('node:path');
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
const API_URL = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const GRAPHQL_URL = process.env.GRAPHQL_INTERNAL_URL || 'http://127.0.0.1:4001/graphql';
const serviceUrls = {
  clients: (process.env.CLIENTS_URL || API_URL).replace(/\/$/, ''),
  inventory: (process.env.INVENTORY_URL || API_URL).replace(/\/$/, ''),
  orders: (process.env.ORDERS_URL || API_URL).replace(/\/$/, ''),
  payments: (process.env.PAYMENTS_URL || API_URL).replace(/\/$/, '')
};
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://127.0.0.1:5500,http://localhost:5500').split(',').map(x => x.trim());
const requestCounts = new Map();

app.use((req, res, next) => {
  const bucket = Math.floor(Date.now() / 60000);
  const key = `${req.ip}:${bucket}`;
  const count = requestCounts.get(key) || 0;
  if (count >= Number(process.env.RATE_LIMIT_PER_MINUTE || 120)) return res.status(429).json({ detail: 'Límite de solicitudes superado' });
  requestCounts.set(key, count + 1);
  for (const storedKey of requestCounts.keys()) if (!storedKey.endsWith(`:${bucket}`)) requestCounts.delete(storedKey);
  next();
});
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key, X-Request-ID');
  res.setHeader('Access-Control-Expose-Headers', 'X-Request-ID');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.all(/^\/api\/(.*)$/, async (req, res) => {
  const route = req.params[0];
  const segment = route.split('/')[0];
  const targetName = ['auth', 'clientes', 'admin'].includes(segment) ? 'clients' :
    ['productos'].includes(segment) ? 'inventory' :
    ['pedidos'].includes(segment) ? 'orders' :
    ['pagos'].includes(segment) ? 'payments' : null;
  if (!targetName || !['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) return res.status(404).json({ detail: 'Ruta no disponible' });
  const requestId = randomUUID();
  res.setHeader('X-Request-ID', requestId);
  const trace = targetName === 'orders' && route === 'pedidos' && req.method === 'POST';
  const authHeaders = req.headers.authorization ? { Authorization: req.headers.authorization } : {};
  try {
    if (trace) {
      console.log(`[gateway] request_id=${requestId} auth=check service=clients`);
      const validation = await fetch(`${serviceUrls.clients}/internal/auth/validate`, {
        method: 'POST',
        headers: { ...authHeaders, 'X-Request-ID': requestId },
        redirect: 'error',
        signal: AbortSignal.timeout(3000)
      });
      console.log(`[gateway] request_id=${requestId} auth_status=${validation.status}`);
      if (validation.status === 401 || validation.status === 403) {
        const challenge = validation.headers.get('www-authenticate');
        if (challenge) res.setHeader('WWW-Authenticate', challenge);
        return res.status(validation.status).json({ detail: 'Autenticación no autorizada' });
      }
      if (validation.status !== 204) return res.status(503).json({ detail: 'Servicio de autenticación no disponible' });
      console.log(`[gateway] request_id=${requestId} route=orders method=POST`);
    }
    const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const upstream = await fetch(`${serviceUrls[targetName]}/${route}${query}`, {
      method: req.method,
      headers: {
        ...authHeaders,
        'X-Request-ID': requestId,
        ...(req.headers['idempotency-key'] ? { 'Idempotency-Key': req.headers['idempotency-key'] } : {}),
        ...(req.headers['x-webhook-secret'] ? { 'X-Webhook-Secret': req.headers['x-webhook-secret'] } : {}),
        ...(req.headers['content-type'] ? { 'Content-Type': req.headers['content-type'] } : {})
      },
      ...(['POST', 'PUT'].includes(req.method) ? { body: JSON.stringify(req.body || {}) } : {}),
      signal: AbortSignal.timeout(6000)
    });
    if (trace) console.log(`[gateway] request_id=${requestId} orders_status=${upstream.status}`);
    res.status(upstream.status);
    if (upstream.status === 204) return res.end();
    res.type('application/json').send(await upstream.text());
  } catch (_) {
    res.status(503).json({ detail: 'Servicio backend temporalmente no disponible' });
  }
});

app.post('/graphql', async (req, res) => {
  try {
    const upstream = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {})
      },
      body: JSON.stringify(req.body || {}),
      signal: AbortSignal.timeout(7000)
    });
    res.status(upstream.status).type('application/json').send(await upstream.text());
  } catch (_) {
    res.status(503).json({ errors: [{ message: 'GraphQL Gateway temporalmente no disponible', extensions: { code: 'UPSTREAM_UNAVAILABLE' } }] });
  }
});

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'api-gateway' }));
app.use(express.static(path.join(__dirname, 'frontend')));
const port = Number(process.env.PORT || 4000);
const { TLS_CERT_FILE, TLS_KEY_FILE } = process.env;
if (Boolean(TLS_CERT_FILE) !== Boolean(TLS_KEY_FILE)) {
  throw new Error('HTTPS requiere el certificado y la clave del Gateway');
}
const listener = TLS_CERT_FILE
  ? https.createServer({ cert: readFileSync(TLS_CERT_FILE), key: readFileSync(TLS_KEY_FILE), minVersion: 'TLSv1.2' }, app)
  : app;
listener.listen(port, '0.0.0.0', () => console.log(`API Gateway ${TLS_CERT_FILE ? 'HTTPS' : 'HTTP'} escuchando en el puerto ${port}`));
