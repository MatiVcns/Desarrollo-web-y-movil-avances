# Pendientes de la Evaluación 3

La suite del backend y el recorrido HTTP sirven como apoyo al expediente. La Evaluación 3 exige conectar acciones de una interfaz responsiva con solicitudes, decisiones, estado persistido y resultados visibles, sobre una versión identificable.

1. Inventariar todos los flujos con requisito, rol, pantalla, servicios, riesgo y contrato. Priorizar al menos catálogo, compra y consulta protegida de pedidos. Registrar la decisión previa sobre analítica/gRPC o actualizarla con evidencia.
2. Auditar la integración del frontend de catálogo, autenticación, compra e historial. Verificar en navegador el botón existente «Resumen agregado» y comprobar que la misma pantalla comunica el error de Inventory y conserva los permisos. La regresión de GraphQL ya cubre el contrato con un doble HTTP.
3. Preparar criterios de éxito, rechazo y límite/recuperación antes de ejecutar. Incluir expiración, roles, pedido ajeno, límite GraphQL, doble reintento, indisponibilidad controlada, recarga y consistencia de estado.
4. Ejecutar los recorridos críticos al menos dos veces desde un estado controlado, cubriendo escritorio y móvil. Registrar hora con zona, SHA, ejecutor, navegador, viewport, IDs y estado inicial. Vincular pantalla, HTTP depurado, traza y lectura independiente de datos.
5. Conservar el registro original de fallos, abrir incidencias, justificar causas y volver a probar la corrección y sus regresiones en condiciones comparables.
6. Elaborar informe, contratos, matriz de trazabilidad, índice de evidencias, protocolo reproducible, bitácora de incrementos y contribuciones. Calcular cobertura de diseño, ejecución, aprobación y logro demostrado con los denominadores de la pauta.
7. Preparar la defensa de dos integrantes para ejecutar un caso crítico y un fallo controlado, y reconstruir la evidencia de una conclusión.

Cadena sugerida para empezar: requisito R01 → flujo F01 → criterio CA01 → prueba P01 → ejecución RUN01 → evidencia E01 → conclusión, con límites y seguimiento.
