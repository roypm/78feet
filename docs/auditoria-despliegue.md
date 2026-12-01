# Auditoría de despliegue, operación y costes

- **Revisada:** 30/11/2026
- **Alcance:** preparación para entregar y desplegar 78feet en la cuenta del cliente, con infraestructura portable y costes previsibles.
- **Tipo de revisión:** estática y de solo lectura. No se modificó código ni se ejecutaron pruebas o despliegues. No se inspeccionaron cuentas, dominios, bases de datos ni ajustes remotos de proveedores.

## Conclusión

**El proyecto aún no tiene una ruta de despliegue de producción implementada.** El único Compose activo es el entorno local: construye desde `infra/Dockerfile.dev`, ejecuta Vite en modo desarrollo y carga datos iniciales locales. El TRD deja hosting, TLS y copias de seguridad para R8. Esto significa que la aplicación puede arrancar localmente, pero todavía no hay un artefacto, procedimiento de instalación o recuperación que se pueda entregar a un cliente.

La arquitectura vigente sí ofrece una base razonablemente portable: SPA Vite, API Fastify, worker Node persistente y PostgreSQL. Conviene mantener esas piezas y preparar imágenes de producción y un procedimiento de despliegue basado en contenedores. La infraestructura —incluidos PostgreSQL, almacenamiento durable, copias de seguridad, dominio y operación— debería pertenecer a la cuenta del cliente cuando compre la aplicación.

**Cloudflare Free puede servir para una demo/piloto con cuotas estrictas, o como capa frontal gratuita; no aloja la aplicación actual completa sin adaptaciones. Vercel Hobby no es adecuado para uso comercial según sus condiciones.** Ningún plan gratuito convierte por sí solo esta aplicación con PostgreSQL en un servicio de producción con recuperación garantizada.

## Hallazgos prioritarios

| Prioridad | Hallazgo | Evidencia e impacto |
|---|---|---|
| **Bloqueante** | No hay artefacto ni procedimiento de producción | Solo existe `infra/Dockerfile.dev`; Compose usa `vite dev` y puertos ligados a loopback. No hay imágenes de producción, servidor de estáticos, proxy/TLS, configuración de despliegue ni ensayo remoto. No se puede repetir hoy una instalación de producción a partir del repo. [`compose.yaml`](../compose.yaml#L1), [`infra/Dockerfile.dev`](../infra/Dockerfile.dev), [TRD §10](trd.md#L610). |
| **Bloqueante** | No hay copias de seguridad ni restauración ensayada | No hay política implementada/documentada de frecuencia, retención, cifrado, responsable, RPO/RTO o restauración. El propio TRD lo deja pendiente. Una caída o borrado de PostgreSQL podría perder cuentas, reservas, pagos, historial e imágenes. [TRD §10](trd.md#L610), [hoja de ruta R8](hoja-de-ruta.md#L98). |
| **Bloqueante** | Falta el procedimiento de primer administrador para producción | El seed está expresamente restringido a hosts y bases `feet_dev`/`feet_test`, e inserta datos de ejemplo locales. Eso protege producción de una siembra accidental, pero no existe en el repo un flujo seguro alternativo para crear la primera cuenta staff de una instalación nueva. [`seed.ts`](../packages/application/src/seed.ts#L11). |
| **Bloqueante** | Aún no está cerrada la preparación de privacidad | El TRD indica que la página de privacidad debe publicarse antes de producción. Se tratan DNI, contacto, reservas, pagos e imágenes; el cliente debe definir responsable, conservación, derechos y procedimiento de borrado. [TRD §11](trd.md#L626). |
| **Alta** | API y migración usan la misma credencial de base de datos | `DATABASE_URL` se comparte entre API, worker y proceso de migración en Compose. Para producción, una filtración o compromiso de un proceso tendría permisos más amplios de los necesarios. Separar rol de migraciones y rol de ejecución, con privilegios mínimos. [`compose.yaml`](../compose.yaml#L7), [`connection.ts`](../packages/db/src/connection.ts#L4), [`migrate.ts`](../packages/db/src/migrate.ts#L4). |
| **Alta** | El limitador por IP es local a una instancia y solo protege login | Hay límite de intentos de login en un `Map` en memoria. Se pierde al reiniciar, no se comparte entre réplicas y no limita las demás rutas. Además `trustProxy` está en `false`: si se pone un proxy delante, habrá que decidir explícitamente cómo obtener la IP real y dónde aplicar límites. No es una protección global contra tráfico abusivo. [`server.ts`](../apps/api/src/server.ts#L46). |
| **Alta** | La configuración de producción no valida el origen HTTPS | La cookie `Secure` se activa si `PUBLIC_ORIGIN` empieza por `https://`, pero el arranque no exige HTTPS ni valida que el origen sea una URL válida. Un valor incorrecto puede debilitar las cookies o impedir el acceso. Debe rechazarse al arrancar en producción si el origen no es HTTPS y coincide con el dominio publicado. [`auth.ts`](../apps/api/src/auth.ts#L22), [`main.ts`](../apps/api/src/main.ts#L8). |
| **Alta** | Las imágenes aumentan el tamaño y coste de PostgreSQL | Fotos y tipos de clase se guardan como `bytea` en PostgreSQL, hasta 5 MB por archivo. Esto simplifica el despliegue actual, pero hace crecer la base, las copias de seguridad y el tiempo de recuperación. Debe dimensionarse y medirse antes de producción. [TRD §3](trd.md#3-modelo-de-datos), [`server.ts`](../apps/api/src/server.ts#L72). |
| **Media** | No hay pipeline de CI ni promoción de imágenes | El TRD confirma que las verificaciones son locales; tampoco hay workflows de GitHub Actions ni definición de release/despliegue en el repo. Una entrega debería producir una imagen identificable y ejecutar verificaciones antes de actualizar la instalación del cliente. [TRD §2](trd.md#2-paquetes-y-contratos-del-destino). |
| **Media** | No hay observabilidad operativa completa | La API tiene endpoints de proceso y readiness, el worker escribe eventos JSON y Compose revisa un heartbeat. No hay configuración de métricas, alertas externas, retención de logs ni responsable de responder a fallos. Los healthchecks son una buena base, no sustituyen alertas ni recuperación. [`server.ts`](../apps/api/src/server.ts#L182), [`main.ts`](../apps/worker/src/main.ts#L26), [`compose.yaml`](../compose.yaml#L58). |
| **Media** | Hay que preservar semántica de conexión al escoger PostgreSQL | Cada proceso configura un pool de hasta 8 conexiones; el worker mantiene una conexión dedicada mientras posee el advisory lock de PostgreSQL. El límite agregado debe considerar número de réplicas, API, worker y migración. Un proxy/pooler debe conservar la semántica de locks de sesión o el planificador debe rediseñarse y probarse. [`connection.ts`](../packages/db/src/connection.ts#L6), [`main.ts`](../apps/worker/src/main.ts#L11). |

## Controles ya presentes

- **Readiness real:** `/api/v1/ready` consulta PostgreSQL y devuelve 503 si no está disponible; `/api/v1/health` comprueba el proceso. [`server.ts`](../apps/api/src/server.ts#L182)
- **Cierre ordenado:** API y worker atienden SIGTERM/SIGINT y cierran pool/liberan el lock. [`main.ts` API](../apps/api/src/main.ts#L17), [`main.ts` worker](../apps/worker/src/main.ts#L6)
- **Materialización idempotente y coordinada:** el worker usa advisory lock, reintentos acotados, recuperación al iniciar y señal de frescura. [TRD §10](trd.md#L610)
- **Migraciones serializadas:** `migrate.ts` obtiene advisory lock antes de aplicar Drizzle migrations. [`migrate.ts`](../packages/db/src/migrate.ts#L5)
- **Autenticación endurecida:** secretos member/staff diferentes y de al menos 32 caracteres; cookies HttpOnly y SameSite=Lax; rutas genéricas de Better Auth deshabilitadas. [`auth.ts`](../apps/api/src/auth.ts#L22)
- **Defensas en el borde:** mutaciones validan `Origin`; solicitudes y multipart tienen límites; los logs de Fastify redactan cookies, authorization, body y set-cookie. [`server.ts`](../apps/api/src/server.ts#L32)
- **Higiene del build local:** [`.dockerignore`](../.dockerignore) excluye `.env`, `*.env`, dependencias, documentos y assets opcionales. No encontré evidencia de que los `.env` entren en la imagen actual.
- **PostgreSQL no está expuesto externamente en Compose:** el puerto local se publica en loopback, adecuado para desarrollo. Esto no define la política de red de producción. [`compose.yaml`](../compose.yaml#L10)

## Cloudflare Free y Vercel Hobby bajo el requisito de no generar cargos

La comparación se refiere a los niveles gratuitos consultados el 30/11/2026. Los límites pueden cambiar. Las cuotas son una forma de fallar cerrados, pero causan indisponibilidad al alcanzarse.

| Criterio | Cloudflare Free | Vercel Hobby |
|---|---|---|
| Límites relevantes | Workers Free: 100.000 invocaciones al día y 10 ms de CPU por invocación. Los assets estáticos servidos sin ejecutar Worker son gratuitos y sin límite de peticiones. | Incluye 100 GB de transferencia y un millón de invocaciones de funciones, además de cuotas de CPU/memoria. |
| Qué pasa al superar la cuota gratuita | Las invocaciones de Worker reciben error (por ejemplo, 429); los límites gratuitos de D1 producen errores de consulta. No se convierten automáticamente en consumo de pago mientras la cuenta siga en Free. | Hobby pausa los proyectos al superar el uso incluido; no activa consumo de pago bajo demanda. |
| Restricción de uso | El plan gratuito de sitios se presenta para proyectos no críticos para el negocio. Hay que mantener una demo/piloto separada de la operación crítica del box. | Las condiciones restringen Hobby al uso personal y no comercial. No es una opción adecuada para desplegar una app que se vende a un cliente. |
| Encaje con el código actual | Requeriría portar la API y el planificador a Workers, y adaptar o reemplazar PostgreSQL. D1 Free limita cada DB a 500 MB y filas/blobs a 2 MB; el proyecto acepta imágenes de hasta 5 MB y las guarda en PostgreSQL. Haría falta reducirlas o separarlas en almacenamiento de objetos. | Las funciones no sustituyen directamente al proceso Node persistente. Seguiría haciendo falta una base PostgreSQL externa y resolver el worker programado. Hobby, además, no admite este uso comercial. |
| ¿Garantiza coste total cero? | Solo si se usan exclusivamente productos Free y no hay dominio, DB u otros productos de pago fuera de esa cuenta. Los límites de Workers no cubren R2 ni otros productos. | Solo los servicios del plan Hobby, sin productos externos, dominio de pago ni compras adicionales. La base PostgreSQL seguiría siendo externa. |

Fuentes oficiales: [límites Workers](https://developers.cloudflare.com/workers/platform/limits/), [assets estáticos](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [límites D1](https://developers.cloudflare.com/d1/platform/limits/), [límites de gasto de Cloudflare](https://developers.cloudflare.com/billing/manage/spend-management/), [planes Cloudflare](https://www.cloudflare.com/plans/), [plan Hobby Vercel](https://vercel.com/docs/plans/hobby), [límites Vercel](https://vercel.com/docs/limits), [pausa por cuota](https://vercel.com/docs/plans) y [condiciones Hobby](https://vercel.com/legal/terms).

**Resultado:** Cloudflare es más útil para una demo gratuita o una capa de DNS/CDN/WAF, pero no aloja el backend actual de manera gratuita sin una migración relevante. Vercel Hobby puede pausar sin cobrar exceso, pero sus condiciones no permiten el uso comercial previsto. Los límites de gasto de Cloudflare para Workers/Durable Objects son por producto, excluyen otras partidas y no garantizan un importe máximo exacto de factura; no se debe usar un plan de pago suponiendo que el límite es un tope absoluto.

Dominio, correo, almacenamiento, base PostgreSQL externa, backups y otros servicios pueden facturarse aparte. La etiqueta “free” de la web no asegura que toda la aplicación sea gratis.

## Destino recomendado para que el cliente lo mantenga

Mantener una arquitectura independiente del proveedor y que un operador pueda ejecutar como contenedores:

1. **Web:** `pnpm build` genera assets estáticos servidos desde una imagen/proxy de producción; sin Vite dev en producción.
2. **API:** imagen Node/Fastify, accesible solo por el proxy HTTPS y en el mismo origen `/api` para preservar cookies y evitar CORS innecesario.
3. **Worker:** proceso Node persistente separado, con PostgreSQL compatible con advisory locks de sesión, cierre ordenado y supervisión de frescura.
4. **Base de datos:** PostgreSQL con almacenamiento durable, TLS, usuario runtime de privilegios mínimos, rol separado de migración y copias de seguridad verificadas.
5. **Migraciones y bootstrap:** tarea explícita de migración antes de publicar una versión; un flujo de alta del primer administrador que no sea el seed local.
6. **Operación:** alertas de disponibilidad/errores/DB/disco y uso, retención de logs, restauración ensayada, guía de actualización y mecanismo de rollback compatible con las migraciones.
7. **Cuenta del cliente:** dominio, proveedor, base, secretos, backups y facturación creados y mantenidos por el cliente al aceptar la entrega. Cloudflare Free puede quedar delante del origen si su uso y criticidad encajan con sus términos; no debe alojar secretos ni conectarse directamente a PostgreSQL.

No recomiendo migrar ahora de PostgreSQL a D1 ni transformar el worker en cron serverless solo para obtener un despliegue gratis. Eso cambiaría la arquitectura de negocio y añadiría incompatibilidades (incluido el tamaño de imágenes) antes de que exista un cliente que defina presupuesto y operación.

## Secuencia para cerrar R8

1. Crear imágenes de producción con build reproducible; Compose local no debe ser el contrato de producción.
2. Definir configuración validada por entorno: HTTPS obligatorio, secretos desde el gestor del proveedor, límites y políticas de conexiones a DB.
3. Diseñar el primer alta staff y los roles de DB; retirar seed de ejemplo del camino de producción.
4. Elegir política de backup y restauración con el cliente: frecuencia/retención, cifrado, RPO/RTO, responsable y ensayo de restauración.
5. Añadir CI que construya artefactos versionados y ejecute verificaciones; documentar promoción y rollback.
6. Añadir rate limiting distribuido o de borde para login y cuotas por ruta; definir confianza del proxy antes de usar IP del cliente.
7. Añadir monitorización y alertas, publicar privacidad y completar la revisión de datos/retención.
8. Desplegar primero una instancia de prueba del cliente, comprobar health/readiness, migraciones, login, reservas, worker, backups y restauración; después aprobar producción.

**Gate de publicación:** no introducir datos reales de socios hasta que estén listos HTTPS, secretos, cuenta inicial, backups/restauración, límites de abuso, página de privacidad y una restauración ensayada.

## Límites de esta auditoría

- No se ejecutaron pruebas, build, Compose ni escáneres de seguridad; es una inspección de documentos y código fuente.
- No se validaron las capacidades, precios, cuotas o políticas de una cuenta real de proveedor; la tabla usa documentación pública enlazada y puede cambiar.
- La revisión no sustituye a una evaluación legal RGPD, una prueba de carga, un pentest ni un ensayo de despliegue/restauración.
- Estado de roadmap: R8 sigue pendiente en la [hoja de ruta](hoja-de-ruta.md#L98); el alojamiento y la restauración no se declaran completados.
