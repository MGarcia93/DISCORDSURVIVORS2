# GDD — Mecánicas acordadas y propuestas

## Visión

**Discord Survivors 2** será un **RPG por turnos con combate táctico isométrico sobre casillas**, en pixel art, inspirado en la presentación de los tácticos por turnos y en elementos de D&D, pero con la identidad gráfica y humor de Discord Survivors. No es un mod del primero: se construye un juego nuevo con una base de código separada. El detalle del combate vive en `13_PLAN_COMBATE_TACTICO.md`.

## Acordado / dirección actual

- **Escuadrón de cuatro** aventureros en un tablero táctico isométrico; aliados y enemigos ocupan casillas.
- **Posiciones y alturas** importan para moverse, elegir objetivos y habilidades. El combate usa un tablero de cuatro direcciones con desniveles por escalones; la altura cambia el acceso, no el daño.
- **Turnos, clases de D&D, equipo, hechizos y decisiones**, sin atarse necesariamente a una reproducción completa de D&D 5e.
- **Dados** o tiradas visibles para acciones importantes; hay que confirmar reglas exactas con Tomi.
- **Exploración de mazmorras**, habitaciones, PNJ, eventos y decisiones, no solo oleadas.
- **Campaña con principio y final**, adaptando Lost Mine of Phandelver.
- **Muerte permanente**: si una ficha/personaje de la partida se pierde, **esa pérdida queda guardada**. No vuelve automáticamente después de una victoria, un reinicio o una actualización.
- **Pixel art detallado**; escasos frames + movimientos y efectos bien montados.

### Descansos y usos de habilidades

- Los usos limitados de habilidades se conservan entre combates y nodos de campaña. **Solo confirmar un descanso explícito definido por la historia permite restablecerlos**; ganar una pelea, cambiar de stage o capítulo, abrir el mapa y cargar una partida no son descansos.
- Al confirmar el descanso, restablecer los usos limitados de las habilidades de los personajes vivos hasta sus máximos configurados. Las habilidades sin límite de usos no cambian; las fichas muertas no recuperan usos ni vuelven al combate.
- **Al confirmar el descanso de cierre de stage**, los supervivientes recuperan toda su vida y todos los usos limitados de habilidades; el siguiente stage comienza con ellos recuperados por completo. Es una simplificación explícita del usuario: no distinguir descansos cortos/largos ni gastar dados de golpe, y no exigir que la escena mencione sueño para curar. Las fichas muertas no recuperan vida/usos ni resucitan.
- Entre combates, los supervivientes conservan la vida restante. Ganar una pelea no cura automáticamente; la recuperación requiere una curación explícita o un descanso según sus reglas aprobadas.
- Los estados temporales del encuentro, como veneno, aturdimiento y derribo, no se transfieren al siguiente combate. Su limpieza al cerrar el encuentro no recupera vida ni usos, no resucita fichas y no introduce un reloj de daño fuera del combate.
- Registrar la confirmación y su recuperación una sola vez. Reabrir el nodo, su resumen o una partida guardada después de confirmarlo no concede otra recarga. La transición al siguiente stage ocurre después de resolver el descanso, no en lugar de él.
- Los cierres de stage deben identificar el descanso y su confirmación. Una referencia narrativa como «preparar el grupo» o una noche en la taberna no sustituye esa declaración; el comienzo del siguiente stage no agrega una segunda recuperación.

**Alcance técnico:** T8 implementa esta recuperación con confirmación explícita, publicación coordinada de recursos/progreso y guardado de campaña. Se verifica con un circuito de desarrollo independiente; la vinculación de los descansos de la historia real sigue siendo trabajo de integración posterior. No se modifican las mecánicas del combate.

## Loop propuesto para prototipar (todavía no aprobado como reglas finales)

1. Desde campamento/mapa, elegir expedición y escuadrón.
2. Recorrer nodos/habitaciones de la aventura, resolver diálogo, prueba o encuentro.
3. En combate, ordenar por iniciativa, elegir habilidad y objetivo, calcular resultado, ejecutar animación y registrar evento.
4. Persistir HP, estados, recursos y muertes relevantes.
5. Volver a base o seguir; conseguir equipo y progresión.
6. Relanzar una expedición **sin resucitar fichas muertas**.

## Prototipo mínimo — una sola pelea

- Cuatro aliados y 2–3 enemigos sobre un tablero isométrico de casillas con alturas por escalones.
- Turnos deterministas, menú de habilidades, objetivo permitido por alcance, desnivel y línea de visión, daño, curación y algún efecto de estado.
- Movimiento en cuatro direcciones con costo por personaje; el movimiento se reparte antes y después de la acción.
- Ataque físico: anticipación, desplazamiento de sprite, golpe/VFX, números de daño, retorno. Ataque mágico: preparación, proyectil/VFX, resultado.
- Reacción al golpe y animación/estado de muerte.
- Botón de acelerar/omitir animación **sin saltarse la aplicación de efectos lógicos**.
- Registro de combate y tests para comprobar resultados.
- Guardar/cargar un combate; matar una ficha y corroborar persistencia.

## Diseño de combate sugerido para que escale

Las habilidades deben ser **datos + ejecutor común**, no 50 implementaciones de lógica duplicada. Campos posibles: `id`, `name`, `range`, `maxElevationDelta`, `areaShape`, `areaSize`, `targetFactions`, `targetCount`, `cost`, `accuracy`, `effects[]`, `animationKey`, `soundKey`, `cooldown`. Esto es un **esquema de ejemplo**, no valores finales.

**Separar reglas y gráficos:** la función que resuelve un turno devuelve eventos (`DAMAGE`, `HEAL`, `MOVE`, `DEATH`, `STATUS_ADDED`, etc.). Phaser interpreta esos eventos y muestra animaciones. Esto permite probar la lógica sin imágenes.

### Estados propuestos

- `alive`, `hp`, `maxHp`, `cell`, `elevation`, `move`, `maxStep`, `initiative`, `statusEffects`, `resources`, `equipment`, `skills`, `characterSheetId`.
- Movimientos de casilla, alturas, alcance, estados alterados e IA por prioridades son **propuestas**, no balance cerrado.
- La IA no debe decidir por el renderer; debe operar sobre el estado.

## Muerte permanente — requisito especial

- Guardar la **muerte de la ficha** en el estado persistente y mostrar que ya no está disponible para combatir en siguientes expediciones.
- **Cinemáticas:** las fichas muertas siguen apareciendo, hablando y realizando las acciones de escena escritas durante toda la campaña. No se requieren variantes por muerte para esas escenas. La explicación del final no inicia esa presencia ni las devuelve al combate; el registro de muerte permanece intacto. Esto no habilita habilidades de combate ni pruebas jugables reservadas a héroes vivos.
- No permitir que la UI o una escena recargada cree una copia del personaje fallecido por defecto.
- Tener versión de esquema de guardado (`saveVersion`) y mecanismo de migraciones; proteger datos contra corrupción.
- **Muerte permanente:** decidido (ver `src/story/chapters/global/global-first-death.ts`): la ficha muerta no combate ni usa habilidades y no hay reemplazos, sacerdotes ni resurrecciones mágicas; el integrante del Discord sigue presente hablando en las escenas. Derrota total = derrota terminal de la run.
- Un archivo guardado **no es antifraude**: el objetivo es respetar mecánicamente la muerte, no evitar manipulaciones externas.

## Reglas y contenido (actualizado 2026-12-24)

Definidos e implementados: d20 (1 natural falla, 20 natural critica), iniciativa por velocidad (línea temporal), daño/defensa/curación, estados (`poisoned`/`stunned`/`prone`), usos por habilidad, movimiento/alturas/áreas, descansos de stage y consumibles compartidos (ver `README.md`, `13_PLAN_COMBATE_TACTICO.md`, `19_PANTALLA_TACTICA.md`, `web/consumables.ts`). Las clases de los personajes están en `context/discord_survivors_2_habilidades.md`.

Sigue pendiente (no bloquea jugar): estrés (no definido / fuera de alcance), balance final (T16) y revisión de fichas solo si aparece una ficha real de Roll20 que contradiga lo definido en `context/discord_survivors_2_habilidades.md`. La economía quedó decidida: solo se gana oro de la historia (persistido y visible), sin tienda ni compras.
