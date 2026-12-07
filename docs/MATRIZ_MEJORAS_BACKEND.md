# Matriz de mejoras

| Criterio | Situación original | Problema | Mejora | Evidencia | Resultado | Minuto |
|---|---|---|---|---|---|---|
| C1 y C8, contratos e inventario | Validación interna insuficiente | Entrada inválida antes de afectar stock | Enteros estrictos 1–20 y validación de identificador | Suite pytest y diff `8373cf0` | Doce casos de cantidades devuelven 422 y conservan stock en el doble. Validación de ID revisada en código. | Pendiente |
| C8, pagos | Clave restituía el registro por cliente | Asociación a un pedido distinto | Comprueba el pedido también al resolver colisión de índice | `test_payment_key_cannot_be_reused_for_another_order` | Repetición devuelve el mismo ID. Otra orden recibe 409. | Pendiente |
| C1 y C5, trazabilidad | Correlación incompleta entre servicios | No se podía seguir la reserva hasta Inventory | Propagación del identificador y log de operación/estado | Logs de Gateway, Clients, Orders e Inventory | Ver [resultados](RESULTADOS_PRUEBAS_BACKEND.md). | Pendiente |
| C3, C5 y C9, reproducibilidad | Cobertura automatizada sin despliegue real | Sin verificación continua de montajes y persistencia | Trabajo Compose con MongoDB y recorrido de compra | Run [47734737920](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47734737920) | Ver [resultados](RESULTADOS_PRUEBAS_BACKEND.md). | Pendiente |
| C6, GraphQL | Una falla de Inventory se convertía en lista vacía | El resumen mostraba falta de stock sin conocer la disponibilidad | Devuelve error `UPSTREAM_UNAVAILABLE` cuando Inventory responde 5xx | Prueba de fallo controlado en `tests/gateway.test.js` | Falló contra `537ed62` y pasó con `7f5dc00`. | Pendiente |
