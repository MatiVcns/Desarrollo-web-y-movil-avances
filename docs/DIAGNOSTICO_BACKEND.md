# Diagnóstico del backend

La línea base es `f108a64`, indicada por el equipo como versión presumiblemente evaluada. La nota original comunicada por el equipo fue 6,2. El diagnóstico surge de revisar el código y las pruebas, ya que el equipo no recibió retroalimentación individual.

| Prioridad | Hallazgo | Impacto |
|---|---|---|
| Alta | El contrato interno de inventario carecía de una cota estricta por línea y validación íntegra antes de procesar el lote. | Una petición inválida podía alterar existencias o romper el flujo del pedido. |
| Alta | La búsqueda de pagos por cliente y clave no verificaba el pedido asociado. | Una repetición con otra orden podía devolver la intención equivocada. |
| Media | La traza de `82cfcf7` correlacionaba Gateway, autenticación, pedidos y escritura, pero el cliente HTTP interno no propagaba el identificador. | Faltaba evidencia directa del servicio de inventario. |
| Media | Las pruebas iniciales de CI usan un doble de MongoDB y servicios HTTP simulados para GraphQL. | Una suite verde no acredita arranque, montajes ni persistencia de Compose. |
| Alta | El resumen GraphQL trataba un error de Inventory como un catálogo vacío. | El historial mostraba «sin stock» aunque la disponibilidad era desconocida. La interfaz existente ahora recibe un error del servicio. |

Se conserva la separación Clients, Inventory, Orders y Payments. GraphQL ya tenía límites de costo y profundidad en la línea base. El proveedor de pagos es un adaptador sandbox local. Quedan por evaluar fallos parciales durante compensaciones y coordinación concurrente entre pagos y cancelación.

```sh
git diff --stat f108a64 7f5dc00
git diff f108a64 7f5dc00 -- api-python/main.py api-python/tests/test_api.py graphql.js
```
