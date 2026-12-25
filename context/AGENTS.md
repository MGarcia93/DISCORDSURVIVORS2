# AGENTS.md — Discord Survivors 2

Leé `README_EMPEZAR_AQUI.md` antes de modificar el proyecto. Después leé los documentos `01_CANON_HISTORIA.md`, `02_GDD_MECANICAS.md`, `03_PERSONAJES.md`, `04_ARTE_Y_ANIMACION.md` y `05_TECNOLOGIA_ARQUITECTURA.md` en `documentos/`.

**Prioridades:** continuidad narrativa DS1→DS2; Maxi ≠ Maxi Negro; Tomi DM, no villano por defecto; el salto al mundo D&D se explica una sola vez en el prólogo (Tomi estaba en el Discord, tomó el mundo sin terminar de Maxi y el portal los redirigió; ver `documentos/07_DECISIONES_ABIERTAS.md` actualizado 2026-12-24); combate táctico isométrico por turnos con tablero de alturas e inspiración Darkest Dungeon/D&D; muerte de ficha persistente (sin reemplazo; el integrante sigue en las escenas); arte pixel art detallado e identidad reconocible; stack web TypeScript + Vite con Canvas 2D (Phaser quedó como preferencia no usada).

**No inventar clases de la campaña:** Papasito aasimar bardo/trovador, El Negro kenku híbrido, Papafrita enano bostero y Maxi autognomo están definidos como conceptos; el resto debe cotejarse con fichas reales. La hoja de un personaje generada por IA puede contener errores y nunca sustituye una corrección del usuario.

Antes de una implementación grande: ofrecer alcance pequeño, criterios de aceptación, tests y forma de probarlo. Empezar con un vertical slice 4 vs 2 y registrar decisiones abiertas, sin implementar todo el juego ni la campaña por cuenta propia.
