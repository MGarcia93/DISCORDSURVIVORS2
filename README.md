# Discord Survivors 2 — motor de combate

Motor de combate en desarrollo, primero por consola. **T1 carga contenido y crea encuentros; T2 calcula turnos por velocidad y una previsión de diez turnos. Todavía no permite jugar una batalla.** No incluye gráficos, sistemas de campaña ni habilidades definitivas de personajes.

## Desarrollo

Usar Node 24.x y npm. Las dependencias son locales y tienen versiones fijadas en el lockfile; no se requieren dependencias de ejecución.

```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
```

TypeScript realiza comprobaciones estáticas estrictas; Vitest ejecuta pruebas deterministas. `build` genera ESM y declaraciones en `dist/`, pero no inicia un juego. No existe un comando `play` hasta implementar la interfaz de consola.

## Entrada de contenido

`loadContent(jsonText)` valida sintaxis JSON, versión de esquema, estructuras, campos admitidos, rangos numéricos, IDs únicos y referencias. Devuelve `{ ok: true, value }` o `{ ok: false, error: { code, path, message } }`. Las definiciones se congelan recursivamente. Los errores indican la primera ubicación inválida; los campos no se descartan ni reciben valores predeterminados silenciosamente.

`createEncounter(content, encounterId)` recibe definiciones devueltas por `loadContent` y crea instancias mutables independientes de combatientes. **No carga partidas guardadas**: no usarla para restaurar una batalla ni resucitar un personaje muerto. La restauración de partidas tendrá una entrada separada.

Esquema de contenido actual (`schemaVersion: 1`):

- `abilities`: `id` único, `name` visible y `effects` no vacío con `{ type: "damage" | "heal", amount }`. Las cantidades son enteros seguros positivos. Son definiciones; la ejecución de efectos todavía no existe.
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

Las instantáneas y sus actores son inmutables. La previsión supone velocidades actuales constantes y no simula decisiones futuras. La interfaz deberá consultarla después de avanzar o cambiar velocidades. La duración de efectos y la retirada/reincorporación de caídos se integrarán en T3/T4; T2 programa todos los actores recibidos y no interpreta estados de combate.

El reloj usa números de JavaScript y no redondea a turnos enteros. Solo corrige desviaciones aritméticas junto al umbral de 100 puntos (`8 * Number.EPSILON * 100`). Si la siguiente espera no se puede representar, se rechaza con `time-overflow` en lugar de generar turnos gratuitos o tiempo infinito. `TimelineState` es un contrato interno tipado; la validación de archivos guardados pertenece a T5.

Prueba focalizada: `npm test -- tests/timeline.test.ts`. La suite comprueba empates, frecuencia, aceleración y ralentización, previsión sin mutación y rechazo de valores inválidos.

## Responsabilidades y próximos pasos

- `src/content/`: valida definiciones externas; no realiza entrada/salida ni presentación.
- `src/combat/`: crea instancias y calcula la línea temporal; la ejecución de acciones está pendiente.
- `src/index.ts`: API pública utilizada por pruebas y futuros adaptadores.

El dominio no contiene RNG, reloj real, estado global mutable, importaciones de Phaser ni acceso a archivos. No crear módulos especulativos de campaña. Ejecutar pruebas focalizadas antes de ampliar el motor y mantener separados definiciones, instancias y estado guardado.

El [plan aprobado](context/documentos/09_PLAN_MOTOR_COMBATE.md) define el alcance y las decisiones jugables pendientes. El [registro de implementación](odd/tasks/combat-engine.md) contiene el avance real y sus verificaciones. El trabajo pendiente no representa una función completada.
