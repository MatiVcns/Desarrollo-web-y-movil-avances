# Resultados de pruebas del backend

## Versiones y ejecuciones

| Versión | Entorno | Ejecutadas | Aprobadas | Fallidas |
|---|---|---:|---:|---:|
| `537ed62` | [Actions 47732505050](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47732505050), pytest y Node | 20 | 20 | 0 |
| `ceb8d31` | [Actions 47734737920](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47734737920), pytest, Node y un recorrido Compose | 21 | 20 | 1 |
| `7f5dc00` | [Actions 47735075141](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47735075141), pytest, Node y recorrido Compose | 22 | 21 | 1 |
| `67e8c53` | [Actions 47735387620](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47735387620), pytest, Node y recorrido Compose | 22 | 22 | 0 |
| `7f5dc00` | Local, pytest con Python 3.12 y Mongo simulado, Node y dobles HTTP | 21 | 21 | 0 |

El recuento de Node usa el total de su ejecutor e incluye una prueba padre con subpruebas. Compose cuenta como un recorrido con varias comprobaciones. Los resultados de distintas versiones no se acumulan.

## Resultados y fuentes

| Comprobación | Esperado | Observado |
|---|---|---|
| Contratos de inventario | 422 y stock intacto para cantidades fuera del contrato. | 12 parametrizaciones aprobadas con Mongo simulado. El caso de identificador inválido se revisó en el código. |
| Propiedad y sesión | 401 sin sesión, 403 para el cliente ajeno y 200 para el titular. | pytest comprobó los rechazos. Compose comprobó sesión ausente, token inválido y consultas del titular. |
| Pedido, precio y stock | El servidor calcula el precio, reserva una vez y devuelve el mismo ID al repetir. Al cancelar un segundo pedido se libera su unidad. | Las aserciones pasaron en el recorrido de Compose antes del reinicio. pytest comprueba además que un total aportado por el cliente no se usa. |
| Pago sandbox local | 201 inicial y mismo ID al repetir, 409 al usar la clave para otro pedido, evento aprobado procesado una vez. | Compose llegó a 201 / 201 / 409 y el webhook respondió 200 dos veces con `processed` y `duplicate_ignored`. pytest también comprobó rechazo del webhook sin secreto. |
| Agregación y límites | Combinar Orders–Inventory con permisos, rechazar exceso de costo y profundidad sin invocar servicios. | Node comprobó agregación, sesión ausente y ambos límites con dobles HTTP. Compose obtuvo 200 de una consulta conjunta al catálogo y pedidos con servicios reales. |
| Falla de Inventory | El resumen debe informar indisponibilidad sin entregar datos de disponibilidad falsos. | La misma prueba de Node falló con el resolver de `537ed62`, que devolvió `disponible: false`. Con `7f5dc00` pasó y recibió `UPSTREAM_UNAVAILABLE` y `data: null`. |
| Persistencia | Pedido pagado y stock reservado después de reiniciar todos los servicios. | Compose aprobó las dos lecturas posteriores al reinicio en `67e8c53`. |
| Inicio y secretos | Servicios activos con credenciales descartables y MongoDB listo. | Compose inició con los montajes y todos los servicios Python respondieron a `/ready`. |

## Evidencia de correlación con MongoDB real

Extracto de la ejecución 47734737920. Los identificadores corresponden a la cuenta y datos ficticios de CI.

```text
[gateway] request_id=99ece587-4333-42b9-86ce-20feff17eaf4 auth_status=204
[auth] request_id=99ece587-4333-42b9-86ce-20feff17eaf4 decision=allow status=204
[orders] request_id=99ece587-4333-42b9-86ce-20feff17eaf4 jwt=verified decision=allow
[inventory] request_id=99ece587-4333-42b9-86ce-20feff17eaf4 operation=reserve status=200
[persistence] request_id=99ece587-4333-42b9-86ce-20feff17eaf4 collection=pedidos operation=insert_one order_id=6b1617d0cf297bfdb26eab76
[gateway] request_id=99ece587-4333-42b9-86ce-20feff17eaf4 orders_status=201
```

Extracto de la nueva ejecución, con marcas horarias UTC de GitHub.

```text
2026-12-07T02:25:53.1045736Z GET /api/pedidos/6b161931a6297857ba08b4a1 → 200 request_id=38523322-d049-4ef0-8fb6-7831bc181bab
2026-12-07T02:25:53.2792898Z Reiniciando Compose y esperando la disponibilidad de Gateway.
2026-12-07T02:26:46.5212948Z GET /api/pedidos/6b161931a6297857ba08b4a1 → 200 request_id=ecc9754c-c55d-45a4-919f-0bd8b3879ddc
2026-12-07T02:26:46.5316603Z Persistencia verificada: pedido pagado y stock después del reinicio.
```

## Incidencias, límites y reproducción

- En `ceb8d31`, el proceso del Gateway se había iniciado tras el reinicio, pero el primer GET devolvió `SocketError: other side closed`. `7f5dc00` añadió una sonda HTTP del Gateway para que `docker compose up --wait` espere su respuesta. El fallo se repitió en esa versión pese al estado saludable. En `67e8c53` los subprocesos de Compose se ejecutan de forma asíncrona, lo que permite que Node procese las conexiones cerradas durante el apagado. El recorrido siguiente pasó completo.
- En la primera corrida local de Python hubo 17 aprobadas y una fallida. El Python embebido omitía el directorio actual y su subproceso no pudo importar `main`. Con la ruta normal de importación, la repetición aprobó las 18 pruebas.
- Las 13 pruebas añadidas en `60e769f` pasaron en la rama actual. Su comparación con `f108a64` se hizo sobre el código. El caso GraphQL sí se ejecutó contra ambas implementaciones.
- El equipo local carecía de Docker y WSL. El entorno con MongoDB real se ejecutó en GitHub Actions.
- Pendientes de alcance: navegador de escritorio/móvil, fallo de dependencias desde interfaz real, carga/concurrencia, restauración tras fallos intermedios, y sandbox de un proveedor externo. No se midió rendimiento.
- Comandos, estado inicial y condiciones de reproducción en [la guía](GUIA_EJECUCION_BACKEND.md).
