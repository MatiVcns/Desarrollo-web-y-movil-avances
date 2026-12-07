# Evaluación 3 · Integración y validación de WEIRD STYLE

## Alcance y entorno

WEIRD STYLE vende ropa. Se seleccionaron tres recorridos críticos que cubren el catálogo público, la creación de un pedido con pago sandbox y la consulta protegida del historial. El punto de partida es el backend validado en `7d1367c`. El Gateway sirve el frontend y enruta las operaciones REST. GraphQL consulta Orders e Inventory. Clients autentica y Payments ejecuta el adaptador sandbox local. MongoDB y los cinco archivos de secretos se crean en cada trabajo aislado de CI. Los cuatro servicios Python y ambos gateways son los componentes reales del proyecto.

```text
Chromium → API Gateway → Clients
                       → Orders → Inventory y Payments
                       → Payments → Orders
                       → GraphQL → Orders e Inventory
Cada servicio privado usa su base lógica en MongoDB.
```

## Matriz de requisitos y protocolo

| Requisito y flujo | Pantalla, rol y riesgo | Criterio de aceptación y prueba | Evidencia |
|---|---|---|---|
| R01 / F01 · Consultar catálogo | Productos destacados. Visitante. Riesgo medio por discrepancias de precios. | CA01 / P01 · La tarjeta presenta el nombre y precio de GraphQL y permite accionar el carrito. | `P01-catalogo.png`, P01 en `registro.json`. |
| R02 / F02 · Comprar | Cuenta, carrito y pedido. Cliente. Riesgo alto por reservas y cobros. | CA02 / P02–P03 · La UI solicita sesión antes de comprar. Una compra válida inicia una intención sandbox y produce un pedido con precio del servidor y una unidad reservada. | `P03-compra.png`, P02–P03 en `registro.json` y `trazas.txt` correlacionadas por ID. |
| R03 / F03 · Consultar pedido propio | Historial y Resumen agregado. Cliente. Riesgo alto por exposición y disponibilidad engañosa. | CA03 / P04–P06 · El titular recupera un pedido pagado en una nueva sesión. El resumen indica indisponibilidad cuando se detiene Inventory y vuelve a funcionar al iniciarlo. Cerrar sesión borra el historial y la API devuelve 401 a una nueva solicitud sin sesión. | `P04-historial.png`, capturas P05 y P04–P06 en `registro.json`. |

Cada ejecución usa un volumen nuevo, catálogo de prueba, una identidad aleatoria de `example.com` y dirección ficticia. Playwright registra versión de Chromium, dimensiones, hora UTC, SHA e ID de ejecución. Las aserciones, el registro y las capturas se producen en `scripts/validar-evaluacion-3.cjs`. La confirmación sandbox se simula mediante una llamada autorizada desde el proceso de prueba. La fase que muestra su resultado se ejecuta desde Chromium.

El trabajo de escritorio usa 1440 × 900. El móvil usa 390 × 844 con emulación táctil. Cada trabajo repite los seis casos sobre su propio despliegue y MongoDB; por eso los dos registros tienen IDs y recursos distintos. El workflow elimina los volúmenes solo de los runners descartables de CI.

## Reproducir y localizar evidencias

En GitHub Actions, abrir **Evaluación 3 · integración en navegador** desde la rama de recuperación y elegir la ejecución de interés. Descargar `evaluacion-3-escritorio` y `evaluacion-3-movil`. Usar `registro.json` como índice. Para P03, buscar el campo `solicitud` en `trazas.txt`. El registro incluye solo campos de negocio necesarios, códigos e identificadores ficticios. No se guardan HAR, cabeceras de autorización ni trazas completas del navegador.

Para repetir localmente, usar un proyecto Compose descartable con el puerto 4000 libre y Chromium instalado mediante Playwright. El runner fija Ubuntu 24.04, Node 22 y Playwright 1.56.1.

```sh
python3 scripts/gestionar_secretos.py
docker compose up -d --build --wait --wait-timeout 150
docker compose exec -T inventory python seed_demo.py
npm install --prefix /tmp/wh-eval3 --no-audit --no-fund playwright@1.56.1
/tmp/wh-eval3/node_modules/.bin/playwright install chromium
EVAL3_VIEWPORT=escritorio NODE_PATH=/tmp/wh-eval3/node_modules node scripts/validar-evaluacion-3.cjs
```

Para una segunda repetición, conservar la primera carpeta de evidencia y usar un proyecto y volumen nuevos, con el mismo puerto libre. Cambiar `EVAL3_VIEWPORT` a `movil`.

## Resultados observados

Versión ejecutada: `5e0cb2f51ce75969223e0967b6e8150640b4242f`. [Ejecución 47750673615](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47750673615), 7 de diciembre de 2026. Los resultados corresponden a tres recorridos críticos y seis casos distintos, repetidos en dos runners con volúmenes separados.

| Ejecución | Casos observados | Aprobados | Fallidos | Bloqueados | Artefacto |
|---|---|---:|---:|---:|---|
| `47750673615-1-escritorio` | P01 a P06, 1440 × 900 | 6 | 0 | 0 | [Escritorio](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47750673615/artifacts/16029698488) |
| `47750673615-1-movil` | P01 a P06, 390 × 844 emulado | 6 | 0 | 0 | [Móvil](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47750673615/artifacts/16029458123) |

Dentro de este protocolo, la cobertura de diseño fue 3/3 requisitos, la ejecución 6/6 pruebas distintas, la aprobación 6/6 pruebas distintas con las dos repeticiones aprobadas y el logro observado 3/3 requisitos del alcance definido. En total hubo 12 observaciones válidas. Las métricas se limitan a este subconjunto de la Evaluación 3.

- **R01** · Chromium mostró el catálogo cargado desde GraphQL y el precio publicado por Inventory.
- **R02** · La interfaz bloqueó una compra sin sesión, registró una cuenta ficticia y permitió comprar tras iniciar sesión. Orders devolvió HTTP 201, Payments devolvió HTTP 201 y la lectura posterior mostró una unidad menos. La prueba verificó el mismo ID en Gateway, Clients, Orders, Inventory y la escritura.
- **R03** · Tras confirmar el sandbox y recargar, una nueva sesión recuperó el pedido pagado. El resumen agregó información de Inventory, mostró una indisponibilidad real y funcionó tras restaurar el servicio. Al cerrar sesión el historial se vació y la lectura directa sin credenciales recibió HTTP 401.
- La [regresión del backend](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47750673564) también pasó en esa versión.

Índice dentro de cada ZIP: E01, catálogo y registro P01. E02, compra y registro P02–P03. E03, trazas correlacionadas de P03. E04, historial y registro P04. E05, capturas de indisponibilidad y recuperación y registro P05. E06, P06 en `registro.json`.

### Incidencias y validación posterior

| Incidencia | Hallazgo y corrección | Verificación |
|---|---|---|
| I01 | GitHub rechazó la primera definición del workflow. Se trasladó la resolución de `NODE_PATH` al paso de ejecución. | El siguiente intento pudo crear los dos trabajos. [Run inicial](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47750516689). |
| I02 | Playwright 1.56.1 rechazó la instalación en Ubuntu 26.04. El workflow ahora usa Ubuntu 24.04. | Instalación y ejecución de los dos trabajos aprobadas en [el run final](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47750673615). [Intento anterior](https://github.com/MatiVcns/Desarrollo-web-y-movil-avances/actions/runs/47750557875). |
| I03 | La revisión del frontend encontró que el historial quedaba visible al cerrar sesión. Se limpia al iniciar o cerrar sesión y se descartan respuestas tardías de una sesión anterior. | P06 aprobó el cierre de sesión y el rechazo HTTP en ambos viewports. La respuesta tardía se revisó en código. |

Los intentos I01 e I02 quedaron bloqueados antes de ejecutar los escenarios funcionales y se conservan separados de los conteos del run final.

## Alcance que queda abierto

- Completar el inventario de pantallas y operaciones secundarias. Incorporar pruebas del rol administrador, sesión expirada y denegación a otra cuenta desde el frontend. La suite del backend conserva sus verificaciones de rol, propiedad, contratos, idempotencia y límites GraphQL.
- El caso de caída controla la disponibilidad real de Inventory. No mide carga, concurrencia ni latencia. El viewport móvil es emulado y el pago usa un adaptador local. Mantener estas limitaciones en las conclusiones.
- Revisar si la decisión arquitectónica previa sobre analítica o gRPC sigue siendo aplicable al caso y fundamentarla en el expediente. El recorrido evaluado usa REST y GraphQL.
- Completar nombres, sección y contribuciones identificables de ambos integrantes. En la defensa, mostrar un flujo crítico, una falla controlada y cómo se reconstruye la evidencia con el ID de solicitud.
