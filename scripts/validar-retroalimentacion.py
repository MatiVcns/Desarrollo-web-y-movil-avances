"""Evidencia C4/C5/C7.1/C8/C9 sobre un proyecto Compose descartable."""
import concurrent.futures
import json
import math
import os
from pathlib import Path
import socket
import ssl
import statistics
import subprocess
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import uuid4

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
COMPOSE = ["docker", "compose", "-f", "docker-compose.yml", "-f", "docker-compose.tls.yml"]
BASE = "https://127.0.0.1:4443"
TLS = ssl.create_default_context(cafile=".tls/ca.crt")
EVIDENCE = ROOT / "evidencia-recuperacion"
EVIDENCE.mkdir(exist_ok=True)
RESULT = {"commit": subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(),
          "pruebas": {}, "rendimiento": [], "recursos": []}


def docker(*args, input_text=None):
    return subprocess.run(["docker", *args], input=input_text, check=True, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout.strip()


def compose(*args):
    return docker(*COMPOSE[1:], *args)


def request(path, body=None, token=None, headers=None):
    headers = dict(headers or {})
    if body is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = Request(BASE + path, None if body is None else json.dumps(body).encode(), headers)
    try:
        with urlopen(req, context=TLS, timeout=15) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None
    except HTTPError as error:
        raw = error.read()
        return error.code, json.loads(raw) if raw else None


def mongo(db, expression):
    return json.loads(compose("exec", "-T", "mongodb", "mongosh", "--quiet", db,
                              "--eval", f"print(JSON.stringify({expression}))").splitlines()[-1])


def check_transport():
    with socket.create_connection(("127.0.0.1", 4443), timeout=5) as connection:
        with TLS.wrap_socket(connection, server_hostname="127.0.0.1") as secured:
            version = secured.version()
            assert version in {"TLSv1.2", "TLSv1.3"}
    assert request("/health")[0] == 200
    with urlopen(BASE + "/", context=TLS, timeout=5) as response:
        assert b"WEIRD STYLE" in response.read()
    try:
        urlopen(BASE + "/health", timeout=5).close()
        raise AssertionError("El certificado local no debe ser confiable sin CA explícita")
    except URLError as error:
        assert isinstance(error.reason, ssl.SSLCertVerificationError)
    try:
        urlopen("http://127.0.0.1:4443/health", timeout=5).close()
        raise AssertionError("El puerto TLS aceptó HTTP")
    except (URLError, ConnectionResetError, OSError) as error:
        # urllib puede recibir el cierre sin respuesta del servidor TLS.
        if isinstance(error, HTTPError) and error.code < 400:
            raise
    services = ["https://clients:8000/ready", "https://inventory:8000/ready",
                "https://orders:8000/ready", "https://payments:8000/ready", "https://graphql:4001/health"]
    code = "Promise.all(JSON.parse(process.argv[1]).map(async u=>[u,(await fetch(u)).status])).then(x=>console.log(JSON.stringify(x))).catch(()=>process.exit(1))"
    private = dict(json.loads(compose("exec", "-T", "gateway", "node", "-e", code, json.dumps(services))))
    assert private == dict.fromkeys(services, 200)
    return {"protocolo": version, "https": 200, "sin_ca": "rechazado", "http": "rechazado",
            "servicios_privados_tls": private, "mongodb": "TCP privado sin TLS"}


def check_isolation():
    expected = {
        "gateway": set(), "graphql": set(), "mongodb": set(),
        "clients": {"jwt_secret"}, "inventory": {"jwt_secret", "orders_inventory_token"},
        "orders": {"jwt_secret", "orders_inventory_token", "orders_payments_token", "payments_orders_token"},
        "payments": {"jwt_secret", "payment_webhook_secret", "orders_payments_token", "payments_orders_token"},
    }
    actual = {}
    for service, desired in expected.items():
        if service != "mongodb":
            desired |= {"transport_ca", f"tls_{service}_cert", f"tls_{service}_key"}
        listing = compose("exec", "-T", service, "sh", "-c", "if test -d /run/secrets; then ls -1 /run/secrets; fi")
        assert set(listing.splitlines()) == desired, service
        actual[service] = sorted(desired)
        container_id = compose("ps", "-q", service)
        bindings = json.loads(docker("inspect", "--format", "{{json .NetworkSettings.Ports}}", container_id))
        published = [entry for port in (bindings or {}).values() for entry in (port or [])]
        assert published == ([{"HostIp": "127.0.0.1", "HostPort": "4443"}] if service == "gateway" else []), service
    status, catalog = request("/api/productos")
    assert status == 200
    payload = json.dumps({"items": [{"producto_id": catalog[0]["id"], "cantidad": 1}]}).encode().hex()
    code = (
        "import httpx; data=bytes.fromhex('" + payload + "'); "
        "url='https://inventory:8000/internal/inventory/reserve'; "
        "print(httpx.post(url, content=data, headers={'Content-Type':'application/json'}).status_code); "
        "print(httpx.post(url, content=data, headers={'Content-Type':'application/json','X-Service-Token':'credencial-ficticia'}).status_code)"
    )
    internal = [int(value) for value in compose("exec", "-T", "orders", "python", "-c", code).splitlines()]
    assert internal == [401, 401]
    gateway = request("/api/internal/inventory/reserve", {"items": []})[0]
    assert gateway == 404
    return {"montajes": actual, "publicado": "127.0.0.1:4443", "sin_credencial": 401,
            "credencial_invalida": 401, "ruta_privada_gateway": gateway}


def parallel(n, task):
    barrier = threading.Barrier(n, timeout=10)
    def start(i):
        barrier.wait()
        return task(i)
    with concurrent.futures.ThreadPoolExecutor(max_workers=n) as pool:
        return list(pool.map(start, range(n)))


def check_purchase():
    tag = uuid4().hex
    buyers = []
    for i in range(2):
        email, password = f"recuperacion-{tag}-{i}@example.com", uuid4().hex
        assert request("/api/auth/register", {"nombre": "Cliente de prueba", "email": email, "password": password})[0] == 201
        status, session = request("/api/auth/login", {"email": email, "password": password})
        assert status == 200
        buyers.append((session["access_token"], email))
    names = [f"Recuperacion-{tag}-{i}" for i in range(2)]
    stocks = [3, 1]
    products = []
    for name, stock in zip(names, stocks):
        record = dict(nombre=name, stock=stock, activo=True, precio=15990, categoria="poleras", talla="M", color="Negro", tags=[])
        products.append(mongo("bd_weirdstyle_inventory", f"db.productos.insertOne({json.dumps(record)}).insertedId.toString()"))
    def order(product, key, token):
        return request("/api/pedidos", {"items": [{"producto_id": product, "cantidad": 1, "talla": "M"}],
                       "direccion_entrega": "Calle Ficticia 123", "idempotency_key": key}, token)
    limited = parallel(10, lambda i: order(products[0], f"{tag}-limit-{i}", buyers[i % 2][0]))
    status_codes = [status for status, _ in limited]
    RESULT["pruebas"]["C8_stock_observado"] = status_codes
    assert status_codes.count(201) == 3 and status_codes.count(409) == 7, status_codes
    token, email = buyers[0]
    replays = parallel(8, lambda _: order(products[1], f"{tag}-unico", token))
    replay_statuses = [status for status, _ in replays]
    RESULT["pruebas"]["C8_reintentos_observados"] = replay_statuses
    assert replay_statuses == [201] * 8, replay_statuses
    order_ids = {item["id"] for _, item in replays}
    assert len(order_ids) == 1
    order_id = order_ids.pop()
    def pay(_):
        return request(f"/api/pagos/pedidos/{order_id}", {}, token, {"Idempotency-Key": f"{tag}-pay"})
    paid = parallel(8, pay)
    assert [status for status, _ in paid] == [201] * 8
    payment_ids = {item["id"] for _, item in paid}
    assert len(payment_ids) == 1
    assert all(item["pedido_id"] == order_id and item["monto"] == 15990 for _, item in paid)
    payment_id = payment_ids.pop()
    assert mongo("bd_weirdstyle_payments", f'db.pagos.countDocuments({{pedido_id:"{order_id}"}})') == 1
    for product, expected_count in zip(products, stocks):
        status, data = request(f"/api/productos/{product}")
        assert status == 200 and data["stock"] == 0
        assert mongo("bd_weirdstyle_orders", f'db.pedidos.countDocuments({{"items.producto_id":"{product}"}})') == expected_count
    headers = {"X-Webhook-Secret": Path(".secrets/payment_webhook_secret").read_text().strip()}
    event = {"event_id": f"{tag}-event", "payment_id": payment_id, "status": "approved"}
    assert request("/api/pagos/webhook/sandbox", event, headers=headers)[1]["status"] == "processed"
    assert request("/api/pagos/webhook/sandbox", event, headers=headers)[1]["status"] == "duplicate_ignored"
    before = {"stock_inicial": stocks, "stock_final": [0, 0], "confirmados": 3, "rechazados_por_stock": 7,
              "reintentos_pedido": 8, "reintentos_pago": 8, "pedidos_unicos_por_clave": 1,
              "pagos_unicos_por_clave": 1, "pedido": order_id, "pago": payment_id}
    RESULT["pruebas"]["C8"] = before
    compose("stop")
    compose("up", "-d", "--wait", "--wait-timeout", "120")
    assert request("/api/auth/me", token=token)[0] == 200
    assert request(f"/api/pedidos/{order_id}", token=token)[1]["estado"] == "pagado"
    assert request(f"/api/productos/{products[1]}")[1]["stock"] == 0
    assert mongo("bd_weirdstyle_clients", f'db.clientes.countDocuments({{email:{json.dumps(email)}}})') == 1
    assert mongo("bd_weirdstyle_payments", f'db.pagos.countDocuments({{pedido_id:"{order_id}",estado:"approved"}})') == 1
    status, replay = pay(0)
    assert status == 201 and replay["id"] == payment_id and replay["estado"] == "approved"
    return {"cliente": "persistido", "pedido": "pagado", "pago": "approved", "stock": 0,
            "reintento_pago_confirmado": "mismo identificador"}


def benchmark():
    ids = compose("ps", "-q").splitlines()
    done = threading.Event()
    def sample():
        while not done.is_set():
            output = docker("stats", "--no-stream", "--format", "{{json .}}", *ids)
            RESULT["recursos"].append([{"contenedor": r["Name"], "cpu": r["CPUPerc"], "ram": r["MemUsage"]}
                                       for r in map(json.loads, output.splitlines())])
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as monitor:
        collector = monitor.submit(sample)
        try:
            for _ in range(25):
                assert request("/api/productos")[0] == 200
            for workers, total in ((1, 200), (10, 500), (25, 700)):
                def hit(_):
                    started = time.perf_counter()
                    try:
                        status, _data = request("/api/productos")
                    except (OSError, URLError, TimeoutError):
                        status = 0
                    return status, (time.perf_counter() - started) * 1000
                start = time.perf_counter()
                with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
                    results = list(pool.map(hit, range(total)))
                elapsed = time.perf_counter() - start
                timings = sorted(ms for _, ms in results)
                statuses = {str(code): sum(status == code for status, _ in results) for code in {s for s, _ in results}}
                def percentile(fraction):
                    return timings[math.ceil(fraction * len(timings)) - 1]
                RESULT["rendimiento"].append({"concurrencia": workers, "solicitudes": total,
                    "duracion_s": round(elapsed, 3), "rps": round(total / elapsed, 2),
                    "promedio_ms": round(statistics.mean(timings), 2), "p50_ms": round(percentile(.50), 2),
                    "p95_ms": round(percentile(.95), 2), "p99_ms": round(percentile(.99), 2),
                    "errores_pct": round((total - statuses.get("200", 0)) * 100 / total, 2), "estados": statuses})
        finally:
            done.set()
            collector.result()


if __name__ == "__main__":
    try:
        RESULT["pruebas"]["C4"] = check_transport()
        RESULT["pruebas"]["C5"] = check_isolation()
        benchmark()
        RESULT["pruebas"]["C9"] = check_purchase()
    finally:
        report = json.dumps(RESULT, ensure_ascii=False, indent=2)
        (EVIDENCE / "resultados.json").write_text(report + "\n", encoding="utf8")
        # El log de CI muestra resultados, nunca credenciales ni cuerpos de autenticación.
        print(report, flush=True)
