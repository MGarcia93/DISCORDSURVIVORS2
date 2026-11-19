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
