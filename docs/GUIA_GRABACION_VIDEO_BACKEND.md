# Guía de grabación · 13 minutos

| Tiempo | Participación | Evidencia en pantalla y explicación |
|---|---|---|
| 00:00–01:30 | Integrante 1 | Presentar nombres, sección, tienda, nota 6,2 y línea base presunta. Explicar por qué se priorizan stock y pagos. |
| 01:30–05:00 | Integrante 2 | Mostrar diff, validación estricta, comprobación del pedido vinculado al pago, cabecera de correlación y workflow. Señalar qué se verifica en cada suite. |
| 05:00–08:00 | Integrante 1 | Mostrar `docker compose ps`, registro y creación a través del Gateway. Seguir el mismo ID de petición por Clients, Orders e Inventory. Mostrar pedido y cambio de stock. |
| 08:00–10:00 | Integrante 2 | Mostrar cancelación y restitución, reintento y conflicto de pago, confirmación sandbox y lectura del pedido después del reinicio. Usar el resultado de una ejecución verificada si el reinicio excede el tiempo. |
| 10:00–12:00 | Ambos | Mostrar resultados reales de pytest y Actions. Explicar 422 sin efectos, 409 entre pedidos y el error visible de GraphQL cuando falla Inventory. Explicar el alcance de los dobles. |
| 12:00–13:00 | Ambos | Comparar con la línea base, resumir pendientes y distinguir el sandbox de una integración con proveedor externo. |

Ensayar con datos ficticios y preparar la demo con stock disponible. Registrar en la matriz el minuto real de cada evidencia después de grabar. Evitar pestañas o paneles que muestren credenciales.
