# Discord Survivors 2 — Paquete de trabajo para agentes

**Nombre provisorio:** Discord Survivors 2: La Campaña Perdida  
**Actualizado:** 11 de noviembre de 2026 (notas de estado: 24 de diciembre de 2026).

**Objetivo:** transferir el estado del diseño al agente que va a desarrollar el juego; **el repositorio ya es jugable** (ver `README.md` de la raíz). Las decisiones cerradas y los pendientes reales están en `documentos/07_DECISIONES_ABIERTAS.md` (actualizado 2026-12-24): varias preguntas originales quedaron resueltas por el contenido autorado y el juego implementado.

## Por dónde empezar

**Actualización del 12 de noviembre de 2026:** antes de implementar, leer [`documentos/09_PLAN_MOTOR_COMBATE.md`](documentos/09_PLAN_MOTOR_COMBATE.md). Recoge las decisiones posteriores: primero un motor de combate por consola, con línea temporal por velocidad, sin campaña ni gráficos. Su alcance sustituye el arranque gráfico anterior del roadmap y del prompt inicial; no autoriza implementar por sí solo.

1. Darle al agente **`agente/PROMPT_INICIAL_PARA_COPIAR.md`** y pedirle que lea este README completo.
2. Leer **`documentos/01_CANON_HISTORIA.md`** y **`documentos/03_PERSONAJES.md`** antes de generar diálogos o arte.
3. Leer **`documentos/02_GDD_MECANICAS.md`** y **`documentos/04_ARTE_Y_ANIMACION.md`** antes de programar combate.
4. Usar **`documentos/05_TECNOLOGIA_ARQUITECTURA.md`** para preparar Phaser + TypeScript.
5. Trabajar por entregas verificables, siguiendo **`documentos/06_PLAN_DESARROLLO.md`**.
6. Las decisiones de diseño y su estado actual están en **`documentos/07_DECISIONES_ABIERTAS.md`** (actualizado 2026-12-24): leerlo antes de asumir que algo sigue abierto.

## Qué incluye

- `documentos/` — historia, diseño de juego, personajes, estilo visual, arquitectura, roadmap y preguntas pendientes.
- `referencias/` — imágenes que el usuario proporcionó y hojas de concepto generadas durante el diseño, organizadas por personaje.
- `datos/personajes.json` — metadatos de consulta; los valores no confirmados figuran como `propuesto`, `referencia` o `pendiente`.
- `datos/manifest_referencias.json` — relación entre cada imagen, su función y su grado de aprobación.
- `tecnologia/ENLACES_OFICIALES.md` — software y documentación para descargar/instalar.
- `agente/` — instrucciones operativas y checklist de validación.

## Reglas imprescindibles

- **La historia del 1 y la del 2 NO se pueden contradecir.** Maxi (programador) y Maxi Negro (“El Negro”) **no son el mismo personaje**.
- **Es una secuela, no un DLC**: cambian género, motor y estructura.
- **Muerte permanente de fichas:** no restaurar personajes muertos al terminar combate ni al cerrar/abrir la partida; solución definitiva de reclutamiento/reemplazo, pendiente.
- **Respetar las fichas de D&D que ya tenían las personas.** No asignarles clases o razas por pura estética.
- **Reconocibilidad y humor:** caras, cuerpo, ropa, forma de hablar y anécdotas importan tanto como habilidades.
- **Papasito en D&D = aasimar y bardo/trovador**; no cambiarlo a humano coleccionista ni atribuirle los intereses de Papafrita.
- **Negro = kenku híbrido reconocible:** no cabeza completa de cuervo, no adelgazarlo, no exagerar la barba.
- Los retratos y hojas IA son **referencias visuales, no sprites ya listos para usar**.
- Antes de escalar producción, construir y demostrar **un combate vertical slice** con personajes diferenciados, VFX y estado persistente.

## Estado de aprobación

**Confirmado y ya definido en contenido/juego (2026-12-24):** transición al mundo D&D y su causa inicial (prólogo), Tomi como DM, mundo creado y abandonado por Maxi, muerte permanente sin reemplazo (el integrante sigue en escenas), final y regreso al Discord (C4 Stage 3), campaña adaptada de Phandelver (4 capítulos, 50 combates), clases de los personajes (`documentos/03_PERSONAJES.md`, `discord_survivors_2_habilidades.md`), reglas implementadas (d20, línea temporal por velocidad, tablero táctico con alturas, descansos y consumibles), stack web TypeScript + Vite con Canvas 2D.

**Pendiente real (no bloquea jugar):** detalles finos de fichas (sección "Pendientes" de `discord_survivors_2_habilidades.md`), mecánica de economía (oro/tienda/reputación autorada sin implementar), estrés (no definido / fuera de alcance), balance final (T16) y arte de animaciones de héroe en curso. Ver `documentos/07_DECISIONES_ABIERTAS.md`.

La prioridad del agente sigue siendo entregas jugables verificables; el repositorio actual ya es jugable (ver `README.md` de la raíz).
