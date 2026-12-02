# Pla d’implementació: tarifes flexibles i bons per tipus

Estat: aprovat i implementat.
Data: 2 de desembre de 2026.

Aquest document registra les decisions acordades i la implementació. Les fonts vigents són el [PRD](../prd.md), el [TRD](../trd.md), el [flux de l’aplicació](../app-flow.md) i la [fulla de ruta](../hoja-de-ruta.md); aquest pla conserva el detall i els criteris d’acceptació.

Verificació d’implementació: `pnpm contracts:generate` i `pnpm typecheck` passen. Les suites de proves no s’han executat.

## 1. Objectiu i abast

Cada tarifa podrà definir un cupo total compartit i màxims independents de dirigides i Open. Cada bo definirà si serveix per a dirigides, Open o tots dos.

Open continua sent una sessió reservable d’entrenament lliure, amb horari, aforament i cancel·lació propis. El staff configura les franges i les places. Les sessions Open poden coincidir amb dirigides, en la seva graella independent. No es calcula l’aforament automàticament segons aquesta coincidència.

Exemple principal: 4 reserves per setmana, màxim 2 dirigides i màxim 4 Open. Permet 2+2, 1+3 i 0+4; no permet una tercera dirigida amb cupo ni una cinquena reserva amb cupo. Un bo compatible pot pagar reserves addicionals.

La facturació conserva la seva configuració independent del període de consum.

## 2. Regles acordades

- Setmana natural de dilluns a diumenge o mes natural, segons la data local de la sessió a Europe/Madrid. Les reserves futures gasten el seu període futur.
- Cada reserva de tarifa comprova el límit total i el màxim del seu tipus. Un límit pot ser finit o il·limitat.
- Les reserves gratuïtes i les pagades amb bo no gasten cupo total ni cupo per tipus.
- Es distingeix no tenir cupo inclòs d’un tipus no permès per la tarifa. Un bo compatible proporciona el seu propi accés encara que la tarifa no permeti aquell tipus.
- Bons de dirigides, d’Open i mixtos. Un bo mixt comparteix saldo entre els dos tipus; no duplica el saldo.
- El soci veu i confirma abans de gastar bo.
- Les cancel·lacions mantenen les regles actuals: devolució al recurs original quan correspon; el staff pot cancel·lar sense devolució. Una sessió cancel·lada pel box retorna el consum.
- Els canvis de tarifa o límits mostren l’impacte i requereixen confirmació abans d’aplicar-se.
- Ajustos manuals de total, dirigides i Open per separat, amb soci, període, autor i motiu.
- Les tarifes només de bo permeten reservar segons els tipus admesos pels bons disponibles.
- Els bons continuen sense caducitat i conserven saldo en canviar de tarifa.
- Es mantenen aforament, absència de solapes personals, permisos, compte actiu i sessions futures. Les activitats sense consum continuen admetent socis actius sense tarifa ni saldo.

## 3. Regles acordades i implementades

Aquest apartat fixa les opcions acordades perquè les regles del catàleg, les reserves i la gestió del staff coincideixin.

### Accés, cupo i desbordament

Per cada tipus de sessió, la tarifa tindrà un estat explícit:

- **Inclòs:** té un màxim propi, finit o il·limitat, i està subjecte al total compartit.
- **Només amb bo:** no inclou reserves d’aquell tipus, però s’ofereix un bo compatible.
- **No permès per la tarifa:** la tarifa no dona accés; un bo compatible adquirit separadament sí que el dona. La pantalla explicarà aquest accés independent.

Per als tipus inclosos es podrà configurar què passa quan s’esgota algun límit: bloquejar el desbordament o oferir un bo compatible. Això evita representar tots aquests comportaments amb un zero ambigu. Un ajust de quantitat no modifica l’estat d’accés ni la política de desbordament.

El cupo inclòs es consumeix primer. No es permet gastar bo voluntàriament mentre queda cupo compatible.

### Diversos bons i soci sense tarifa

Un soci podrà conservar simultàniament saldos de dirigides, Open i mixtos, encara que només tingui una tarifa principal activa. Per tant, les recàrregues no es fusionaran en un saldo universal.

L’assignació automàtica consumeix primer un bo específic del tipus i després el mixt; dins de cada grup, el més antic primer, amb desempat estable per identificador. Es mostra quin bo s’utilitzarà. No hi ha selector manual de bo en aquesta primera versió.

Un soci actiu sense tarifa principal pot reservar una sessió de consum si disposa d’un bo compatible. La tarifa de tipus bo és un producte del catàleg per concedir aquest saldo.

### Canvis sobre tarifes que ja s’utilitzen

Els canvis s’apliquen immediatament; no es programen canvis futurs en aquesta versió.

- Canviar la tarifa d’un soci conserva la regla actual de cancel·lar les seves reserves futures amb devolució, amb confirmació del recompte real.
- Canviar les regles de consum d’una tarifa usada cancel·la, després de confirmar, les reserves futures que gasten cupo d’aquella tarifa per als socis afectats. Les reserves gratuïtes i les pagades amb bo es conserven.
- Les sessions passades no es reescriuen. El consum del període ja fet compta davant els límits nous, sense recàrrega ni prorrateig. Si supera el nou límit, no es permet més consum de tarifa fins que hi torni a haver disponibilitat.
- Editar només el nom o el preu no cancel·la reserves.
- Canviar la configuració d’un producte bo afecta les noves recàrregues; les ja concedides mantenen els tipus que permetien. No es transforma un bo comprat sense una operació explícita.
- Si l’impacte canvia entre la previsualització i el guardat, cal tornar-lo a confirmar.

## 4. Model de dades

### Tarifes

Ampliar la tarifa periòdica amb límit total nullable (`null` = il·limitat), límits per tipus i estats d’accés/polítiques de desbordament. Mantenir setmana/mes i facturació independents.

Validar nombres enters no negatius. Els camps que no corresponguin al model seleccionat no es guarden com si fossin actius. Un màxim per tipus superior al total és redundant: el formulari ho explicarà i mostrarà sempre el límit efectiu, sense sumar disponibilitats.

### Bons concedits i moviments

Substituir el saldo universal per bons concedits identificables. Cada concessió conserva soci, quantitat, abast (dirigides/Open/mixt), producte d’origen si existeix, pagament, autor i data. L’abast es copia en concedir el bo.

Cada reserva pagada amb bo apunta a la concessió utilitzada. El saldo es deriva de concessions, correccions i reserves que continuen comptant; no s’introdueix un comptador mutable paral·lel.

Les correccions negatives han d’indicar el saldo que es corregeix i no poden deixar-lo negatiu. Es conserva l’historial dels moviments. Una devolució torna sempre a la mateixa concessió, encara que després es canviï o desactivi el producte del catàleg.

### Reserves i ajustos

Conservar el pool original de cada reserva (cupo dirigida, cupo Open, bo o gratuïta). Afegir la referència de bo quan correspongui i la referència necessària per identificar la tarifa que ha finançat una reserva de cupo.

Ampliar els ajustos amb objectiu total/dirigides/Open i motiu obligatori. S’apliquen al període natural escollit, amb el període actual preseleccionat. Rebutjar ajustos que deixin el límit efectiu per sota del consum que ja compta o que intentin modificar un límit il·limitat.

## 5. Motor de reserva i concurrència

Centralitzar el càlcul en una única política de domini, compartida per soci i staff:

1. Comprovar compte, sessió, horari, aforament, duplicats i solapes.
2. Si la sessió és gratuïta, assignar pool gratuït.
3. Llegir la tarifa, ajustos i consum del període de la sessió.
4. Si hi ha accés inclòs i disponibilitat total i del tipus, assignar cupo.
5. Si la política permet bo, buscar saldo compatible; si no n’hi ha, retornar el motiu concret del bloqueig.
6. Si s’ha d’utilitzar bo, exigir confirmació explícita de l’origen i consum abans de crear la reserva.

El total utilitzat és el consum de cupo de dirigides més el d’Open. Les cancel·lacions sense devolució continuen comptant. La disponibilitat d’un tipus és el mínim entre el restant total i el restant del tipus, respectant els il·limitats.

La previsualització no reserva una plaça ni saldo. En confirmar es recalcula tot dins de la transacció. Si canvia el recurs que es gastarà o el context confirmat, es torna a mostrar l’avís; mai es gasta un altre saldo silenciosament.

Revisar l’ordre de bloquejos existent en reserves, canvis de tarifa, recàrregues, ajustos, cancel·lacions i canvis de consum de sessions. Bloquejar sempre en ordre estable i comprovar que dos intents simultanis no gasten l’última plaça, cupo total o crèdit dues vegades.

## 6. API, consultes i interfície

- Actualitzar esquemes de domini, DTO, rutes Fastify, OpenAPI i client generat en el mateix canvi funcional.
- El catàleg de tarifes mostrarà període, total, màxims i accés per tipus. Afegir un resum llegible abans de guardar.
- El catàleg de bons permetrà seleccionar dirigides, Open o mixt. Les recàrregues copiaran aquesta configuració.
- La gestió de bons mostrarà saldos separats i la procedència; eliminar el saldo universal ambigu de totes les consultes i pantalles.
- La fitxa del soci i Mi tarifa mostraran total disponible i límits efectius per tipus. Exemple: «Queden 3 reserves; fins a 1 dirigida». No presentar-les com a saldos sumables.
- Actualitzar alta, canvi de tarifa, ajustos manuals, llistes de socis, historial, reserves del soci i reserves fetes pel staff.
- Afegir la confirmació de consum de bo als dos fluxos de reserva. Els avisos d’impacte continuen visibles; les explicacions secundàries poden anar al `HelpPopover`.
- Revisar invalidació de calendari, sessió, reserves, fitxa, resum i bons després de cada mutació.
- Conservar el sistema visual actual, etiquetes accessibles, controls tàctils i disseny adaptable.

## 7. Migració de desenvolupament

El projecte encara no té usuaris en producció. Aplicar una única implementació vigent, sense formats antics, aliases ni dos motors de consum.

La migració Drizzle identifica les dades antigues que no es poden representar sense inventar l’origen dels bons i exigeix reiniciar la base local de desenvolupament abans d’aplicar-les. El seed crea dades fictícies amb la tarifa flexible vigent; es poden crear productes de bono específics o mixtos des del catàleg.

El reset es limitarà a la composició local de desenvolupament i es documentarà. No afecta altres entorns. L’esquema nou ha de poder crear-se des de zero amb totes les migracions i el seed.

Eliminar consultes, DTO, funcions de saldo universal i textos substituïts. Revisar també els índexs de consultes de consum i bons.

## 8. Ordre d’execució

1. **Fonts vigents i regles:** traslladar les decisions acordades al PRD, TRD, flux i fulla de ruta.
2. **Domini i dades:** límit total, accés/desbordament, abast de bons, concessions, imputació de reserves i ajustos. Migració i seed.
3. **Aplicació i API:** càlcul únic, reserva amb confirmació de bo, cancel·lacions, impacte de tarifes i transaccions. Regenerar contractes.
4. **Gestió del staff:** tarifes, bons, recàrregues, ajustos i canvis amb impacte.
5. **Experiència del soci:** resum de disponibilitat, confirmacions de reserva i retorns clars.
6. **Acceptació completa:** proves de domini, integració i concurrència; comprovacions de contractes, tipus, lint i build; revisió visual i recorregut per rol. En aquesta implementació s’han regenerat contractes i s’ha passat el typecheck; no s’han executat les suites.

Cada fase ha de deixar coherents els seus consumidors. No publicar una part amb una UI que mostri disponibilitat diferent de la que aplica l’API.

## 9. Criteris d’acceptació

- La tarifa 4 totals / 2 dirigides / 4 Open permet totes les combinacions acordades i bloqueja el que excedeix els límits.
- Es comproven també tarifes amb cupos separats (total il·limitat), només un tipus, límits il·limitats i períodes mensuals.
- Un bo de dirigides mai paga Open; un bo d’Open mai paga dirigides; un mixt comparteix el seu saldo.
- Es gasta primer cupo compatible i després bo només quan la política ho permet i s’ha confirmat.
- Un bo compatible dona accés independent de la tarifa; un bo incompatible no es consumeix com a alternativa.
- Gratuïtes, bons i cancel·lacions amb devolució no resten cupo inclòs. Una cancel·lació sense devolució continua comptant en el seu origen.
- Devolucions exactes amb diversos bons, correccions negatives i canvis posteriors de catàleg.
- Límits de setmana/mes, canvi d’any i zona horària; les reserves anticipades gasten el període correcte.
- Ajustar total no amplia el màxim de dirigides; ajustar dirigides no amplia el total ni habilita un accés prohibit.
- Els canvis de tarifa o regles mostren el recompte real; una confirmació desactualitzada no s’aplica.
- Dos intents simultanis no sobrepassen cap saldo, límit ni aforament; no apareixen bloquejos mutus.
- Cap camí del staff pot saltar-se les regles de consum sense una operació explícita autoritzada.
- Totes les pantalles mostren la mateixa disponibilitat; mòbil, temes clar/fosc i dades llargues o absents són llegibles.

## 10. Fora d’aquest canvi

Pagaments en línia, caducitat de bons, llista d’espera, aforament Open automàtic, límits diaris, períodes mòbils, horaris d’accés per tarifa i desenvolupament de l’app Expo. No s’afegeixen sense una petició posterior.
