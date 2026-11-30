# Plan de integración del combate táctico al juego

Estado: planificación. Este documento no autoriza por sí solo la implementación.
Actualizado: 28 de noviembre de 2026.
Relacionados: `02_GDD_MECANICAS.md`, `04_ARTE_Y_ANIMACION.md`, `05_TECNOLOGIA_ARQUITECTURA.md`,
`09_PLAN_MOTOR_COMBATE.md`, `13_PLAN_COMBATE_TACTICO.md`.

## 1. Objetivo

Llevar el prototipo de `web/tactical-prototype.html` al juego real: mismo motor de dominio, misma
campaña, misma persistencia y misma narrativa, reemplazando la resolución lateral de cada encuentro
por un tablero isométrico por casillas.

El prototipo es una referencia de comportamiento, no código de producción. Sus valores de vida,
daño, movimiento y altura son de demostración.

## 2. Estado actual relevante

- **Dominio:** `src/combat/` ya resuelve línea temporal por velocidad, daño, condiciones, habilidades
  y usos limitados. `Combatant.position` es un slot `0..3`, validado como único por lado.
- **Presentación:** `web/tactical/screen.ts` dibuja el tablero isométrico y la campaña lo monta en
  `battleHost`. La antigua pantalla lateral por slots, su escena Phaser y su página de desarrollo se
  retiraron cuando todos los fixtures pasaron a contenido v2.
- **Integración de campaña:** `src/integration/campaignBattle.ts` prepara encuentros con fichas
  persistentes, muertes y recursos.
- **Persistencia:** `CombatSnapshot` v1 guarda contenido, combate y usos. El checkpoint de campaña
  conserva el estado de la partida.
- **Prototipo táctico:** `web/tactical-prototype.ts` implementa tablero isométrico, movimiento con
  alturas, ataque, área, dados por objetivo y efectos procedurales.

## 3. Decisiones que guían la integración

- **Todos los ataques se resuelven en el tablero.** No se implementa corte tipo Fire Emblem.
- **Habilidades data-driven.** Alcance, área, desnivel y facciones se declaran en contenido.
- **VFX procedurales.** Las habilidades no requieren spritesheets; usan formas y partículas.
- **Dado por objetivo afectado.** El motor resuelve; la presentación solo muestra.
- **La campaña no cambia.** Cambia la resolución de cada encuentro, no el mapa ni la historia.
- **Compatibilidad primero.** Las partidas y los tests existentes deben seguir funcionando.

## 4. Arquitectura objetivo

```
src/combat/board.ts        # Cell, altura, ocupación, vecinos, distancia
src/combat/movement.ts     # BFS, costo, camino, maxStep por unidad
src/combat/targeting.ts    # alcance, desnivel, línea de visión, área
src/combat/interaction.ts  # objetos del escenario, búsqueda, inventario compartido
src/presentation/boardView.ts # proyección del estado a una vista táctica
web/tactical/BattleBoard.ts   # render isométrico, input, VFX, dados, HUD
```

Regla de separación: el dominio no conoce Phaser ni el canvas; el renderer no decide reglas.

## 5. Unidades de trabajo

### W1 — Modelo de tablero en el dominio

- Agregar `Cell` y altura a los combatientes; reemplazar el significado de `position`.
- Vecinos ortogonales, ocupación, bloqueo y desnivel máximo por unidad.
- Pruebas: vecinos, límites, ocupación, altura, distancia.

### W2 — Movimiento

- BFS con costo por paso, `maxStep` por personaje y atravesar unidades sin terminar sobre ellas.
- Camino reconstruible y movimiento restante por turno.
- Pruebas: alcance, bloqueo, escaleras, paso a través, destino ocupado.

### W3 — Targeting espacial

- Campos por habilidad: `range`, `maxElevation`, `area`, `targetFactions`.
- Celdas apuntables, línea de visión solo por obstáculos, área de efecto.
- Resolución por objetivo con una tirada por unidad afectada.
- Pruebas: melee de un escalón, distancia entre alturas, obstáculo que bloquea, área en cruz.

### W4 — Contenido v2

- Extender `AbilityDefinition` con campos tácticos opcionales; su ausencia conserva el comportamiento anterior sin inventar alcances, áreas ni valores de movimiento.
- Extender `CombatantDefinition` con celda y altura.
- Validación versionada: v1 carga sin cambios y v2 admite las nuevas definiciones. La conversión de posiciones y guardados queda para W5; cargar datos no reescribe archivos.
- Pruebas: contenido viejo carga; contenido inválido se rechaza con ruta.

W4 implementado como carga de definiciones; ver `15_TACTICAL_CONTENT_SCHEMA.md`. El constructor lateral rechaza v2 explícitamente hasta disponer del runtime táctico, en lugar de ignorar sus reglas espaciales.

### W5 — Snapshot y guardado v2

- Nuevo `CombatSnapshot` con estado de tablero y recursos del turno.
- Migración de partidas v1: mapear `position` a celdas iniciales por lado.
- Pruebas: guardar/cargar v1 y v2, rechazo de versión desconocida, bytes estables.

W5 dispone de un codec táctico separado y migración explícita desde v1; ver `16_TACTICAL_SNAPSHOT_SCHEMA.md`. Los lectores y archivos v1 existentes no cambian. Como v1 no guardaba terreno ni movimiento gastado, la migración exige mapa, asignación lado/slot y presupuesto del turno; no los inventa. La conexión a guardado de campaña e interfaz sigue pendiente.

### W6 — Turno completo

- Movimiento repartible antes y después de la acción; una acción por turno.
- Acciones: mover, habilidad, ítem, inspeccionar y esperar.
- Inventario compartido y objetos del escenario (palanca, punto de búsqueda).
- Pruebas: acción consumida, movimiento conservado, fin de turno manual y automático.

El núcleo W6 de dominio y su sesión guardable se detallan en `17_TACTICAL_TURNS.md`: movimiento repartido, habilidades de área, ítems e inspección. Las fichas muertas conservan la ocupación. No se agregan efectos de palancas sin definir ni se conecta todavía la interfaz o la campaña.

### W7 — Inteligencia enemiga

- Elegir movimiento y objetivo con las mismas reglas y el mismo targeting.
- Pruebas: enemigo se acerca, ataca si puede, no atraviesa desniveles ilegales.

El planificador W7 se documenta en `18_TACTICAL_ENEMY_AI.md`. Enumera solo planes legales, los puntúa con pesos enteros y elige con azar sembrado; la ejecución sigue pasando por los ejecutores existentes. La dificultad se ajusta con datos (`slack`, presupuesto de candidatos y pesos) sin cambiar las reglas. No se adoptó una dependencia de IA: se adaptó el modelo de evaluadores de Yuka, con su aviso MIT.

### W8 — Presentación táctica

- Render isométrico con Phaser o canvas, reutilizando los sprites trazados.
- HUD: menú de acciones, vida, movimiento, orden de turnos y registro.
- Input: selección de casilla, previsualización de área, confirmar y cancelar.
- VFX procedurales y dados por objetivo.
- Respetar `prefers-reduced-motion` y permitir omitir animaciones.
- Pruebas de navegador: mover, atacar, área con dos objetivos, daño, muerte y victoria.

La primera pantalla jugable de W8 se documenta en `19_PANTALLA_TACTICA.md`: usa el dominio W6 y la IA W7, con contenido demostrativo. La pantalla es un componente reutilizable que la página de desarrollo y la campaña comparten; cada uno inyecta la sesión inicial y el envío de comandos.

### W9 — Integración con campaña

- Un encuentro de campaña abre el tablero táctico con el estado preparado por `campaignBattle`.
- Al terminar, devolver resultado, muertes y recursos al flujo de campaña existente.
- Mantener mapa, narrativa y descansos sin cambios.
- Pruebas: stage 1 completo desde el mapa hasta el resultado.

El adaptador de eventos, el puente de fichas y el camino táctico del controlador están en
`tacticalBattleSession.ts`, `tacticalCampaignBattle.ts` y `encounterController.ts`. Todos los
fixtures de campaña usan contenido v2, terreno, habilidades y movimiento explícitos y juegan en el
mismo componente de W8 montado en `battleHost`. `initializeRunResources` acepta contenido v2 sin
habilitar el constructor lateral. La pantalla lateral por slots, su escena Phaser, su página de
desarrollo y sus pruebas de navegador se retiraron al dejar de tener uso; el dominio lateral y la
consola siguen disponibles para la capa de dominio.

### W10 — Arte y pulido

- Mapear los sprites a los cuatro protagonistas y crear arte de enemigos.
- Ajustar escala, anclaje, sombras y legibilidad de estados.
- Comparación visual contra la referencia.

## 6. Migración de datos

`position` es hoy un campo persistido y validado como único por lado. La migración no puede ser
silenciosa.

1. Introducir `cell` y `elevation` en el esquema nuevo.
2. Aceptar el esquema anterior y convertirlo al cargar, con una versión explícita.
3. Asignar celdas iniciales a aliados y enemigos según su slot previo.
4. Guardar siempre en la versión nueva.
5. Probar una partida v1 real y una v2 nueva.

## 7. Orden y dependencias

`W1 → W2 → W3 → W4 → W5 → W6 → W7 → W8 → W9 → W10`

- W8 puede empezar en paralelo con W3 usando datos de prueba, pero no se conecta al juego hasta W9.
- W4 y W5 son requisito para que W9 no rompa partidas existentes.
- W10 no bloquea la jugabilidad, pero sí la aprobación visual.

## 8. Verificación

- Pruebas unitarias por regla de tablero, movimiento, targeting y turno.
- Prueba diferencial del comportamiento existente que comparta código modificado.
- Pruebas de navegador del tablero: mover, atacar, área, dados, muerte y victoria.
- Carga de una partida v1 migrada.
- Capturas comparadas con la referencia aprobada.
- La aprobación artística es del usuario; los tests no la reemplazan.

## 9. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Migración de `position` rompe partidas | Alto | Esquema versionado, migración probada, rollback conservando el guardado original. |
| Contenido existente sin campos tácticos | Alto | Campos opcionales con valores por defecto y validación explícita. |
| Duplicar reglas entre prototipo y motor | Alto | El prototipo no se conecta; se reimplementa sobre el dominio con pruebas. |
| Sprites SVG pesados | Medio | Optimizar trazado o generar atlas; medir carga. |
| Animaciones lentas por ataque | Medio | Duraciones cortas, omitir animación y dados agrupados. |
| Alcance creciente | Alto | Entregar W1–W6 antes de arte final y campaña. |

## 10. Fuera de alcance

- Cortes tipo Fire Emblem.
- Animaciones complejas de varias poses.
- Multijugador o tiempo real.
- Rebalanceo canónico de clases y habilidades.

## 11. Criterios de aceptación

- Un encuentro de la campaña se juega completo en el tablero táctico.
- Movimiento, alturas, ataque, área y dados coinciden con las reglas T1–T17 de `13_PLAN_COMBATE_TACTICO.md`.
- Una partida guardada antes del cambio se puede cargar y continuar.
- La suite existente, la consola y la campaña siguen funcionando.
- La pantalla es legible y navegable en escritorio y en ventana angosta.
