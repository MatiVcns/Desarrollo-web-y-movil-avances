# Recuperación de Evaluación 2 · Evidencia oficial

**Equipo** S2 – XP31 · WEIRD STYLE

**Resultado inicial** 86,75/100 · 6,2

**Criterios abordados** C4, C5, C7.1, C8 y C9

| Criterio | Observación y nivel original | Cambio | Evidencia y resultado | Minuto |
|---|---|---|---|---|
| C4 | 3/4 · Transporte seguro. | HTTPS con una CA de prueba entre navegador, Gateway, GraphQL y servicios Python. Cada servicio tiene un certificado propio. | TLS 1.3 en Gateway, 200 con CA, rechazo sin CA y de HTTP en el puerto TLS. Respuesta 200 sobre HTTPS en cada servicio privado. | Pendiente |
| C5 | 3/4 · Aislamiento de secretos y servicios. | El perfil TLS solo publica Gateway en loopback. Cada servicio monta su propia clave TLS y las credenciales de aplicación que utiliza. | Montajes coinciden con la lista por servicio. HTTP 401 sin credencial o con credencial inválida y 404 en Gateway para la ruta privada. | Pendiente |
| C7.1 | 2/4 · Caracterización cuantitativa y ADR. | Medición HTTPS con concurrencia 1/10/25 y muestras de CPU/RAM de todos los contenedores. | 1.400 lecturas HTTPS, 0 errores. Se registraron caudal, promedio, p50/p95/p99 y dos muestras de recursos. [ADR actualizado](solemne2-arquitectura.md#9-adr-analítica-y-grpc). | Pendiente |
| C8 | 3/4 · Integración, concurrencia e idempotencia. | Serialización de la misma clave dentro de Orders y recuperación del pago asociado al repetir la clave después de confirmar. | Tres compras y siete HTTP 409 con stock inicial tres. Ocho reintentos de pedido y ocho de pago devolvieron un único ID por operación. Stock final 0. | Pendiente |
| C9 | 3/4 · Integración reproducible y persistencia real. | Pipeline con Compose, MongoDB real, búsquedas de persistencia y reinicio de todos los servicios. | Cliente, pedido pagado, pago aprobado y stock 0 confirmados tras reiniciar. El pago repetido conservó su ID. | Pendiente |

C1, C2, C3, C6 y C7.2 obtuvieron 4/4 en la retroalimentación oficial. Se mantuvieron sus funcionalidades. El ajuste en el proceso de GraphQL habilita TLS y conserva sus consultas, resolvers y reglas existentes.

[Ejecución con TLS](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47959259749) · [Artefacto con resultados, métricas y trazas](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47959259749/artifacts/16123091123) · [Regresión del backend](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47959256979) · [Navegador, escritorio y móvil](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47959256975). El código ejecutado corresponde a `985a5e5`.

**Comparación C8.** En [la primera corrida](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47958884570), ocho solicitudes con la misma clave y una sola unidad dieron un HTTP 201 y siete HTTP 409. La repetición posterior a la corrección dio ocho HTTP 201 con el mismo identificador y un solo documento de pedido. Los ocho intentos simultáneos de pago crearon un único pago. Tras aprobar el webhook, duplicarlo y reiniciar, la clave volvió a recuperar el pago aprobado.

### Qué presentar en el video

1. Mostrar el diagnóstico oficial y explicar por qué se priorizaron estos cinco criterios.
2. Mostrar la comprobación con CA confiable y el rechazo del cliente sin CA. Abrir el perfil TLS y señalar que solo Gateway publica un puerto.
3. Comparar las ocho respuestas del primer ensayo y de la repetición. Mostrar tres reservas exitosas, siete rechazos por stock y una compra repetida que conserva su ID.
4. Usar el ADR para explicar qué se midió, qué pasó al aumentar la concurrencia y por qué los datos de REST no permiten atribuir una mejora hipotética a gRPC.
5. Mostrar la comprobación del pedido pagado, el cliente y el pago en MongoDB después del reinicio. Usar solamente IDs ficticios, códigos HTTP y nombres de montajes.

La instalación local de Windows ejecuta procesos nativos. Las mediciones y verificaciones de Docker se realizaron en el runner de CI. El perfil TLS cifra los enlaces HTTP, mientras MongoDB usa TCP dentro de la red privada. La CA es local de pruebas. La concurrencia de reintentos se validó con un proceso Orders, como está configurado en Compose. Un despliegue con varias réplicas requeriría coordinación distribuida para garantizar la misma respuesta al reintentar en otra réplica. La prueba no cubre carga de escritura sostenida ni transacciones entre dominios ante fallos intermedios.
