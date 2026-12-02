# 78feet

Gestión de boxes de CrossFit. Consulta el [PRD](docs/prd.md) y el [TRD](docs/trd.md) para conocer el producto y su arquitectura.

## Documentación

Documentos vigentes del proyecto:

- **Producto y experiencia:** [PRD](docs/prd.md), [flujo de la aplicación](docs/app-flow.md) y [sistema de diseño](docs/design-system.md).
- **Arquitectura y ejecución:** [TRD](docs/trd.md), [auditoría de despliegue](docs/auditoria-despliegue.md) y [guía del entorno local](#entorno-local).
- **Planificación:** [hoja de ruta](docs/hoja-de-ruta.md) y [auditoría web](docs/auditoria-web.md).
- **Tarifas flexibles y bonos por tipo:** [decisiones y plan implementado](docs/plans/tarifes-flexibles-i-bons.md), recogidos también en el PRD, TRD y flujo vigentes.
- **Colaboración:** [instrucciones del repositorio](AGENTS.md) y [convenciones de Git](docs/git-flow.md).

El [plan de refactor archivado](docs/historial/PLAN-REFACTOR.md), la [auditoría web](docs/auditoria-web.md) y las carpetas `docs/refactor-*` son historial y evidencia de etapas cerradas; no son el estado actual ni el backlog. `docs/grilling-results/` conserva los documentos de origen y no es fuente de verdad vigente. Para trabajo asistido, `.cursor/skills/` enruta las skills activas de `.agents/skills/`; `docs/setup-roy/` conserva el pack opcional instalado y su procedencia. La skill React requerida está en ese pack, en `docs/setup-roy/skills/vercel-react-best-practices/SKILL.md`.

## Entorno local

Requisitos: Docker con Compose v2+ (`watch` requiere 2.22+), Node 22+ y pnpm 11.16.0. No requiere Neon ni secretos remotos.

Copia `.env.example` a `.env` y completa sus variables. Está ignorado por Git y excluido de las imágenes. Usa la base `feet_dev`, puertos locales libres para DB/tests/web/API (referencia: 54329/54330/3000/3001) y credenciales exclusivas de desarrollo. `PUBLIC_ORIGIN` debe coincidir exactamente con la URL del navegador, por ejemplo `http://localhost:3000`. Genera dos secretos distintos de al menos 32 caracteres para `MEMBER_AUTH_SECRET` y `STAFF_AUTH_SECRET` (`openssl rand -hex 32`, dos veces). `ADMIN_EMAIL` es obligatorio. `NATIVE_ORIGINS` es una lista separada por comas de orígenes permitidos para el futuro cliente móvil; puede quedar vacía.

```bash
docker compose up   # construye, migra, siembra catálogo/admin y arranca todo
pnpm local:up       # lo mismo en segundo plano
pnpm local:dev      # sincroniza apps/web para recarga de Vite
pnpm local:logs
pnpm local:migrate
pnpm local:seed     # repetir la carga inicial si hace falta; no resetea contraseñas
pnpm local:test     # suite completa sobre feet_test aislada
pnpm local:smoke    # datos ficticios en feet_dev; shell SPA y API por rol
pnpm local:up && node infra/measure-local.mjs  # bytes del build y latencia local
pnpm local:down     # conserva datos de desarrollo
```

Abre `/login` en el puerto web configurado. Selecciona Equipo para el admin y usa `ADMIN_LOGIN_ID` / `ADMIN_PASSWORD`. Socio usa DNI y su contraseña independiente. No existe acceso por email ni recuperación por correo.

Compose contiene `db`, `migrate`, `api`, `worker`, `web`, `seed`, `db-test` y `test`. API/worker usan Drizzle/pg y los mismos casos de uso. La web es la SPA Vite: recibe únicamente `API_INTERNAL_URL`, el proxy de desarrollo reenvía `/api` a Fastify y el navegador envía la cookie. No tiene credenciales de base ni secretos de autenticación. El API publica `/api/v1/health` (proceso) y `/api/v1/ready` (DB, 503 si falla). El healthcheck web comprueba `/login`.

La DB de desarrollo persiste en `feet-local_dev-data`; `db-test` usa almacenamiento temporal y base `feet_test`. Los puertos PostgreSQL y API solo escuchan en loopback. Dentro de Docker los hosts DB son `db:5432` y `db-test:5432`. Compose y las herramientas locales usan `.env`; no cargan `.env.local`. Tras cambios en API/worker/paquetes/dependencias ejecuta `pnpm local:up`; watch solo sincroniza la web.

Para borrar únicamente los datos de esta composición local:

```bash
pnpm local:reset --confirm-local-data-loss
pnpm local:up
pnpm local:seed
```

La autorización de reset no se extiende a otras bases. Los runners de integración exigen PostgreSQL local y nombre `feet_test`, recrean sus schemas y no omiten casos sin configuración válida. `local:test` proporciona esa configuración y no usa el seed de desarrollo.

La migración de tarifas flexibles exige ese reset si la base local contiene bonos o reservas pagadas con el saldo universal anterior, porque esos datos no identifican el origen exacto del consumo. Reinicia `feet_dev` solo en el entorno local desechable; nunca uses este reset para otra base.

## Contratos y comprobaciones

```bash
pnpm contracts:generate # Zod/Fastify → OpenAPI → tipos del cliente
pnpm contracts:check    # regenera y rechaza diferencias
pnpm typecheck
pnpm build             # SPA Vite y comprobación del CSS, sin migraciones
pnpm local:test
```

En host, `TEST_DATABASE_URL` debe apuntar al puerto publicado de `db-test` para ejecutar `pnpm verify:backend`. Incluye dominio, catálogo Drizzle, integración de aplicación, API real, worker y pruebas web. `pnpm test` es el subconjunto dominio/web. Evidencias y límites de verificación: [R4](docs/refactor-r4/verificacion.md); bloqueos/transacciones: [R3](docs/refactor-r3/bloqueos.md).

El cliente común usa cookies, errores tipados, AbortSignal y no reintenta mutaciones. El contrato versionado está en `packages/contracts/openapi.json`; el generador convierte campos binarios multipart a `Blob`. Los DTO públicos se validan al serializar; nunca incluyen filas de autenticación.

## Materialización

El worker arranca recuperando el horizonte y después ejecuta a las 03:15 de Europe/Madrid, incluidos cambios de horario. Una conexión PostgreSQL mantiene el liderazgo mediante advisory lock; las réplicas esperan. Cada ejecución tiene tres intentos acotados; tras agotarlos el proceso continuo espera 30 segundos y recupera. Compose reinicia el proceso si pierde la conexión de liderazgo. SIGTERM/SIGINT libera recursos. El heartbeat comprueba frescura en un máximo de 26 horas.

`DATABASE_URL=... pnpm --filter @78feet/worker start --once` ejecuta una pasada sin servidor HTTP; si hay otro líder no materializa. Unicidad y transacciones hacen segura la repetición y concurrencia. No existe ruta cron ni configuración Vercel Cron activa.

## Estado

R3–R6 completas. Better Auth es el único sistema de autenticación y el worker el único planificador. La web vigente es la SPA Vite y consulta solo la API. El esquema vive en Drizzle; no hay cliente Prisma, Next, Neon ni Vercel en el árbol activo. El alojamiento sigue pendiente. Ningún comando local modifica recursos remotos. Expo y su comprobación en dispositivo corresponden a R7. Evidencia del corte: [plan archivado, §19](docs/historial/PLAN-REFACTOR.md).
