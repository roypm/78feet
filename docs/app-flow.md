# App flow

Pantallas de la aplicación, cómo se conectan y los pasos que sigue el usuario en cada acción.

Las pantallas salieron del grilling de producto (27/10/2026). El registro original está en
[`grilling-results/convenciones-producto.md`](./grilling-results/convenciones-producto.md) (secciones 9 y 10).
Este documento es la versión vigente.

---

## 1. Navegación

- **Estructura común de dashboards:** en staff y socio, cada módulo queda enmarcado con margen respecto al panel principal. Título y descripción se agrupan en una card de cabecera; debajo, controles, contenido y estados se agrupan en otra card independiente. La carga y los errores conservan la misma estructura. En móvil los paneles mantienen el margen y las esquinas redondeadas.
- **Web (socios, implementada):** marca con enlace al Calendario y botón visible para plegar; perfil con foto o iniciales; secciones Entrenamiento (Calendario, Mis reservas, Biblioteca) y Mi cuenta (Historial, Mi tarifa).
- **Web (staff, implementada):** marca con enlace a Hoy y control de plegado; perfil con nombre, foto y rol; Actividad (Hoy, Semana, Excepciones, Biblioteca), Gestión (Socios, Impagos, Equipo) y Configuración del box (Sedes, Plantilla, Tipos de clase, Horario del box, Tarifas). Se aplican los permisos de cada enlace.
- **Controles comunes:** pie con tema y Cerrar sesión; el plegado se recuerda por navegador y los iconos conservan ayudas. En móvil, el botón de cabecera abre el panel y navegar lo cierra. En los detalles de clase del staff se mantiene seleccionada la vista de origen; al entrar directamente se selecciona Semana. Las pantallas del staff que cuelgan de otra (ficha de socio y pagos, perfil de equipo, ficha y alta/edición de entrenamiento, detalle de clase) muestran migas encima del título; la sección es enlace y la página actual no. Los listados, Hoy, Semana, Plantilla, Horario y la app del socio no llevan miga. **Selector de sede** en Hoy, Semana, Plantilla, Calendario y Horario: chips en la misma fila que Dirigidas/Open (si aplica), junto al título; con una sola sede no se muestra; con más de tres, un desplegable. El orden sigue poniendo la sede por defecto primero. Si la fila no cabe, se desplaza en horizontal y no se parte en dos. En listados (Socios, Biblioteca, Impagos, Cobros registrados) el header no lleva filtros: estado, tipo o box de pago van en la barra de la lista, junto a la búsqueda cuando existe. Socios, Equipo, Biblioteca, Impagos y Cobros registrados agrupan sus filtros y ordenación en «Filtrar y ordenar»; el buscador, cuando existe, permanece fuera. Cobros e impagos se cambian por el menú.
- Alta de socio y nueva cuenta de equipo siguen en diálogo sobre el listado: no hay ruta anidada ni miga «Nuevo socio» / «Nueva cuenta».
- **Apariencia:** las cuentas nuevas empiezan en Sistema; también se puede elegir Claro u Oscuro desde el menú o Mi perfil. La preferencia se guarda en el perfil y se recupera desde la primera carga al volver a entrar. Sistema sigue el sistema operativo del dispositivo; Claro y Oscuro lo anulan. La pantalla de acceso sin sesión sigue el sistema, así que no cambia al entrar en una cuenta que también usa Sistema. Las preferencias existentes se conservan.
- **Sede por defecto:** en Mi perfil (socio, coach y admin) se elige qué sede abre Calendario, Hoy, Semana, Plantilla y Horario cuando la URL no trae box. Esa sede sale **primera** en el selector; el resto sigue visible. Cambiar sede en el selector **no** modifica este ajuste; reservar o mirar otra sede un día puntual tampoco.
- **App móvil (pendiente):** Expo para todos los roles empieza tras R6; R0–R6 preceden su construcción. El flujo de socio descrito aquí sirve como referencia funcional; la navegación prevista es de seis pestañas — Calendario, Mis reservas, Historial, Biblioteca, Mi tarifa y Cuenta —, con el detalle abierto desde Calendario o Biblioteca.
- **Navegación:** "Estado de pago" vive dentro de "Mi tarifa" (semáforo discreto, sin importes).
- **Entrada web:** `/` lleva al calendario del socio o a Hoy del staff según el rol; sin sesión, lleva a `/login`. Si alguien con sesión abre `/login`, vuelve a su inicio correspondiente. Recargar una URL de producto conserva la ruta. La sesión se lee de la cookie al arrancar; salir o cambiar de cuenta vacía la caché de consultas.
- **Carga y error:** cada pantalla muestra su esqueleto mientras llega la API y, si falla, ofrece volver a cargar sin perder la ruta. Un guardado fallido deja el formulario con los valores escritos y el aviso bajo el campo o en un toast.
- **Acceso y páginas inexistentes:** las pantallas de socio y staff requieren sesión y rol autorizado. Un coach no usa las pantallas de admin ni las de socio; un socio no entra al panel. Los 404 conservan el contexto del área cuando sea posible y ofrecen una ruta de vuelta.

## 2. Pantallas del socio (web implementada; referencia para la app móvil pendiente)

1. **Calendario**: semana visible con navegación. El horizonte son cuatro semanas completas de lunes a domingo (la actual y las tres siguientes). Anterior y Siguiente las recorren, y entre ellos hay un selector para saltar a cualquiera. Arriba, el box; debajo, Dirigidas / Open. Sin box en la URL abre la sede por defecto de Mi perfil. Elegir otra en el selector solo afecta esa visita. El eje de reloj es el de ese box; parte de su apertura más temprana y su cierre más tardío, y se amplía si una clase excepcional queda fuera. Las pausas y los cierres se muestran como zonas cerradas. Línea principal en cada hora en punto y línea secundaria en los cuartos (:15, :30, :45). El bloque ocupa su duración (2 h mide el doble que 1 h); uno de menos de 1 h no baja de esa altura. La franja la marca el eje; el tipo lo marca el selector. «Apuntado» y «Cancelada» caben dentro sin estirar el bloque. Con foto, el bloque es la imagen del tipo y `4/12` centrado abajo, sin nombre. Sin foto, superficie neutra con el nombre del tipo y el aforo.
2. **Detalle de clase**: hora, foto y nombre del coach (si hay), plazas, roster con avatar y nombre abreviado ("Marta G."), botón reservar o cancelar (deshabilitado dentro de las 2 h). Sin foto se muestran iniciales. Con el catálogo, también la imagen y el nombre del tipo. Si la clase tiene entrenamiento, debajo va el nombre (abre la ficha) y las fases con sus bloques. Si no tiene, esa parte no aparece. Una clase cancelada sigue mostrando el plan. El bloque del calendario no lleva el texto.
3. **Mis reservas**: próximas reservas, de cualquier box, con el nombre del box junto a la hora y opción de cancelar. No se esconden al cambiar la preferencia. El historial tampoco.
4. **Historial**: reservas cuya clase ya empezó, agrupadas por mes (el más reciente arriba). Cada una muestra nombre, día, hora de inicio y fin, dirigida u open, coach si lo hay, y si se canceló. No dice si el socio asistió.
5. **Biblioteca**: entrenamientos de tipos dirigidos. Al entrar, el filtro está en Todos, encima de la lista; además lista cada tipo dirigido que tenga al menos uno. El filtro y la ordenación se eligen desde «Filtrar y ordenar». Por defecto la lista va por el último editado. Cada ficha muestra el nombre y el tipo, sin imagen, fecha ni autor. Al abrirla se leen las fases y los bloques en orden. Solo lectura.
6. **Mi tarifa**: nombre y precio, periodo de consumo, cupo total restante y disponibilidad efectiva de dirigidas y Open (limitada por el total compartido y el máximo de su tipo). Muestra además los saldos separados de bonos específicos y mixtos, aunque no haya tarifa activa, y el estado de pago del periodo de facturación cuando corresponda.
7. **Mi perfil**: datos personales en solo lectura; la persona puede subir, reemplazar o quitar su foto, elegir apariencia y **sede por defecto** (si hay más de una). La foto aparece también junto a su nombre en la barra lateral. El resto de los cambios los hace el staff; no hay cambio de contraseña. El acceso al perfil y el cierre de sesión están separados de los módulos principales en la barra lateral.

## 3. Pantallas del staff (web, también usable desde el móvil)

1. **Hoy**: selector de box y, debajo, Dirigidas y Open de ese box, cada una con su propio contenedor y cabecera (las dos en pantalla ancha y una en pantalla estrecha). Cada sección muestra las sesiones en orden horario, sin agrupar por tipo de clase. Cada sesión se muestra en una fila compacta con miniatura, nombre, hora, ocupación y estado de cancelación, sin coach. Tocar una sesión abre su detalle.
2. **Semana**: arriba el box, debajo **Dirigidas / Open**, y el selector de semana encima de la grilla. Se ve una sola grilla, la del box de la URL; si no viene box, la sede por defecto de Mi perfil. La preferida sale primera en el selector. Misma densidad de columnas y bloques que la plantilla; ocupación `9/12`. Tocá un bloque para ir al **detalle de la clase**: el box junto a la hora, roster con fotos y nombres, foto del coach asignado, excepciones sobre la instancia, **añadir socio** y **quitar socio** (con o sin devolver cupo).
3. **Plantilla semanal**: arriba el box, debajo **Dirigidas / Open**. Cada vista muestra la grilla de ese box, de lunes a domingo, con el mismo eje horario que Semana; la cajita muestra aforo (y el nombre del tipo si no hay foto), no el coach. El coach sigue en el formulario, en el detalle y en el nombre accesible al enfocar. En móvil se elige además el día. Al tocar un espacio libre se añade un hueco al borrador; al tocar uno existente se edita, duplica o quita. **Duplicar** abre el alta con tipo, hora, aforo y coach del mismo día y box, sin guardar sola; si la hora se solapa, no deja confirmar. **Aplicar plantilla** confirma y publica desde el lunes siguiente solo el box en pantalla; **Cancelar cambio** descarta el borrador de ese box. Cambiar de box conserva el borrador pendiente de cada uno en la sesión.
4. **Tipos de clase**: tabla de ancho completo con miniatura y nombre, grilla (dirigida u open) y acciones Editar/Borrar. El admin crea y edita desde diálogo; borrar mantiene la confirmación y las restricciones de uso. Un tipo no cambia de grilla. Sin foto, la miniatura es un recuadro neutro. La tabla permite scroll horizontal en pantallas estrechas y el vacío usa el patrón común de listados.
5. **Excepciones**: listado, sin filtrar por box, de anomalías desde hoy — clases extra (sin plantilla), instancias de plantilla modificadas o canceladas. La card junto al nombre lee **Extra**, **Modificada** o **Cancelada**; una cancelada conserva el anillo rojo. La segunda línea lleva box, día, hora, aforo y, si hay coach, su nombre. Sin foto, el hueco de la card es un recuadro neutro. Tocá una fila para ir al detalle (mismas acciones de roster que en Semana). Desde el detalle se puede quitar una clase extra futura: si no tiene reservas registradas se elimina; si tiene historial, se cancela, se devuelven los cupos de las reservas activas y se conserva la ficha. Una instancia modificada de una plantilla activa puede restaurarse desde sus valores actuales si sigue correspondiendo a ese día; el diálogo explica el impacto sobre reservas y cupos. Una clase cancelada se puede recuperar, pero sus reservas no vuelven solas. Botón para añadir clase extra en cualquier fecha futura (también fuera del horizonte de Semana); el formulario pide el box. No sustituye a Semana ni a Hoy.
6. **Socios**: una misma tabla con buscador y filtro de estado «Todos», «Activos» y «Dados de baja» (abre en Todos). Cambiar el filtro conserva cabecera y Alta de socio; vuelve a la primera página. En Todos, las cuentas inactivas se identifican como «Dado de baja». Tabla y perfil; alta y edición, asignar tarifa, ajustar el máximo total o el de cada tipo del periodo, gestionar bonos por alcance y origen, registrar pagos, resetear contraseña, dar de baja y reactivar. Los ajustes requieren motivo; no admiten límites ilimitados ni reducciones por debajo del consumo actual. La ficha muestra disponibilidad efectiva por tipo y los saldos de dirigidas, Open y mixtos por separado. Cambiar una tarifa requiere confirmar el impacto exacto y cancela las reservas futuras devolviendo su recurso. El alta trae el primer box como pago y preferencia, y el staff puede cambiar el de pago antes de guardar. La tabla muestra el box de pago y no se filtra. En la ficha el staff cambia el de pago; no cancela reservas ni reescribe pagos. La ficha organiza cards apiladas de ancho completo: identidad y estado, Información personal (nombre, apellidos, DNI, correo y teléfono), Tarifa y pagos y Cupo y bono. Cada sección reúne sus acciones en la cabecera y presenta los datos en columnas, apiladas en móvil. El cobro del periodo tiene una fila propia debajo de la tarifa, con estado, registro del pago y acceso a los pagos registrados. Resetear contraseña y dar de baja/reactivar se muestran como botones directos junto a la identidad, según permisos. El usuario de acceso se consulta en Información personal. El box de pago se cambia en diálogo.
7. **Equipo**: tabla de cuentas de coach y admin con avatar, teléfono y correo. El buscador filtra las cuentas cargadas por nombre, usuario, teléfono, correo o rol; «Añadir cuenta» queda junto al campo. Tocar la fila abre el perfil con avatar; el switch de Estado permite activar/desactivar (desactivar pide confirmación). El admin indica DNI al crear la cuenta y puede editar nombre, teléfono y correo desde el perfil; teléfono opcional y correo real obligatorio.
8. **Mi perfil (staff)**: coach y admin consultan su nombre, DNI, datos de contacto, usuario de acceso y rol; también pueden subir, reemplazar o quitar su foto y elegir apariencia y **sede por defecto** (si hay más de una). El resto de los cambios se solicitan a un admin.
9. **Tarifas**: catálogo con consumo y facturación independientes. Las tarifas semanales o mensuales configuran máximo total, acceso y máximo de dirigidas y Open, más la regla de desbordamiento de cada tipo. Los productos de bono configuran cantidad y alcance: dirigidas, Open o mixto. Cambiar reglas de consumo muestra cuántas reservas futuras de cupo se cancelarán; nombre y precio no las cancelan.
10. **Impagos / Cobros registrados**: dos entradas del menú. Impagos lista socios con periodo sin registrar; Cobros registrados, el historial de cobros dados de alta. En registrados se muestra **Registrado el** (`created_at`), socio, periodo o concepto, importe y totales. El historial por socio en su ficha sigue permitiendo editar o eliminar. El filtro por box de pago está en la barra de la lista, no en el título: Impagos y Cobros registrados ofrecen los boxes y «Todos» dentro de «Filtrar y ordenar». Impagos ordena por nombre o apellidos; Cobros, por fecha de registro o importe.
11. **Sedes**: solo admin. Tabla de ancho completo con nombre de la sede y acción Renombrar. «Añadir sede» queda en la barra superior; el alta y el cambio de nombre se realizan en diálogo. Sin filas se usa el estado vacío común. Dos nombres no pueden repetirse. Una sede nueva nace con plantilla vacía y abierta de 07:00 a 21:00; el horario y la plantilla se configuran en sus pantallas.
12. **Horario del box**: selector de box, sin grilla. El admin define uno o más tramos habituales para cada día de ese box y añade excepciones por fecha. «Copiar horario» en cada día abre un diálogo para elegir otros días de la semana: reemplaza sus tramos por los del día de origen, incluido el cierre si no tiene tramos, sin modificar las excepciones por fecha. La copia queda en el formulario hasta pulsar «Guardar horario». Un día sin tramos está cerrado. Guardar aplica el cambio inmediatamente a ese box; si deja su plantilla o sus clases programadas fuera de apertura, se muestran los conflictos y no se guarda hasta que se ajusten o cancelen desde Plantilla, Semana o Excepciones. Los cierres y las pausas se marcan con un tramado «Cerrado»; en Plantilla no se pueden tocar para añadir clases.
13. **Biblioteca**: listado filtrable por tipo dirigido. En el panel staff, el filtro de tipo y el orden se eligen dentro de «Filtrar y ordenar», junto al buscador, en la misma barra encima de la tabla; el buscador filtra por nombre o tipo dentro de la página actual, con «Nuevo entrenamiento» junto al campo; cada fila muestra nombre, tipo y un resumen con los nombres de las fases. Al abrir, el staff lee la ficha y puede editar o borrar. Cada entrada en Nuevo entrenamiento abre el formulario vacío; editar uno ya guardado sigue cargando ese entrenamiento. El nombre se puede dejar vacío (al guardar queda la fecha de Madrid, única). La edición permite añadir, quitar (hasta ninguna: vuelven los dos botones de cómo empezar) y reordenar fases y bloques con vista previa. Guardar exige al menos una fase. Si el nombre ya existe, el aviso sale bajo el campo. Cancelar y Guardar quedan fijos al pie; el último campo sube entero por encima de esa barra. Si hay clases vinculadas, guardar pide confirmar el impacto; borrar, o cambiar el tipo si eso suelta clases, también pide confirmación. El socio conserva el listado y la ficha en solo lectura. El entrenamiento se asigna desde la ficha de cada clase, no desde la Biblioteca.

## 4. Flujos principales

### Reservar (socio)

1. Calendario → toca una clase → Detalle de clase.
2. Ve hora, coach, plazas (`X/Y`), roster ("Marta G.") y botón "Reservar".
3. Toca "Reservar" → botón muestra spinner (pantalla no bloqueada).
4. Si se usará un bono, aparece una confirmación con su alcance, producto y saldo restante. Confirmar vuelve a calcular el recurso dentro de la transacción; si cambió, se muestra un aviso actualizado.
5. OK → toast "Reserva confirmada" + vuelve al Calendario (plazas actualizadas). La reserva aparece en "Mis reservas".
6. Error → toast con el motivo (`FULL` → "Clase completa", `QUOTA_EXHAUSTED` → "Sin cupo disponible", `OVERLAP` → "Ya tenés otra reserva a esa hora", `NO_MEMBERSHIP` → "Sin tarifa ni bono compatible"); se queda en el detalle.

No hay lista de espera ni actualización en tiempo real.

### Cancelar (socio)

1. Entrada desde "Mis reservas" o desde "Detalle de clase" (si está apuntado).
2. Botón "Cancelar" habilitado solo si faltan >2 h; si no, deshabilitado con "Cancelación cerrada".
3. Tocar "Cancelar" → diálogo "¿Cancelar esta reserva? El cupo vuelve." → confirmar → toast "Reserva cancelada" → vuelve a "Mis reservas" y desaparece de próximas reservas.
4. Si la clase fue cancelada por el box: la reserva figura "Cancelada por el box", sin botón.

### Cambiar tarifa (staff)

1. Socios → ficha del socio → "Cambiar tarifa" → seleccionar nueva tarifa.
2. El servidor calcula las reservas futuras que cancelará y muestra el número exacto antes de aplicar el cambio. Si el impacto cambia, vuelve a pedir confirmación.
3. Confirmar → cierra la membresía vigente, crea la nueva, cancela todas las reservas futuras con `quota_returned = true` y conserva los bonos no gastados.
4. Toast con el número de reservas canceladas y devueltas.
5. El socio ve en su cuenta la nueva tarifa, cupo y saldo; sus reservas futuras desaparecen de "Mis reservas".

El aviso al socio es previo y humano (PRD). Si N = 0, la advertencia se muestra igual.

### Leer un entrenamiento (socio)

1. Biblioteca → el filtro abre en Todos.
2. Puede quedar en Todos o elegir un tipo dirigido que tenga entrenamientos.
3. Toca una ficha → ve el nombre, el tipo, las fases y los bloques. No puede editar.

Desde el detalle de una clase, el nombre del entrenamiento abre la misma ficha.

### Asociar un entrenamiento (staff)

1. Excepciones → la clase, pasada o futura.
2. Elige un entrenamiento del mismo tipo, o ninguno.
3. La clase queda señalando esa ficha. Las reservas no cambian.
4. El socio lo ve en el detalle, debajo de la hora, el coach, las plazas, el roster y el botón.

### Apuntar o quitar socio (staff)

1. **Semana** (o **Hoy** si es hoy, o **Excepciones** si la fecha cae fuera del horizonte de Semana) → tocá la clase.
2. En el detalle, **Añadir socio** abre el selector de socios activos (mismas reglas de cupo y plazas que al reservar como socio). Si se consumirá un bono, staff confirma su alcance/origen y el saldo restante antes de apuntar.
3. En la tabla de apuntados, **Quitar y devolver** o **Sin devolver** (el staff decide si el cupo o el saldo vuelve; PRD §7).
4. Toast de confirmación y la grilla de Semana refleja la nueva ocupación al volver.

Las reservas del staff se gestionan desde el detalle de clase; no existe la ruta `/staff/reservas`.

Las confirmaciones de acciones con impacto usan diálogos propios del sistema visual. No se usan confirmaciones nativas del navegador (`window.confirm`, `alert` o `prompt`). Al cancelar una reserva, el socio confirma en un diálogo y vuelve a "Mis reservas".

## Paginación de listados

Socios, Impagos y Biblioteca (staff y socio) usan `?pagina=N`; los enlaces conservan el filtro de estado o tipo. Cambiar de filtro comienza en la primera página. El pie muestra rango y total, página actual y controles Anterior/Siguiente con los extremos deshabilitados. Una lista vacía mantiene su mensaje habitual.

## Feedback de interfaz

Las pantallas de datos muestran skeletons durante la carga inicial. Las navegaciones lentas entre filtros, semanas, páginas y fichas muestran feedback en el enlace o fila activados; los filtros activos siguen representando los datos visibles hasta completar la navegación. Guardar, reservar, cancelar y gestionar saldo muestran un estado pendiente hasta completar la petición y la actualización de pantalla, sin permitir envíos duplicados desde el mismo control.

Los vacíos ofrecen el siguiente paso que corresponda: calendario sin reservas, limpiar búsqueda o filtro, crear datos iniciales si el rol lo permite o pedir la configuración al admin. Socios, Impagos y Biblioteca staff buscan dentro de la página actual y lo indican cuando no hay coincidencias. Un día cerrado, un saldo cero y la ausencia de un coach son estados válidos. Los fallos de carga ofrecen recuperación y se distinguen de una lista vacía.

## URLs de navegación

Los selectores de sede usan `box=box-1` y los de Biblioteca `tipo=crossfit`, con slugs estables aunque cambie el nombre. Dirigidas/Open usa `grilla=open` (sin parámetro abre Dirigidas). Los filtros web aceptan únicamente slugs; los formatos retirados no se convierten ni redirigen. Socios abre en Todos; Activos usa `estado=activos` y Dados de baja `estado=baja`. Las fichas conservan UUID.

## Filtrar y ordenar listados

Socios, Equipo, Impagos, Cobros registrados y ambas Bibliotecas comparten «Filtrar y ordenar». El panel distingue filtros de ordenación y muestra el número de filtros activos. Abrirlo permite preparar cambios; Aplicar los guarda juntos en la URL y vuelve a la primera página. Cerrar sin aplicar descarta los cambios. Restablecer elimina los filtros y recupera el orden inicial. La búsqueda permanece fuera del panel y conserva su alcance actual.

Socios e Impagos ordenan por nombre o apellidos en ambas direcciones (apellidos A–Z por defecto). Equipo filtra por rol y estado y abre ordenado por rol y apellidos; también permite nombre o apellidos en ambas direcciones. Biblioteca permite últimos/primeros editados y nombre A–Z/Z–A. Cobros permite últimos/primeros registrados e importe de mayor a menor o viceversa. Cada página conserva el mismo criterio al navegar con Anterior/Siguiente.

## Estados vacíos de listados

Socios, Equipo, Impagos, Cobros, Biblioteca, Tipos, Tarifas, Excepciones, Hoy, Mis reservas, Historial y pagos de un socio comparten un bloque de resultados vacío sin icono, de ancho completo y altura moderada. Mi tarifa sin membresía usa el mismo aspecto. La barra superior permanece accesible y las tablas sin filas no conservan cabeceras ni envuelven el mensaje dentro de una celda. El motivo determina el texto: sin registros, sin resultados de filtros, sin coincidencias de búsqueda o sin actividad en el periodo.

Los filtros sin resultados se restablecen desde el propio bloque, conservando la ordenación. Borrar una búsqueda recupera el foco en el buscador y mantiene los filtros aplicados. La ausencia de pagos pendientes no requiere ninguna acción. El alta no se repite si ya está disponible en la barra. Los calendarios conservan sus avisos compactos porque la cuadrícula sigue siendo contenido útil aunque no haya clases.

## Sesión de la SPA

Antes de renderizar el área se recupera sesión y perfil por API: estado de carga, error con reintento y, sin sesión, login. Una ruta de otro rol redirige a su inicio. Recarga y enlaces directos conservan la URL; filtros, orden y página viven en la URL. Cerrar sesión o cambiar de cuenta limpia la caché y lleva al login. Los fallos de API no se muestran como listas vacías; los formularios conservan valores y previenen el doble envío.

Alta socio/staff pide correo real obligatorio como contacto, sin acción de verificación ni recuperación. El acceso distingue Socio (DNI) y Equipo (usuario), con contraseñas separadas aunque sea la misma persona. No se ofrece acceso por correo. Para cambiar de cuenta se cierra la sesión y se entra por el otro acceso; nunca se transforma una sesión de socio en staff. Reset por staff revoca las sesiones de la cuenta elegida, sin alterar la otra.

Expo pendiente: socio conserva Calendario, Reservas, Historial, Biblioteca, Tarifa y Cuenta como secciones, con detalle apilado. Coach abre Hoy y dispone de Semana, Excepciones, Socios, Cobros/Impagos y Biblioteca según permisos; admin añade Equipo y Configuración (sedes, tipos, tarifas, horario, plantilla). Agrupar Gestión/Configuración en navegación propia, sin seis tabs obligatorios para staff ni tablas web trasladadas literalmente. Perfil y logout accesibles en todos los roles. R7 valida estos recorridos y sesión/imágenes privadas en Android real.

## Consumo de clases

En Tipos de clase, alta y edición eligen Consume cupo o bono o Sin consumo. Añadir clase extra y editar una sesión ofrecen además Según el tipo de clase. El formulario explica que Sin consumo admite socios activos sin tarifa ni saldo. Cambiar una condición existente presenta un aviso con sesiones y reservas afectadas, devolución del consumo y necesidad de volver a reservar; siempre permite cancelar. El botón confirma el cambio e indica cuántas reservas cancelará. Cero reservas también exige confirmación. Si cambia el impacto mientras el aviso está abierto, se muestra el nuevo antes de aplicar nada. El detalle de staff y socio identifica las clases Sin consumo. El historial y los resúmenes se actualizan tras el cambio.
