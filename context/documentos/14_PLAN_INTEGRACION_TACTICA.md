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
- **Presentación:** `web/app/battleScreen.ts` y `web/BattleScene.ts` dibujan un combate lateral con
  Phaser y usan `position` para ubicar figuras.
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

- Extender `AbilityDefinition` con campos tácticos opcionales y valores por defecto compatibles.
- Extender `CombatantDefinition` con celda y altura.
- Validación de contenido y migración de contenido v1.
- Pruebas: contenido viejo carga; contenido inválido se rechaza con ruta.

### W5 — Snapshot y guardado v2

- Nuevo `CombatSnapshot` con estado de tablero y recursos del turno.
- Migración de partidas v1: mapear `position` a celdas iniciales por lado.
- Pruebas: guardar/cargar v1 y v2, rechazo de versión desconocida, bytes estables.

### W6 — Turno completo

- Movimiento repartible antes y después de la acción; una acción por turno.
- Acciones: mover, habilidad, ítem, inspeccionar y esperar.
- Inventario compartido y objetos del escenario (palanca, punto de búsqueda).
- Pruebas: acción consumida, movimiento conservado, fin de turno manual y automático.

### W7 — Inteligencia enemiga

- Elegir movimiento y objetivo con las mismas reglas y el mismo targeting.
- Pruebas: enemigo se acerca, ataca si puede, no atraviesa desniveles ilegales.

### W8 — Presentación táctica

- Render isométrico con Phaser o canvas, reutilizando los sprites trazados.
- HUD: menú de acciones, vida, movimiento, orden de turnos y registro.
- Input: selección de casilla, previsualización de área, confirmar y cancelar.
- VFX procedurales y dados por objetivo.
- Respetar `prefers-reduced-motion` y permitir omitir animaciones.
- Pruebas de navegador: mover, atacar, área con dos objetivos, daño, muerte y victoria.

### W9 — Integración con campaña

- Un encuentro de campaña abre el tablero táctico con el estado preparado por `campaignBattle`.
- Al terminar, devolver resultado, muertes y recursos al flujo de campaña existente.
- Mantener mapa, narrativa y descansos sin cambios.
- Pruebas: stage 1 completo desde el mapa hasta el resultado.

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
