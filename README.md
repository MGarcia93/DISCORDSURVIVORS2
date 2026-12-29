# Discord Survivors 2 — La Campaña Perdida

Juego de rol táctico por turnos para navegador, en TypeScript + Vite + Canvas 2D: la campaña de Phandelver adaptada al grupo, con prólogo cinemático, 4 capítulos de historia con elecciones y ramas, 53 combates sobre tablero isométrico, descansos, consumibles y oro ganado en la historia. Incluye 7 héroes jugables, 41 enemigos, 82 habilidades y hojas de sprite propias para héroes, enemigos y efectos de habilidad.

**Jugar: `npm run dev`** y abrir la URL que muestra Vite (por ejemplo `http://127.0.0.1:5173/`). El motor de combate y la consola siguen disponibles (`npm run play -- --seed 2`); las APIs del dominio y sus pruebas están más abajo.

## Menú de inicio

La entrada `/` muestra **New game** y **Continue** con tres tarjetas de guardado. Ambas opciones usan el espacio seleccionado: una partida nueva pide confirmación si ese espacio está ocupado; continuar solo se habilita con un guardado válido y muestra capítulo, etapa y grupo guardados. **Back** vuelve al inicio sin modificar datos. Se guarda en `localStorage` (`ds2.campaign.slot.1..3`) entre actividades, nunca durante ellas.

**New game** reproduce las cinemáticas del prólogo y entra al mapa de campaña; en la primera entrada al mapa se abre el panel de grupo. **Settings** (también disponible desde la pausa) ajusta el volumen por bus (master, música, ambiente, efectos) y el zoom del tablero, se aplica en vivo y se conserva. El banco de pruebas de desarrollo queda aparte, en `/shell.html?fixtures=dev`.

Verificación: `npm run test:browser -- tests/browser/productMenu.e2e.ts`.

## Cómo se juega

El recorrido es mapa de capítulos → etapa → ruta de pasos → actividad. El texto y la estructura de la historia viven en `context/histories/` y `src/story/chapters/` (prólogo + 4 capítulos; 104 entradas entre pasos, índices de etapa y escena global en `src/story/storyIndex.ts`); los combates, mapas y encuentros autorados están en `data/maps/` y `data/encounters/`.

- **Combate táctico:** tablero isométrico con alturas y cobertura, movimiento, acción, objetos, inspección y espera; turnos por velocidad, tiradas de d20 (1 natural falla, 20 natural critica), estados con duración, rescate y muerte permanente de fichas.
- **Narrativa:** escenas de diálogo con elecciones y ramas condicionales, barks de combate, la escena de primera muerte y el final de campaña.
- **Recursos:** consumibles compartidos y oro que solo se gana con recompensas autoradas de la historia (sin tienda comprable). El descanso de cierre de etapa recupera vida completa y repone usos, sin revivir muertos.
- **Panel de grupo:** estado, habilidades, apariencia, formación e inventario compartido.

## Estado del proyecto y pendientes

El estado de diseño y los pendientes reales están en `context/documentos/07_DECISIONES_ABIERTAS.md`. No bloquea jugar la campaña: quedan el pase de balance con playtest humano (T16), el arte de animaciones de héroe que se está terminando y detalles finos de fichas (solo si una ficha real contradice lo definido). Estrés y economía de gasto (tienda, soborno, reputación) están fuera de alcance. El historial de entregas y verificaciones por área vive en `odd/tasks/`.

## Herramientas de desarrollo

`/dev/` reúne todo el contenido real del juego para inspeccionarlo sin jugar la campaña: todos los mapas autorados en el sandbox de mundo, las cinemáticas del prólogo, cualquier escena de diálogo de la historia, las barks de combate, todos los héroes y enemigos con su kit y sus hojas, las 82 habilidades con su sonido y el catálogo de audio. Los enlaces finales abren las vistas existentes de retratos, sprites y audio. Nada de lo que muestra dev inventa contenido: lee los mismos módulos y datos que el juego. `/dev/audio.html` filtra por rol y `/audio-preview.html` sigue siendo la página mínima de audio.

## Pantalla de combate

La pantalla usa Canvas 2D y el mismo motor que prueba la consola. En el combate de campaña cada unidad muestra su hoja de sprites (frente y espalda según hacia dónde mire) y las habilidades a distancia o de casteo reproducen su clip `ranged`/`cast`; las habilidades con hoja de efecto propia (`windup`/`travel`/`impact`) la dibujan sobre el tablero. Los retratos de héroe y la tira de orden de turno arriba son los autorados del grupo.

El tablero permite mover, elegir acción e ítem, inspeccionar y esperar; cada habilidad declara a quién puede apuntar (`enemy`, `ally`, `self` o `any`) y el motor rechaza objetivos inválidos antes de gastar la acción, los usos o la tirada. El HUD muestra vida, ataque, defensa, velocidad, condiciones activas y usos restantes; también hay registro de combate, barks, resultados de tirada y zoom configurable. La UI está en inglés y en el combate se juega en horizontal en pantallas móviles.

Las habilidades con `uses` son **spells** con esa cantidad de cargas por combate; las que lo omiten son **cantrips** ilimitados. Las cargas se muestran como puntos bajo el icono y se agotan hasta el próximo descanso que las reponga. La previsión de diez turnos no anticipa acciones futuras ni expiraciones de estados. Si los datos requieren más de 1.000 transiciones automáticas sin volver al jugador, la pantalla informa un bloqueo en lugar de colgarse.

### Compilar y verificar la pantalla

```sh
npm run typecheck:web
npm run build:web
npm run preview:web
```

La salida web va a `dist-web/`; no sustituye `dist/` ni el comando de consola. `npm test`, `npm run typecheck` y `npm run build` conservan sus funciones anteriores.

Pruebas de navegador, en un contexto nuevo y sin usar el perfil personal:

```sh
# Solo si no hay navegador compatible instalado para Playwright:
npx playwright install chromium
npm run test:browser
```

Las pruebas inician su propio servidor en `127.0.0.1:4173` y fallan si ese puerto ya está ocupado. Se puede elegir un Chromium existente con `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/ruta/al/chrome`. Capturas y resultados se guardan fuera del repositorio, en el directorio temporal del sistema; `PLAYWRIGHT_OUTPUT_DIR` permite seleccionar otra carpeta temporal. No reutilizar un perfil de navegador personal para estas pruebas.

Arquitectura: `src/presentation/battleSession.ts` compone APIs públicas de turnos, acciones y resultado; `web/` solo representa el estado y recoge selección. Phaser no entra en el dominio. Los imports del motor no dependen del navegador, del disco ni de Vite.

## Estados y turnos del prototipo

La API `createConditionCombat(encounter, random)` agrega una capa de turnos y condiciones sin cambiar las APIs anteriores ni el formato JSON de contenido. Sus resultados usan `ok`, `value` o `error`. Los estados devueltos son copias independientes; se debe continuar siempre desde el último estado exitoso.

| Operación | Comportamiento |
|---|---|
| `inflictCondition(state, actorId, condition)` | Aplica una condición a un combatiente vivo. Reaplicarla suma duración, no intensidad. |
| `beginCombatTurn(state)` | Selecciona al siguiente actor con el planificador existente y aplica el veneno una vez. Rechaza iniciar otro turno mientras haya uno abierto. |
| `combatAttack(state, targetId, { attackBonus, defense, baseDamage })` | Usa el actor del turno, modifica los valores base por condiciones y resuelve el ataque. Solo permite un ataque exitosamente procesado por turno; un fallo del dado también consume esa acción. |
| `endCombatTurn(state)` | Cierra el turno y reduce solo las duraciones de su actor, incluso si estuvo bloqueado. Permite pasar sin atacar. |

Condiciones configuradas mediante datos de la API:

- `{ type: 'poisoned', turns: 3, damage: 2 }`: pierde 2 HP al inicio de cada turno propio, incluso aturdido. No reduce defensa. El daño puede configurarse; mezclar venenos de distinta potencia se rechaza explícitamente hasta definir esa regla.
- `{ type: 'stunned', turns: 1 }`: no puede atacar. El turno bloqueado cuenta para su duración.
- `{ type: 'prone', turns: 2 }`: puede actuar con −2 ataque, −2 defensa y velocidad a la mitad. La velocidad se deriva de la base, sin multiplicar penalizaciones al reaplicar. Conserva preparación acumulada y recupera su velocidad base al expirar.

Si quedan 2 turnos y se aplican otros 3, quedan 5. Una condición nueva aplicada durante el turno propio no pierde duración al cerrarlo ni aplica veneno retroactivamente. Una condición que ya existía sigue contando el turno actual aunque se extienda. Expirar una condición no elimina las restricciones de otras.

Daño letal conserva las reglas existentes (aliado caído, enemigo muerto), impide actuar y excluye al afectado de futuros turnos y previsiones. `previewTurns(state.timeline)` sigue mostrando diez turnos con las velocidades actuales; no anticipa futuras expiraciones ni daño de veneno. Rescate, resultado, cargas y habilidades desde JSON tienen sus propias APIs, descritas abajo. Esta capa recibe estados tipados; para cargar JSON guardado se debe usar `importCombatSnapshot`. La consola utiliza estas mismas APIs.

Prueba focalizada: `npm test -- tests/conditions.test.ts`.

## Usos de habilidades

Las habilidades son repetibles por defecto. `createAbilityUses(encounter, [{ abilityId: 'special', maxUses: 2 }])` limita solo las indicadas y crea contadores independientes por combatiente, aunque compartan definición. El ejemplo es provisional, no un kit de personaje. En el registro, `null` significa ilimitado; cero significa agotado.

`useAttackAbility(combat, uses, abilityId, targetId, attackInput)` comprueba que el actor tenga la habilidad y cargas disponibles, luego reutiliza `combatAttack`. Devuelve `{ combat, uses, attack }`; conservar ambos estados devueltos. Una tirada fallida consume acción y uso; un rechazo (objetivo inválido, aturdimiento, parámetros incorrectos o falta de cargas) no modifica HP, RNG, turno ni contadores. Las habilidades repetibles también consumen la acción del turno.

**Crear el registro una sola vez para el grupo y conservarlo entre peleas.** No reinicializarlo al crear cada encuentro. Las claves son IDs de instancias estables, no IDs de definiciones. La integración de campaña construye ese registro una vez por partida y lo conserva entre peleas (`src/integration/campaignBattle.ts`). `restoreAbilityUses(uses, encounter)` es el punto explícito de recuperación que usa el descanso de la historia: repone solo a aliados vivos presentes; no cura, revive ni repone a caídos, muertos o enemigos. No hay recuperación automática al comenzar/terminar turnos o peleas.

Esta capa integra límites con ataques. Todavía recibe estadísticas de ataque explícitas; no interpreta los efectos de habilidades del JSON ni agrega maná, enfriamientos, política de descanso o guardado. Las funciones anteriores siguen siendo primitivas sin control de cargas: un adaptador que use límites debe ejecutar sus ataques con `useAttackAbility`, no saltarse esta capa llamando directamente a `combatAttack`.

Prueba focalizada: `npm test -- tests/abilityUses.test.ts`.

## Resultado del combate

`combatOutcome(encounter)` devuelve `ongoing`, `victory` o `defeat` sin modificar el encuentro.

- **Victoria:** no queda ningún enemigo `alive`.
- **Derrota:** no queda ningún aliado capaz de actuar (`alive`).
- Si ambos lados quedan sin combatientes vivos, devuelve `ambiguous-outcome`: esa simultaneidad todavía no tiene regla y no se adivina.

`finalizeCombat(encounter)` cierra un combate ya decidido: los aliados que sigan `downed` pasan a `dead` de forma permanente. No cura, no revive y no cambia HP, enemigos ni habilidades. Rechaza con `combat-ongoing` un combate sin terminar, de modo que nada se cierra ni se modifica por error.

Este cierre permite continuar una campaña con las fichas correctas, pero **no implementa rescate, reincorporación al orden ni política de campaña**. El motor informa el resultado; qué ocurre después no es su decisión.

Prueba focalizada: `npm test -- tests/outcome.test.ts`.

## Rescate

`rescueAlly(state, targetId)` levanta a un aliado `downed` durante el combate.

- Consume el turno del rescatista, como atacar.
- El aliado vuelve con **25 % de su vida máxima**, redondeado hacia abajo, con un mínimo de 1 HP.
- Vuelve a la línea temporal con preparación **0**, así que espera su ciclo completo antes de actuar.
- Cada personaje puede rescatar **una vez por combate**; el registro vive en el estado del combate y no se guarda en el encuentro.
- No rescata muertos, aliados vivos, enemigos ni IDs inexistentes. Un aturdido no puede rescatar.
- Los rechazos no gastan el rescate ni alteran HP, turnos o preparación.

El rescate no cura por sí mismo, no revive fichas muertas y no decide qué pasa después del combate. El cierre de combate (`finalizeCombat`) sigue matando a quien quedó caído.

Prueba focalizada: `npm test -- tests/rescue.test.ts`.

## Ataques definidos en JSON

`useContentAttack(content, combat, uses, { abilityId, targetId, attackBonus, defense })` ejecuta una habilidad con **un único efecto `damage`** del contenido validado por `loadContent`. El daño base sale de `effects[0].amount`; no se acepta que el comando lo reemplace. El bono y la defensa siguen siendo entradas explícitas, porque el esquema actual no define esas estadísticas.

Devuelve `{ combat, uses, attack }` y reutiliza la misma ejecución de tiradas, condiciones, HP, turnos y cargas. Permite cualquier posición del objetivo. Un cambio de nombre/ID o daño en el JSON no requiere lógica específica del personaje. Los errores no alteran el contenido, combate ni contadores.

Las habilidades de curación o con varios efectos devuelven `unsupported-effects` sin ejecutar una parte ni gastar usos: este adaptador todavía no es el ejecutor general de habilidades. Los estados asociados al impacto se configuran mediante `onHit`, explicado más adelante. No agrega estadísticas de ataque/defensa al esquema.

Prueba focalizada: `npm test -- tests/contentAttack.test.ts`.

Cada habilidad puede declarar además `description` opcional: un texto no vacío que la pantalla táctica muestra al enfocar la acción. Es solo presentación; no cambia el combate, el alcance, las cargas ni el guardado. Omitirlo mantiene exactamente el contorno anterior.

## Curación definida en JSON

`useContentHeal(content, combat, uses, { abilityId, targetId })` ejecuta una habilidad con un único efecto `heal`. Recupera su `amount` fijo del JSON, sin tirada ni consumo del RNG. Devuelve `{ combat, uses, healed }`, donde `healed` es la recuperación real después de limitarla al HP máximo.

Solo pueden curar y recibir curación los combatientes `alive`: no levanta caídos ni muertos. No cambia condiciones, preparación ni velocidad. La posición no restringe el alcance. Usarla consume una acción y una carga si la habilidad tiene límite; sobre un objetivo a vida completa cura 0, pero sigue consumiendo la acción y el uso. Los rechazos no gastan nada.

Aturdimiento, turno ya usado, habilidad no equipada, cargas agotadas, ID inexistente o campos desconocidos se rechazan. Las habilidades con daño o varios efectos devuelven `unsupported-effects`, sin ejecución parcial. Ataques y curaciones comparten la misma función de validación y gasto de cargas, sin alterar la API de ataques existente. El rescate continúa siendo una acción distinta.

Prueba focalizada: `npm test -- tests/healing.test.ts`.

## Ataques de varios golpes

`useContentMultiAttack(content, combat, uses, { abilityId, targetId, attackBonus, defense })` ejecuta una lista de efectos `damage` del JSON, en orden. Cada efecto es un golpe con su propia tirada de d20 y crítico independiente. Por ejemplo:

```json
{
  "id": "test-double-strike",
  "name": "Test Double Strike",
  "effects": [
    { "type": "damage", "amount": 2 },
    { "type": "damage", "amount": 3 }
  ]
}
```

Es contenido de prueba, no una habilidad canónica. La definición debe estar incluida en contenido válido y equipada por el actor, como cualquier otra habilidad.

- **Una sola acción y una sola carga** para toda la secuencia, aunque fallen todos los golpes. Sin límites configurados sigue siendo repetible.
- Un fallo no interrumpe los golpes siguientes. Si el objetivo queda caído o muerto, la secuencia termina: no cambia de objetivo ni consume más tiradas.
- No avanza el reloj ni cuenta un turno por golpe. Las condiciones solo pierden duración al cerrar el turno y el veneno solo se aplica al iniciarlo.
- Devuelve `{ combat, uses, attacks }` con las resoluciones de los golpes realmente ejecutados. Continuar desde los estados devueltos, no desde los anteriores.
- Valida todos los efectos antes de actuar; curación mezclada con daño, cantidades inválidas y campos desconocidos se rechazan sin publicar estados parciales ni gastar cargas.

También admite una definición de un solo golpe. `useContentAttack` y `useContentHeal` mantienen su contrato anterior; no se convierten silenciosamente en ejecutores de efectos múltiples. Mezclas de daño/curación siguen pendientes; los estados de impacto se configuran mediante `onHit`.

Prueba focalizada: `npm test -- tests/multiAttack.test.ts`.

## Estados asociados a un impacto

Las habilidades de daño pueden declarar `onHit` opcional en JSON:

```json
{
  "id": "test-poison-strike",
  "name": "Test Poison Strike",
  "effects": [{ "type": "damage", "amount": 3 }],
  "onHit": [{ "type": "poisoned", "turns": 2, "damage": 2 }]
}
```

Es un ejemplo provisional. `useContentAttack` y `useContentMultiAttack` aplican los estados **solo si el golpe acierta y el objetivo sigue vivo**. Un fallo natural o por defensa no aplica ninguno; el golpe letal tampoco intenta aplicar estados a una ficha caída o muerta. Los críticos duplican el daño del golpe, no la duración ni el daño del veneno.

`onHit` admite los estados ya implementados: `poisoned` con `turns` y `damage`, o `stunned`/`prone` con `turns`. En varios golpes se evalúa cada impacto: dos aciertos extienden duración dos veces; un acierto y un fallo solo una. El siguiente golpe observa los estados del anterior, incluida la defensa reducida por derribo. No genera tiradas extra para aplicar condiciones.

El cargador valida y congela estos datos, rechaza campos desconocidos y no permite `onHit` en habilidades que contengan curación. La ausencia de `onHit` conserva exactamente el comportamiento anterior. Si una aplicación falla —por ejemplo, dos venenos de potencia distinta, cuya combinación aún no está definida— se rechaza toda la acción sin publicar daño, estados, RNG ni cargas parciales.

Las APIs primitivas `inflictCondition` y `combatAttack` siguen disponibles para composición interna: los efectos automáticos del JSON se ejecutan mediante los adaptadores de contenido. No se agrega una comprobación de acierto a la curación o al rescate, que no son ataques.

Prueba focalizada: `npm test -- tests/onHit.test.ts`.

## Guardado y restauración del combate

`exportCombatSnapshot(content, combat, uses)` devuelve un resultado con un texto JSON de versión 1. `importCombatSnapshot(text)` valida ese texto y devuelve `{ schemaVersion, content, combat, uses }`. Se conserva el contenido completo usado en la pelea, para no depender de que los archivos de habilidades hayan cambiado entre sesiones.

Se guardan HP, caídos y muertos, condiciones y su duración/frescura, reloj y preparación, turno abierto y acción gastada, RNG, cargas y rescates usados. Cargar **no empieza un combate nuevo**, no tira dados, no aplica veneno, no cierra el turno ni recupera recursos. Se puede guardar antes o después de la acción de un turno, o después de terminar la pelea.

El cargador rechaza JSON corrupto, versiones no soportadas, campos desconocidos, IDs duplicados, referencias rotas y contradicciones entre HP/estado, condiciones/velocidad, actores vivos/línea temporal o límites/cargas. Un rechazo no modifica la partida activa. El contenido restaurado queda congelado y las instancias son independientes de las originales y de otras cargas. Los registros de usos de integrantes ausentes se conservan; cada habilidad equipada en el encuentro debe tener su registro.

Esta es la **capa de dominio**: produce y consume JSON, sin escribir ni sobrescribir archivos. El adaptador de persistencia lo guarda entre ejecuciones. El guardado de campaña (posición en la historia, grupo, recursos, oro, inventario y progresión) es un formato aparte en `src/persistence/campaignSnapshot.ts` y `web/persistence/campaignStorage.ts`. No hay migración de partidas antiguas: es el primer formato.

Prueba focalizada: `npm test -- tests/snapshot.test.ts`. Comprueba continuación determinista con guardados repetidos, cargas gastadas, estados, rescates, muertes y datos corruptos.

## Selección de habilidades enemigas

La selección por prioridades está adaptada de **RPG Maker MV**, con licencia MIT y procedencia en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). No importa sus fórmulas de combate, gráficos ni dependencias.

Una definición de actor puede incluir `ai` opcional, por ejemplo:

```json
"ai": [
  { "abilityId": "test-strike", "rating": 5, "condition": { "type": "always" }, "target": { "type": "random-opponent" } },
  { "abilityId": "test-heal", "rating": 9, "condition": { "type": "hp", "min": 0, "max": 0.3 }, "target": { "type": "self" } }
]
```

Ambas habilidades deben estar equipadas por ese actor. Los ejemplos no son kits definitivos. También se admite `{ "type": "state", "state": "poisoned" }` para elegir según un estado propio (`poisoned`, `prone` o `stunned`). Los intervalos de HP son fracciones inclusivas entre 0 y 1. No se implementan todavía condiciones periódicas de turno, MP, nivel de grupo ni interruptores: declararlas se rechaza.

`chooseEnemyAbility(content, combat, uses)` requiere un turno enemigo vivo, no gastado ni aturdido. Filtra condiciones y habilidades equipadas con cargas disponibles, usando la validación de recursos existente. Considera los efectos que el ejecutor ya soporta: solo daño o una curación simple. Después aplica el selector original:

1. Encuentra el mayor `rating` entre acciones disponibles (valores de 1 a 9).
2. Descarta las que estén tres o más puntos por debajo.
3. Elige al azar con peso `rating - (máximo - 3)`: prioridades 6, 5 y 4 pesan 3, 2 y 1.

Devuelve `{ abilityId, random }`; `abilityId: null` significa que ninguna regla permite actuar y no consume RNG. Sin perfil devuelve `missing-ai-profile`, sin inventar un ataque por defecto. La selección usa el RNG explícito con muestreo sin sesgo, separado de la tirada de ataque; el contenido guardado conserva el perfil. No modifica HP, condiciones, turnos ni cargas.

## Objetivos enemigos

`chooseEnemyAction(content, combat, uses)` elige habilidad **y** objetivo con el mismo selector, y devuelve `{ abilityId, targetId, random }`. Cada regla declara su `target`:

| `target.type` | Objetivo |
| --- | --- |
| `self` | El propio actor. No consume azar. |
| `random-opponent` | Combatiente vivo del bando contrario, elegido al azar con el RNG con semilla. |
| `wounded-companion` | Compañero vivo con menor fracción `hp / maxHp`, sin incluirse a sí mismo; los empates siguen el orden del encuentro. No consume azar. |

Las reglas cuya política de objetivo no tiene candidatos se descartan **antes** de calcular la prioridad máxima, igual que una habilidad agotada. Si hay un solo oponente posible tampoco se consume azar por el objetivo. Un perfil sin `target` sigue siendo válido para `chooseEnemyAbility`, pero `chooseEnemyAction` lo rechaza con `missing-target-policy` en vez de suponer un objetivo. No se implementa la propuesta descartada de atacar siempre al personaje con menos HP ni la curación automática a aliados.

**Ninguna de las dos APIs ejecuta la acción.** `executeEnemyAction` consume su elección y pasa los IDs y el RNG a los ejecutores compartidos; la consola usa ese adaptador.

Pruebas focalizadas: `npm test -- tests/enemyAi.test.ts tests/enemyTargets.test.ts`.

## Estadísticas de combate

Un actor puede declarar dos datos opcionales:

| Campo | Rango | Uso |
| --- | --- | --- |
| `attackBonus` | entero −999..999 | Bono propio al atacar: `d20 + attackBonus` contra la defensa del objetivo. |
| `defense` | entero 0..999 | Defensa propia cuando otro lo ataca. |

```json
{ "id": "test-enemy", "name": "Test Enemy", "maxHp": 12, "speed": 8,
  "attackBonus": 2, "defense": 11, "abilityIds": ["test-strike"] }
```

Son opcionales para no invalidar contenido anterior, pero **no hay valores por defecto**: si una habilidad de daño las necesita y faltan, la ejecución falla con `missing-combat-stats` y el campo exacto. Las penalizaciones por estado (por ejemplo `prone`) siguen aplicándose una sola vez en el límite de acción; los datos guardan el valor base. Los números del prototipo son de prueba, no kits canónicos.

## Ejecución automática enemiga

`executeEnemyAction(content, combat, uses)` elige con `chooseEnemyAction` y ejecuta con las APIs existentes:

| Habilidad elegida | Ejecutor | Resultado |
| --- | --- | --- |
| Un efecto de daño | `useContentAttack` | `kind: 'attack'` |
| Varios efectos de daño | `useContentMultiAttack` | `kind: 'multi-attack'` |
| Una curación | `useContentHeal` | `kind: 'heal'` |
| Ninguna regla disponible | — | `kind: 'idle'`, sin tocar el estado |

Lee `attackBonus` del atacante y `defense` **del objetivo**, gastando una acción y las cargas que correspondan. No cierra el turno ni decide el siguiente actor: eso es política de la consola. Si la elección no aplica, devuelve el mismo `combat` y `uses` sin cambios.

Pruebas focalizadas: `npm test -- tests/enemyAi.test.ts tests/enemyTargets.test.ts tests/enemyExecution.test.ts`.

## Jugar por consola

```sh
npm run play -- --seed 2
```

Inicia una pelea de prueba 4 contra 2, sin contenido canónico. La consola muestra HP, estados, habilidades/cargas y los próximos diez turnos bajo las velocidades actuales. La previsión no adivina acciones futuras ni la expiración de condiciones.

| Orden | Acción |
| --- | --- |
| `use test-strike enemy-1` | Usar una habilidad equipada sobre un ID explícito. |
| `use test-heal ally-1` | Curar con las mismas reglas del motor. |
| `rescue ally-2` | Intentar levantar a un aliado caído. |
| `pass` | Dejar pasar el turno. |
| `status`, `preview`, `help` | Consultar sin gastar turno ni azar. |
| `quit` o fin de entrada | Pausar; guarda al salir únicamente si se indicó `--save`. |

Los errores de órdenes conservan el turno. Los enemigos actúan automáticamente; un error en su configuración detiene la sesión en vez de inventar una acción. Los turnos bloqueados cuentan y el veneno se procesa al inicio, usando las APIs existentes. Al terminar se informa victoria/derrota y se aplica el cierre de aliados caídos.

Opciones: `--content <json-path>`, `--encounter <id>`, `--seed <1..4294967295>`, `--help`. Por defecto usa `data/prototype/console.json`, `test-4v2` y semilla 1. El ejemplo independiente incorpora el perfil enemigo mediante datos; no altera el fixture histórico `content.json`. También acepta órdenes por entrada estándar, para reproducir la misma pelea sin interacción.

La UI y la IA comparten `useContentAbility(content, combat, uses, { abilityId, targetId })`; el dominio no importa la consola. La campaña usa estas mismas APIs desde `web/app/` y `src/integration/`.

Pruebas: `npm test -- tests/console.test.ts tests/consoleCli.test.ts`.

### Guardar y continuar

```sh
npm run play -- --seed 2 --save partida-1.json
# Después de escribir quit, o al finalizar la entrada o la pelea:
npm run play -- --load partida-1.json --save partida-2.json
```

`--load <path>` restaura el combate exacto (incluidos el turno abierto, RNG, condiciones y cargas). No se puede combinar con `--content`, `--encounter` o `--seed`, porque esos datos ya están en la partida. El archivo de entrada nunca se modifica.

`--save <new-path>` escribe al salir, incluso si la sesión informa un error de configuración. **Nunca sobrescribe** un archivo, directorio o enlace existente: elegí otro nombre para el siguiente guardado. Primero valida el snapshot y escribe un temporal privado junto al destino; publica el archivo completo mediante un enlace exclusivo y limpia el temporal. Si el sistema de archivos no soporta esa operación, falla sin recurrir a una escritura destructiva. No crea carpetas faltantes ni guarda automáticamente sin la opción. No garantiza recuperación tras corte de energía del directorio.

Los archivos corruptos o incompatibles se rechazan antes de iniciar la sesión. Un error de lectura/escritura produce salida no cero y un mensaje; no se informa un guardado exitoso si falla. El formato continúa en versión 1 y no tiene migraciones; el guardado de campaña que usa el navegador es otro formato.

Pruebas: `npm test -- tests/combatFiles.test.ts tests/consoleCli.test.ts`.

## Desarrollo

Usar Node 24.x y npm. Las dependencias son locales y tienen versiones fijadas en el lockfile; no se requieren dependencias de ejecución.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
```

TypeScript realiza comprobaciones estáticas estrictas; Vitest ejecuta pruebas deterministas. `build` genera ESM y declaraciones en `dist/`, pero no inicia un juego. `play` compila e inicia la interfaz de consola.

## Entrada de contenido

`loadContent(jsonText)` valida sintaxis JSON, versión de esquema, estructuras, campos admitidos, rangos numéricos, IDs únicos y referencias. Devuelve `{ ok: true, value }` o `{ ok: false, error: { code, path, message } }`. Las definiciones se congelan recursivamente. Los errores indican la primera ubicación inválida; los campos no se descartan ni reciben valores predeterminados silenciosamente.

`createEncounter(content, encounterId)` recibe definiciones devueltas por `loadContent` y crea instancias mutables independientes de combatientes. **No carga partidas guardadas**: no usarla para restaurar una batalla ni resucitar un personaje muerto. Para restaurar una pelea, usar `importCombatSnapshot`.

Esquema de contenido (`schemaVersion: 1` y `2`):

- `abilities`: `id` único, `name` visible y `effects` no vacío con `{ type: "damage" | "heal", amount }`. Las cantidades son enteros seguros positivos. El esquema acepta `schemaVersion` 1 (proto) y 2 (agrega datos tácticos `tactical`); el contenido jugable real vive en `data/combat/` (`abilities`, `heroes`, `enemies`, cada archivo con su envoltorio versión 1 que `mergeCombatContent` fusiona y valida como schema v2) y se ejecuta con los adaptadores de contenido descritos abajo.
- `actors`: `id` único, `name`, `maxHp` y velocidad base `speed` como enteros seguros positivos, y `abilityIds` no vacío, sin repetidos y con referencias existentes al catálogo.
- `encounters`: `id` único y `combatants` no vacío; cada entrada tiene `id` de instancia único, `actorId` existente, `side` (`ally` o `enemy`) y `position` entera de 0 a 3. Se requiere al menos un combatiente por lado; dos integrantes del mismo lado no pueden ocupar la misma posición.
- Los IDs usan kebab-case en minúsculas y comienzan con una letra. Los nombres visibles son independientes. El orden de las claves de los objetos JSON no importa.

`data/prototype/content.json` contiene un encuentro de prueba 4 contra 2. Sus nombres y valores no son habilidades ni balance aprobados. Se puede agregar una definición de actor y referenciarla desde un encuentro sin crear una subclase. Las mecánicas no admitidas se rechazan; aceptar una definición de efecto no significa que su ejecución esté implementada.

## Línea temporal por velocidad

Usar IDs de instancias de combatientes, no IDs de sus definiciones. Todas las funciones devuelven un resultado discriminado por `ok`; los errores incluyen `code`, `path` y `message`.

| Función | Resultado |
|---|---|
| `createTimeline(encounter.combatants)` | Instantánea independiente con tiempo y preparación iniciales en cero. El orden recibido determina los desempates. |
| `advanceTimeline(state)` | Siguiente turno `{ actorId, time }` y nuevo estado. Consume una oportunidad de turno, no ejecuta una habilidad ni modifica el encuentro original. |
| `changeSpeed(state, actorId, speed)` | Nuevo estado con velocidad modificada, conservando tiempo, orden y preparación acumulada. Admite velocidades positivas finitas, incluidas fracciones. |
| `previewTurns(state)` | Diez turnos obtenidos con el mismo planificador, sin cambiar el estado recibido. |

Cada actor necesita 100 puntos de preparación; gana tantos puntos por unidad de tiempo virtual como indique su velocidad. Al actuar vuelve a cero. Por ejemplo, con velocidades 10 y 20, el rápido actúa en tiempo 5 y ambos están preparados en tiempo 10. Los empates respetan el orden inicial; quienes ya están preparados conservan su turno en ese mismo instante. Cambiarles la velocidad no cancela esa oportunidad ni crea otra.

La aceleración no reinicia la espera: con 50 puntos acumulados, cambiar de velocidad 10 a 20 reduce la espera restante de 5 a 2,5 unidades virtuales. No hay temporizadores ni esperas reales.

Las instantáneas y sus actores son inmutables. La previsión supone velocidades actuales constantes y no simula decisiones futuras. La interfaz la consulta después de avanzar o cambiar velocidades. La duración de efectos y la retirada/reincorporación de caídos se modelan en las capas de condiciones y combate; la línea temporal programa a los actores recibidos y no interpreta estados de combate.

El reloj usa números de JavaScript y no redondea a turnos enteros. Solo corrige desviaciones aritméticas junto al umbral de 100 puntos (`8 * Number.EPSILON * 100`). Si la siguiente espera no se puede representar, se rechaza con `time-overflow` en lugar de generar turnos gratuitos o tiempo infinito. `TimelineState` es un contrato interno tipado; la validación de archivos guardados vive en la capa de persistencia.

Prueba focalizada: `npm test -- tests/timeline.test.ts`. La suite comprueba empates, frecuencia, aceleración y ralentización, previsión sin mutación y rechazo de valores inválidos.

## Responsabilidades y próximos pasos

- `src/content/`: valida definiciones externas y contenido de combate autorado; no realiza entrada/salida ni presentación.
- `src/combat/`: instancias, turnos, acciones, cargas, estados, rescate, resultado, IA y combate táctico.
- `src/campaign/`, `src/story/`, `src/narrative/`, `src/application/`, `src/integration/`: campaña, grafo e índice de la historia, narrativa/elecciones, despacho de eventos y encuadre de combates autorados.
- `src/progression/`, `src/rest/`, `src/tactical/`: niveles y XP, recuperación de descanso y demo táctico.
- `src/console/`: entrada/salida textual y orquestación; sin fórmulas de combate.
- `src/persistence/`: snapshots de combate y de campaña; sin decisiones de combate.
- `web/`: presentación (shell de la app, mapa, diálogo, cinemáticas, pantalla táctica, audio, herramientas dev).
- `src/index.ts`: API pública del dominio utilizada por pruebas y adaptadores.

El dominio usa RNG explícito con semilla; no contiene reloj real, estado global mutable ni acceso a archivos. Ejecutar pruebas focalizadas antes de ampliar el motor y mantener separados definiciones, instancias y estado guardado.

## Resolución de ataques con d20

`resolveAttack({ attackBonus, defense, baseDamage }, random)` recibe los valores como datos y devuelve la tirada natural, el total, acierto, crítico, daño resuelto y el nuevo estado aleatorio. No busca personajes por nombre ni fija sus estadísticas.

- Un **1 natural** siempre falla y produce daño cero.
- Un **20 natural** siempre acierta y duplica el daño base.
- En cualquier otra tirada, `naturalRoll + attackBonus >= defense` acierta. Obtener 20 mediante un bono no produce un crítico.
- El bono y la defensa son enteros seguros; el daño base es un entero positivo. Se rechazan valores cuyo total o daño crítico no se pueda representar exactamente. No se descartan campos desconocidos ni se aplican valores predeterminados ocultos.

`createRandomState(seed)` acepta enteros de 1 a 4294967295. El algoritmo está identificado como `xorshift32-v1`: genera dados reproducibles para el juego, **no es un generador criptográfico**. El muestreo descarta el extremo superior que no forma grupos completos de veinte para evitar sesgo al convertir los valores a caras del dado. `rollD20(random)` expone esta misma operación por separado.

Las funciones no modifican sus entradas. Para continuar la secuencia se debe conservar el `random` devuelto; reutilizar el anterior repite la misma tirada. Los ataques inválidos no devuelven un estado aleatorio avanzado. Los snapshots de combate y el guardado de campaña conservan el RNG.

Ejemplo con valores exclusivamente de prueba, después de `npm run build`:

```js
import { createRandomState, resolveAttack } from './dist/index.js';

const random = createRandomState(42);
if (!random.ok) throw new Error(random.error.message);
const result = resolveAttack({ attackBonus: 3, defense: 12, baseDamage: 5 }, random.value);
if (!result.ok) throw new Error(result.error.message);
console.log(result.value);
```

Prueba focalizada: `npm test -- tests/attack.test.ts`. Esta función solo calcula resultados; **no resta HP, valida objetivos, gasta recursos, avanza turnos ni aplica condiciones**. Esa integración vive en las capas de combate y contenido descritas arriba.

## Aplicación de daño

`applyDamage(encounter, targetId, amount)` resta el daño ya resuelto a un único combatiente y devuelve un encuentro nuevo. `targetId` es el ID de la instancia (`ally-1`, `enemy-2`), no el de la definición.

- El HP nunca queda negativo: el daño excedente se descarta.
- Un **aliado** que llega a 0 HP queda `downed`; no muere en ese instante.
- Un **enemigo** que llega a 0 HP queda `dead`.
- `amount` debe ser un entero seguro no negativo; `0` es un no-op válido para un objetivo vivo, útil cuando la tirada falla.
- Solo se puede dañar a un combatiente `alive`. Volver a dañar a un `downed` o `dead` se rechaza con `invalid-target`; el rescate y el remate al cerrar combate están descritos más arriba.
- Un ID inexistente devuelve `unknown-combatant` y un encuentro malformado `invalid-damage`, sin modificar la entrada.

La función no elige objetivos, no tira dados, no gasta recursos, no aplica condiciones y no decide victoria ni derrota. El estado devuelto es una copia: mutar el resultado no altera la entrada. `status: 'dead'` no retira al combatiente de la línea temporal; quién puede actuar lo decide la capa de turnos descrita arriba.

Prueba focalizada: `npm test -- tests/damage.test.ts`.

## Acción de ataque

`attackTarget(encounter, { attackerId, targetId, attackBonus, defense, baseDamage }, random)` compone las dos piezas anteriores: valida a los implicados, tira el d20 y aplica el daño resuelto. Devuelve `{ encounter, attack }`, donde `encounter` es una copia nueva y `attack` es la resolución completa con el estado aleatorio avanzado.

- Tanto el atacante como el objetivo deben existir y estar `alive`. Un atacante caído o muerto y un objetivo no vivo se rechazan con `invalid-target`; un ID inexistente con `unknown-combatant`.
- Un fallo devuelve un encuentro equivalente sin cambios de HP: el daño cero es un no-op válido, no un error.
- No impone reglas de bando: el llamador elige el objetivo. Tampoco avanza la línea temporal, gasta recursos, aplica condiciones ni decide el final del combate.
- Los errores de la tirada y del daño se propagan con su código original (`invalid-attack`, `invalid-random-state`, `invalid-damage`); los campos desconocidos de la acción devuelven `invalid-action` antes de tirar dados.

Prueba focalizada: `npm test -- tests/attackTarget.test.ts`.

El [plan aprobado](context/documentos/09_PLAN_MOTOR_COMBATE.md) define el alcance y las decisiones jugables pendientes. El [registro de implementación](odd/tasks/combat-engine.md) contiene el avance real y sus verificaciones. El trabajo pendiente no representa una función completada.
