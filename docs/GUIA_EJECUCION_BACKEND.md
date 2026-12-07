# Guía de ejecución

Desde la raíz de la rama `mejora-backend-evaluacion2`, con Python 3.11+, Node 22 y Docker Compose v2. Usar una instancia y un volumen de demostración con datos ficticios y el puerto 4000 libre.

```sh
python scripts/gestionar_secretos.py
docker compose up -d --build --wait --wait-timeout 120
docker compose ps
docker compose exec -T inventory python seed_demo.py
node scripts/probar-seguimiento.mjs
```

Abrir http://127.0.0.1:4000 para la tienda. Con catálogo inicial y ejecución exclusiva, `node scripts/probar-seguimiento.mjs --verify-restart` crea dos pedidos, cancela uno, paga el otro mediante el adaptador sandbox y detiene y vuelve a iniciar todo el Compose para leer el pedido y stock persistidos. El recorrido requiere existencias para dos unidades del producto seleccionado. `docker compose stop` conserva el volumen. Para repetir desde cero usar una instancia de demostración nueva, con un nombre de proyecto distinto y el puerto libre.

```sh
python -m pip install -r api-python/requirements-dev.txt
python -m pytest api-python -v
npm ci
npm test
docker compose logs --no-color gateway clients orders inventory
```

Filtrar por el `request_id` impreso por el script. Las suites usan secretos ficticios y dobles de prueba. Los secretos de Compose se generan en archivos locales ignorados por Git. Mantener fuera de las capturas los encabezados de credenciales y el contenido de esos archivos.
