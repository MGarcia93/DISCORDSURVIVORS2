# Discord Survivors 2 — motor de combate

Motor de combate en desarrollo, primero por consola. **T1 carga contenido y crea instancias independientes de encuentros; todavía no permite jugar una batalla.** No incluye gráficos, sistemas de campaña ni habilidades definitivas de personajes.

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

## Responsabilidades y próximos pasos

- `src/content/`: valida definiciones externas; no realiza entrada/salida ni presentación.
- `src/combat/`: crea instancias de combate; la planificación de turnos y las acciones están pendientes.
- `src/index.ts`: API pública utilizada por pruebas y futuros adaptadores.

El dominio no contiene RNG, reloj real, estado global mutable, importaciones de Phaser ni acceso a archivos. No crear módulos especulativos de campaña. Ejecutar pruebas focalizadas antes de ampliar el motor y mantener separados definiciones, instancias y estado guardado.

El [plan aprobado](context/documentos/09_PLAN_MOTOR_COMBATE.md) define el alcance y las decisiones jugables pendientes. El [registro de implementación](odd/tasks/combat-engine.md) contiene el avance real y sus verificaciones. El trabajo pendiente no representa una función completada.
