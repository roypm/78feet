## Estado del proyecto

El proyecto está en desarrollo, sin usuarios en producción. Los datos actuales son de prueba y prescindibles. Priorizar una única implementación vigente. No añadir compatibilidad hacia atrás, formatos antiguos, alias, redirecciones de legado ni implementaciones paralelas salvo petición explícita o dependencia externa comprobada. Al sustituir un comportamiento, actualizar sus consumidores y eliminar el anterior. Se permite reiniciar la base de datos de desarrollo y recrear sus datos cuando sea necesario para el cambio solicitado. Esta autorización no se extiende a producción ni a otros entornos.

## Setup Roy
Optional resources for AI-assisted work are installed in `docs/setup-roy/`. When the user names a resource or the task clearly fits the pack, inspect the installed tree and its available guidance, then read the relevant resources and follow those that apply. Use only paths that actually exist. Otherwise work normally.

## React
Al crear, revisar o refactorizar la SPA, leer `docs/setup-roy/skills/vercel-react-best-practices/SKILL.md` y aplicar las reglas de React que correspondan. No hay runtime Next: no aplican Server Components, `next/*` ni el alojamiento de Vercel. Si hay diferencias, prevalece la documentación del proyecto.

## Commits
`<emoji> <tipo>: <resumen en imperativo>`, ej. `✨ feat: calcular cupo semanal`.
Tabla de emoji por tipo en `docs/git-flow.md`.

## Documentación

[`README.md`](README.md) es el índice del repositorio y explica qué documento consultar según la tarea.
Las fuentes vigentes son PRD, TRD, flujo, sistema de diseño y hoja de ruta. Si discrepan con el grilling
o con registros de refactor, prevalecen las fuentes vigentes. No copies su contenido aquí.

Leer PRD y TRD antes de tocar dominio, API, modelo de datos o pantallas. Seguir la hoja de ruta al
construir producto. `docs/historial/PLAN-REFACTOR.md`, `docs/auditoria-web.md` y `docs/refactor-*` son historial y
evidencia de trabajo cerrado; no describen por sí solos el estado actual. No editar los originales del
grilling salvo petición explícita.

## Recursos de agentes y UI

`.cursor/skills/ui-78feet/SKILL.md` es la capa de enrutamiento del proyecto para trabajo visual. Las
skills activas de vendor indicadas por ella viven en `.agents/skills/`. `docs/setup-roy/` conserva el pack
opcional instalado y su procedencia; consultar allí solo los recursos que apliquen. La skill React
obligatoria sigue en `docs/setup-roy/skills/vercel-react-best-practices/SKILL.md`.

Fuente de verdad visual: [`docs/design-system.md`](docs/design-system.md).
Antes de tocar pantallas, componentes, estilos o toasts, seguir
[`.cursor/skills/ui-78feet/SKILL.md`](.cursor/skills/ui-78feet/SKILL.md).
No instalar packs extra de diseño sin pedirlo.
