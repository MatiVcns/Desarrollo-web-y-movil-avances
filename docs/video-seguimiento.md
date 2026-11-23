# Video de seguimiento de WEIRD STYLE

La compra del frontend primero crea un pedido y luego inicia el pago sandbox. Para las cinco evidencias del video, sigue la solicitud **POST /api/pedidos** y su cabecera de respuesta **X-Request-ID**. El Auth Service se ejecuta dentro del contenedor privado `clients`; el Gateway le pide validar el JWT. El contenedor `orders` comprueba el JWT de forma independiente con el secreto montado por Compose y registra el pedido en MongoDB.

## Preparación

En PowerShell, desde el repositorio y con Docker Desktop iniciado:

```powershell
git switch solemne2-backend
git pull --ff-only entrega solemne2-backend
python scripts/gestionar_secretos.py
docker compose config --quiet
docker compose up -d --build --wait
docker compose exec -T inventory python seed_demo.py
```

Abre **http://127.0.0.1:4000/**. El Gateway sirve el frontend. En Compose, FastAPI escucha en el puerto 8000 de cada contenedor. Comprueba su disponibilidad con `docker compose ps` y, si un servicio está fallando, con `docker compose logs --tail 50 NOMBRE_DEL_SERVICIO`.

## Prueba antes de grabar

```powershell
node scripts/probar-seguimiento.mjs
```

La prueba crea una cuenta ficticia y un pedido pendiente de pago. Comprueba el rechazo de solicitudes sin JWT y con JWT inválido, la creación del pedido, la repetición idempotente y la lectura desde el historial. Usa una base de desarrollo con datos ficticios. Cada ejecución exitosa reserva una unidad de inventario.

## Guion

1. **Frontend.** “Este es el catálogo de WEIRD STYLE. Ya inicié sesión con una cuenta de prueba. Agrego un producto al carrito, ingreso una dirección ficticia y finalizo el pedido”. Abre DevTools → Network → Fetch/XHR antes de confirmar. Muestra el `POST /api/pedidos`, el estado **201** y **X-Request-ID** en *Response Headers*. Mantén contraída la sección *Request Headers*, que contiene el JWT. Inicia sesión antes de grabar para evitar mostrar las credenciales o la respuesta del login.
2. **API Gateway.** “Con este identificador localizo la misma llamada: el Gateway pidió una validación al Auth Service y, al recibir 204, la envió a Orders”. Muestra las líneas `auth=check`, `auth_status=204` y `route=orders`.
3. **Auth Service.** “Clients verifica la firma y vigencia del JWT. Para esta llamada, su decisión fue permitir”. Muestra `[auth]`, `decision=allow` y `status=204`.
4. **Backend.** “Orders vuelve a validar el JWT con el secreto que tiene montado. Después aplica las reglas del pedido”. Muestra `[orders]` y `jwt=verified decision=allow`. El valor del secreto queda fuera de la evidencia.
5. **Persistencia.** “Orders confirma la inserción en la colección pedidos. El identificador coincide con lo que respondió el Gateway”. Muestra `[persistence]` y verifica el documento desde MongoDB. El pago de esta demo es sandbox y se inicia en otra solicitud.

Para reunir las líneas de esa ejecución, copia **X-Request-ID** desde Chrome:

```powershell
$requestId = 'PEGAR-ID-DE-CHROME'
docker compose logs --no-color --since 15m gateway clients orders | Select-String -SimpleMatch $requestId
```

Para verificar el pedido en MongoDB, reemplaza el identificador con el `id` de la respuesta de creación:

```powershell
$orderId = 'PEGAR-ID-DEL-PEDIDO'
if ($orderId -notmatch '^[a-f0-9]{24}$') { throw 'ID de pedido inválido' }
docker compose exec -T mongodb mongosh bd_weirdstyle_orders --quiet --eval "db.pedidos.findOne({_id:ObjectId('$orderId')},{_id:1,estado:1,total:1})"
```

Guarda la captura de Network, las líneas filtradas y la lectura de Mongo con la fecha, el commit y el resultado observado. Si la prueba falla, registra el último punto comprobado.

## Evaluación 3

La rúbrica pide al menos tres recorridos críticos que cubran lectura, cambio persistente y acceso protegido. Para cada uno, prepara casos exitoso, de rechazo y de límite o recuperación. Registra el requisito, criterio, prueba, ejecución, evidencia y conclusión. Incluye una pantalla con agregación GraphQL de dos subsistemas y sus pruebas de permisos y fallos parciales. Este guion cubre el pedido del video. El expediente, la validación del pago y los demás recorridos se documentan por separado.
