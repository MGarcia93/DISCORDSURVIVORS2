# Plan por etapas para agentes (propuesto)

## Entrega 0 — Base técnica (sin historia completa)

**Objetivo:** juego arranca con Phaser/TS, escena base y tests.  
**Hecho si:** `npm run dev`, `npm run build`, `npm run typecheck`, `npm run test` funcionan; hay README de repo y una captura legible.

## Entrega 1 — Vertical slice de combate

**Objetivo:** 4 aliados en posiciones vs 2–3 enemigos, turno completo por héroe/enemigo, habilidad con rango y efectos, daño, muerte, victoria/derrota.  
**Hecho si:** batalla jugable de inicio a fin sin botones de debug, transiciones consistentes, registro de acciones, VFX sencillo, estados verificables en tests.

## Entrega 2 — Persistencia y muerte permanente

**Objetivo:** abrir/cerrar, cargar partida, mantener estados y muertos.  
**Hecho si:** un test mata una ficha, guarda, recarga y demuestra que esa ficha continúa muerta y no seleccionable. Los errores de save se detectan; no sobrescribir datos corruptos silenciosamente.

## Entrega 3 — Arte definitivo de 1 personaje

**Objetivo:** tomar un personaje (propuesto: El Negro) y convertir concepto en assets jugables.  
**Hecho si:** personaje reconocible, PNG RGBA aislado, poses coherentes, pivotes, escala, ataque/daño/muerte, retrato en UI; usuario aprueba.

## Entrega 4 — Campamento y exploración

**Objetivo:** pantallas de grupo y equipamiento, mapa de habitaciones, 1 diálogo, 1 evento, 1 combate conectado.  
**Hecho si:** se puede jugar una expedición corta y volver a campamento con estado persistido.

## Entrega 5 — Vertical slice narrativo con Tomi

**Objetivo:** intro salida DS1 → transporte D&D → primeras escenas/decisiones → encuentro → retorno/transición.  
**Hecho si:** diálogos en tono Discord, sin afirmar quién provocó el transporte; Tomi figura como DM de forma acordada; decisiones verificables.

## Entrega 6 — Escalar contenido

**Objetivo:** incorporar fichas reales, clases, nuevos enemigos, misiones y sistemas con feedback de Tomi; consolidar estilo y audio.  
**Hecho si:** plantillas/efectos reutilizables permiten agregar contenido sin duplicación sustancial y las regresiones están cubiertas.

## Bloque pendiente — Menús, grupo y configuración (2026-12-03)

Este bloque agrega experiencia de producto al circuito de desarrollo. No está implementado ni implica que las entregas 0–5 estén cerradas: los sistemas funcionales no sustituyen las pantallas y sus criterios de aceptación.

### Decisiones confirmadas

- Seleccionar un grupo de **hasta cuatro integrantes** antes del acto 1, no un protagonista individual.
- Mientras el jugador esté en el mapa de nodos, permitir abrir la gestión del grupo y cambiar sus integrantes; no limitarlo al comienzo de cada etapa.
- Permitir usar ítems para curar desde esa gestión en el mapa. Abrirla o cambiar integrantes no constituye un descanso ni restaura recursos automáticamente; mantener las reglas de muerte permanente.
- La disponibilidad para cambiar integrantes será una regla configurable de balance: **mapa de nodos** por defecto, con alternativa **solo en descansos** para probar después. No se presupone que sea una opción del jugador.
- Sigue pendiente decidir si una futura restricción a descansos afectaría también al uso de ítems; actualmente se permite curar en el mapa.

### Trabajo pendiente y orden

| Orden | Unidad | Criterio de aceptación / decisión pendiente |
|---|---|---|
| 1 | Inicio y navegación de producto | Nueva partida, continuar y acceso a configuración; distinguir el juego del banco de pruebas. |
| 2 | Selección y gestión del grupo | Selección antes del acto 1; acceso desde el mapa; máximo cuatro; cambios persistidos sin restablecer HP, usos ni fichas muertas. Probar ambas políticas de disponibilidad. |
| 3 | Ítems fuera del combate | Curación explícita desde el mapa, consumo y HP persistidos; rechazos sin modificar recursos; no duplicar consumibles al recargar. |
| 4 | Configuración, controles y pausa | Definir pantallas y alcance; incluir zoom, animaciones y sonido. Verificar preferencias tras recarga y navegación sin perder el estado de la partida. |
| 5 | Audio | Comparar reutilización del sistema de DS1 con una biblioteca antes de elegir; definir música, efectos y controles de volumen. No hay biblioteca seleccionada. |
| 6 | Inventario de consumibles compartidos | Pociones, antídotos y otros consumibles (no hay equipamiento por personaje). Ampliar el catálogo con sus reglas y efectos; usar ítems no cubre por sí solo el inventario completo. |

Antes de implementar cada unidad, cerrar sus decisiones abiertas y precisar pruebas funcionales y revisión visual en escritorio y móvil. Este bloque es planificación, no autorización para implementar todas las pantallas de una vez.

### Decisión del usuario — disponibilidad del grupo

> cada vez que esta ene l mapa de nodo lo dejo pero que sea algo configurable porque capas si veo que es muy ope lo hago aen lso descaso pero todabia no se por ahroa lo dejamo en cada nodo que pueda entar mdoficar quien esta en la parti y usar items par aucrar

## Lo que NO hacer en la primera semana de trabajo

- No programar 30 escenas, cientos de ítems y todas las mazmorras a la vez.
- No inventar reglas completas de D&D ni improvisar clases originales de los integrantes.
- No diseñar personajes definitivos sin darles a sus fotos/rasgos mayor prioridad que a las hojas generadas.
- No fijar el final, la identidad del responsable del traslado o la forma de resucitar.

## Criterios visuales de aceptación

1. Cada aliado visible conserva silueta, color, arma/equipo y rasgos propios.
2. Un golpe se entiende visualmente y también funciona aunque el jugador salte animación.
3. Textos/UI siguen siendo legibles al 100 % y en monitor más chico.
4. Los sprites no están suavizados ni deformados accidentalmente.
5. La derrota no hace reaparecer a muertos ni duplica equipamiento.
