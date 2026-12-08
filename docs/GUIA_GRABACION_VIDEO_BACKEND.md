# Guía de grabación · 13 minutos

| Tiempo | Participación | Evidencia en pantalla y explicación |
|---|---|---|
| 00:00–01:30 | Integrante 1 | Presentar WEIRD STYLE, S2 – XP31, 86,75/100 y nota 6,2. Mostrar las cinco observaciones de la retroalimentación oficial. |
| 01:30–04:00 | Integrante 2 | Mostrar `docker-compose.tls.yml` y C4/C5 en `resultados.json`. Explicar HTTPS, confianza en la CA, puerto 4443 en loopback y montajes específicos. Mostrar los dos HTTP 401 y el rechazo 404 de la ruta privada en Gateway. |
| 04:00–07:00 | Integrante 1 | Comparar el ensayo de una unidad antes y después de la corrección. Mostrar ocho HTTP 201 con un ID, y la prueba independiente de tres compras, siete rechazos y stock 0. Abrir el bloqueo por clave en `api-python/main.py`. |
| 07:00–09:00 | Integrante 2 | Mostrar los ocho reintentos de pago, la confirmación sandbox y el reinicio con cliente, pedido y pago persistidos. Usar el artefacto si el reinicio excede el tiempo. |
| 09:00–12:00 | Ambos | Mostrar la tabla C7.1. Explicar latencia p50/p95/p99, caudal, errores y dos muestras de CPU/RAM. Fundamentar la decisión de conservar REST y GraphQL con el alcance medido. |
| 12:00–13:00 | Ambos | Mostrar la matriz y resumir los límites. La CA es de prueba, MongoDB usa TCP privado y se validó una instancia de Orders. |

Ensayar con datos ficticios y preparar la demo con stock disponible. Registrar en la matriz el minuto real de cada evidencia después de grabar. Evitar pestañas o paneles que muestren credenciales.

Abrir antes de grabar la [matriz oficial](MATRIZ_MEJORAS_BACKEND.md), el [ADR](solemne2-arquitectura.md#9-adr-analítica-y-grpc) y el [run con Docker](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47959259749). Para probar localmente con Docker, usar el bloque HTTPS de `README.md`. Si el PC carece de Docker, presentar los resultados del runner, indicando su entorno.
