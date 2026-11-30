# Elección técnica — Phaser + TypeScript para el agente

## Decisión de trabajo (preferencia, no imposición irreversible)

**Phaser 4 + TypeScript + Vite** es la ruta recomendada por ahora: el desarrollo lo harán principalmente agentes IA; el juego es táctico isométrico por turnos sobre casillas, con pixel art, pocas poses base y efectos; compartir por web es cómodo. **Godot 4** sigue siendo alternativa viable si luego conviene publicar en PC de forma nativa o usar animaciones visuales complejas. No reabrir la elección sin una razón concreta/prototipo.

**Documentación oficial consultada (noviembre 2026):** Phaser 4.2.1 aparece como versión de descarga oficial; Phaser se instala como librería npm, no como aplicación de escritorio. Usar la versión estable que esté publicada al crear el proyecto, fijar dependencias y chequear cambios de API.

## Instalación sugerida (máquina del desarrollador/agente)

- Node.js compatible con Vite/Vitest (la guía actual de Vitest pide Node 22.12+).
- Editor VS Code o equivalente, Git, npm.
- Inicializar a través de CLI oficial: `npm create @phaserjs/game@latest` y elegir plantilla TypeScript + Vite, o usar plantilla Vite vanilla-ts e instalar Phaser.
- Para tests lógicos `vitest`; para E2E de navegador `@playwright/test` si el entorno de agentes permite controlar un navegador.

No es necesario bajar manualmente los archivos de Phaser ni programar renderizado 2D desde cero.

## Arquitectura mínima sugerida

```
src/
  game/
    scenes/          # Boot, Menu, Map, Battle, Camp, Dialogue
    actors/          # visualización de aliados/enemigos
    ui/              # botones, barra HP, skills, tooltips
    vfx/             # secuencias gráficas por event log
    assets/          # carga/metadata
  domain/
    combat/          # motor puro sin Phaser
    characters/      # fichas, stats, estados, clases
    abilities/       # definición+resolución de habilidades
    progression/     # experiencia y equipo
    story/           # decisiones, flags y eventos
    save/            # esquema, migraciones, muerte definitiva
  data/              # JSON o TS tipado: NPC/skills/quests
  infra/             # RNG inyectable, storage, logging
  tests/             # lógica sin navegador
public/assets/       # spritesheets, fondos, sonido
```

## Reglas para agentes programadores

1. **Domain sin Phaser:** el combate funciona con tests sin abrir canvas.
2. **Datos separados:** ataques, clases, efectos, enemigos y diálogos definidos con estructuras versionables.
3. **Renderer desacoplado:** la lógica produce eventos; Phaser solo los representa.
4. **Determinismo reproducible:** permitir inyectar RNG/semilla en pruebas de dados y decisiones IA.
5. **Escenas aisladas:** no guardar toda la campaña en una `Scene` gigantesca ni usar singletons con estado irreproducible.
6. **Guardado versionado:** proteger estado de muertos al cambiar escenas, reiniciar o actualizar versión.
7. **Tests + evidencias:** cada entrega corre verificaciones y genera una captura/gif/video cuando afecte UI o animación.
8. **No asumir contenido ausente:** preguntas de narrativa/clases deben quedar pendientes, con mocks marcados.
9. **Rendimiento y accesibilidad:** UI legible, opción de acelerar animaciones, evitar sacudidas excesivas y prevenir clics duplicados durante ejecución de turnos.

## Ciclo de trabajo para el agente

- Plan → implementación pequeña → `typecheck` / tests → ejecutar juego → captura → comparar con referencias → corregir → documentar cambios.
- No mezclar en el mismo cambio refactor total, nuevos personajes y rediseño del combate.
- Registrar en `DECISIONES.md` cada decisión de diseño confirmada por el usuario; proponer lo demás en `PENDIENTES.md`.

## Riesgos

- Generar 50 ataques individuales manualmente: costo enorme → **un solo sistema general de efectos y animación**.
- Usar una hoja completa de conceptos IA como atlas: clipping y sprites inconsistentes → **assets separados**.
- Modificar save sin migración: riesgo de resucitar fichas muertas → **persistencia con tests**.
- Hacer todo el contenido sin vertical slice: acumulación de errores → **demostración de una batalla primero**.
