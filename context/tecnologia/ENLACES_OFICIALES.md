# Herramientas y links oficiales para descargar/instalar

Todos estos enlaces apuntan a los proyectos originales, no a archivos redistribuidos de origen dudoso. El agente puede bajar las versiones compatibles; el paquete solo incluye documentación, referencias, arte y datos, **no ejecutables ni dependencias npm instaladas**.

| Herramienta | Para qué | URL |
|---|---|---|
| **Phaser 4** | Framework de juego 2D HTML5 | https://phaser.io/download/ |
| Phaser docs | API, escenas, sprites, render y ejemplos | https://phaser.io/oss/docs/ |
| Crear proyecto oficial Phaser | Generador de proyecto (`npm create @phaserjs/game@latest`) | https://phaser.io/oss/docs/phaser/getting-started/installation |
| **Node.js** | Runtime y npm | https://nodejs.org/en/download |
| **Vite** | Servidor de desarrollo y compilación | https://vite.dev/guide/ |
| **TypeScript** | Código tipado | https://www.typescriptlang.org/docs/ |
| **Vitest** | Tests de combate/guardados | https://vitest.dev/guide/ |
| **Playwright** | Pruebas de interacción web y capturas | https://playwright.dev/docs/intro |
| **Visual Studio Code** | Editor | https://code.visualstudio.com/download |
| **Git** | Versionado | https://git-scm.com/downloads |
| Godot 4 (alternativa) | Motor completo 2D si cambia el rumbo técnico | https://godotengine.org/download/ |

**Comando recomendado para iniciar (interactivo):**

```bash
npm create @phaserjs/game@latest
```

Elegir una plantilla **TypeScript + Vite**, fijar versiones y conservar `package-lock.json` en Git. En la documentación oficial consultada se indica Phaser 4.2.1 como descarga reciente (julio 2026), pero **comprobar la última estable antes de instalar**.

**No confundir** Phaser (librería) con Phaser Editor o Phaser AE (productos/herramientas del ecosistema). La opción Phaser + TypeScript ya decidida como preferencia de trabajo no requiere pagar una licencia ni migrar a un editor visual.
