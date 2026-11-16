---
name: discord-survivors-2-ui
description: Disenar e implementar interfaces del juego Discord Survivors 2 La Campana Perdida, especialmente la pantalla de combate por turnos, fieles al mockup visual y a los personajes aprobados. Usar cuando se modifique HUD, menus, paneles, iconos, barras, feedback, tipografia, layouts o pantallas de combate.
---

# Discord Survivors 2 — Skill de interfaz visual

> **Referencia visual principal y obligatoria:** `references/ui-combate-objetivo.png`. Abri y observá esta imagen **antes de tocar la interfaz**. Es una referencia de dirección de arte, **no** un screenshot para poner de fondo ni una especificación cerrada de mecánicas.

## Objetivo

Reproducir el **lenguaje visual** de la referencia en una interfaz real, legible, navegable y adaptada al motor existente: fantasía oscura en pixel art, paneles ornamentales de bordes dorado/cobre, fondos casi negros y morados, iconos pixel art grandes y reconocibles, texto claro y acentos violeta para habilidades. No convertir el juego en un survivor en tiempo real: el juego es de **exploración y combate por turnos**, con inspiración en *Darkest Dungeon* y D&D.

## Orden de prioridades

1. Preservar personajes, gameplay y arquitectura ya existentes en el proyecto.
2. Respetar los sprites/cinemáticas aprobados; **no rediseñar, sustituir ni recrear personajes** al construir la UI.
3. Conseguir una interfaz jugable que mantenga jerarquía, claridad y contraste a la escala real.
4. Acercar el acabado a la referencia: marco, paleta, paneles, iconografía, espaciado y efectos.
5. Ajustar composición a pantalla y resolución sin recortar elementos críticos.

## Chrome aprobado del HUD inferior

El usuario prefirió explícitamente este lenguaje, más plano y con bordes gruesos, al marco ornamental anterior. Usarlo como base del HUD inferior y de las tarjetas:

| Elemento | Valores |
| --- | --- |
| Contenedor HUD | fondo `#100c1a`, `border-top: 5px solid #cc8b80`, sin radio, `padding: 11px`, `gap: 10px` |
| Panel | `linear-gradient(135deg, #1d1429, #100d1a)`, borde `3px solid #ab746f`, radio `7px`, `inset 0 0 0 2px #4d3148` + `0 3px #090510` |
| Tarjeta de vida | `#1b1225`, borde `2px solid #a87871`, radio `5px`, sombra dura `2px 3px #080611` |
| Botón de comando | `#281a30`, borde `2px solid #835767`, radio `4px`; activo `#6c2e85` + `#e8b061` |
| Ranura de habilidad | `#241630`, borde `3px solid #996c85`, radio `7px` |
| Retrato activo | borde `3px solid #d39b74`, radio `7px` |

- Reportar los enemigos como pendientes mientras no exista su set de sprites; no sustituirlos por arte inventado ni por emojis.

## Dirección aprobada: HUD orgánico, no cuadrícula

- Al trabajar solo en el HUD, conservar fondo, personajes, retratos e iconos existentes. Tratarlos como imágenes intercambiables; no redibujarlos, sustituirlos ni recrearlos mediante CSS, SVG o primitivas para mejorar una captura. Las reglas de fidelidad de personajes siguen aplicando cuando se solicite integrar arte.
- No resolver la referencia como una cuadrícula de tarjetas idénticas. Recortar las esquinas del mismo rectángulo repetido tampoco basta: dar a cada zona una silueta propia, con placas sobresalientes, escalones, remates y conexiones visuales.
- **Vida:** componer una placa de nombre oscura que sobresale sobre el cuerpo de estado. Usar contorno escalonado, hombros y esquinas recortadas; evitar una caja cuadrada simple y la placa de nombre clara. La barra solo necesita un contorno oscuro legible, no otro marco ornamental.
- **Retratos:** el mismo arte cuadrado se reutiliza en el HUD y en la tira de turnos, solo cambia el tamaño. La tira de turnos debe ser legible, no una fila de miniaturas diminutas.
- **Encuadre de retrato:** usar busto (cabeza y hombros ocupando el cuadro). Una figura de cuerpo entero dentro de un lienzo cuadrado sigue leyéndose vertical aunque el contenedor sea cuadrado; el usuario evalúa lo que ve, no el `width`/`height` del CSS.
- **Jerarquía:** usar cobre como borde habitual y reservar el brillo dorado para el personaje activo. Diferenciar la elección de objetivo del turno activo mediante otro indicador, sin iluminar todas las tarjetas por igual.
- **Franja inferior:** conectar visualmente retrato, menú, habilidades y descripción sin darles el mismo marco. El menú debe leerse como una lista de acciones, no una pila de botones encajonados. Usar remates discretos, contornos abiertos donde corresponda y separaciones claras.
- No confundir orgánico con desordenado, redondeado o recargado. Mantener alineación, lectura y foco; reducir bordes duplicados, relieve generalizado y decoración repetitiva.
- Mantener adornos en capas no interactivas. No recortar el contenido del botón para obtener su silueta: usar capas decorativas independientes cuando haya placas sobresalientes. Evitar que remates, insignias o pseudo-elementos causen desbordes o tapen controles.

## Contrato de assets (tamaños canónicos)

Definir el tamaño de origen antes de integrar arte final. Este es el contrato vigente del HUD:

| Asset | Origen | Uso en pantalla | Notas |
| --- | --- | --- | --- |
| Retrato de personaje | **128×128 px, cuadrado** | HUD 128×128; tira de turnos 64×64 (mitad exacta) | Es una **cara propia**, no un recorte de la figura. Hoy un solo archivo por personaje (neutral). Las caras por estado llegarán como arte exportado aparte; no inventarlas ni declararlas antes. |
| Figura de combate | Export cuadrado o vertical libre | Alto en pantalla uniforme (218 px de referencia) | Asset separado del retrato. Hoy solo la pose neutral; ataque, daño y muerte quedan pendientes de definición. Distintos exports se escalan a la misma altura para que las líneas de piso coincidan. |
| Icono de habilidad/objeto | **64×64 px, cuadrado** | Ajustado dentro del marco de la ranura | Mismo tamaño base para toda la fila. |
| Fondo de escenario | Imagen aparte, no es parte del HUD | Cubre el campo de batalla | Fuera del alcance de cambios solo de HUD. |

- Los retratos se muestran **cuadrados** en la tira de turnos y en el panel del activo. No estirar ni mostrar el mismo retrato como rectángulo vertical.
- El mismo archivo se usa en HUD y turnos; solo cambia el tamaño. No agregar expresiones ni poses por estado hasta tener su arte: la lámina de referencia no es un spritesheet exportable.
- Si el arte de origen no es cuadrado, no deformarlo: definirlo como cuadrado en el pedido de arte antes de integrarlo.
- Con arte raster usar escalado nearest-neighbor (`image-rendering: pixelated`) porque 64 y 128 son múltiplos exactos.
- En ventanas angostas los tamaños bajan (96/80 px en el HUD y 48/40/36 px en turnos). Eso es escalado de presentación: la fuente sigue siendo 128×128.

## Estructura de la pantalla de combate

La referencia muestra una composición horizontal de cuatro áreas:

- **Zona superior:** logo pequeño opcional en prototipo/menú, franja de **orden de turnos** con retratos cuadrados de aliados y enemigos, resaltado brillante del actor actual, y cartela central de número de turno. La prioridad es el orden de turnos, no el logo.
- **Escenario central:** ocupa la mayor parte de la pantalla. Escenario de dungeon pixel art, iluminación con antorchas, enemigos a la derecha y el grupo aliado a la izquierda en **posiciones fijas**. Los sprites se aprecian completos; no superponerles texto gigante, marcos ni botones.
- **Estado del grupo:** cuatro tarjetas compactas, asociadas visualmente a cada aliado, con nombre y recursos (por ejemplo vida y otro recurso si realmente existe en el juego). La selección del personaje debe ser visible y diferente de 'recibir daño'.
- **Franja inferior de decisiones:** (a) retrato grande y estado del activo, (b) menú vertical de acciones, (c) fila de iconos grandes de habilidades u objetos, (d) panel contextual con nombre, tipo, descripción, coste/efecto de la opción enfocada. Toda la información contextual tiene que ser dinámica; no fijar 'Modo Otaku' o valores de ejemplo.

### Proporciones orientativas de la referencia

La imagen de referencia mide aproximadamente 1648×928 (16:9). En su composición, la banda inferior ocupa alrededor de un cuarto del alto, y el resto se dedica al campo de batalla, retratos y estados. **Tomalo como una guía visual, no como coordenadas rígidas.** En resoluciones pequeñas hay que escalar o reorganizar la UI para que no invada el gameplay.

## Dirección de arte y color

Usar estos valores como **tokens iniciales aproximados**, a ajustar comparando visualmente con la referencia; **no** afirmar que sean muestras exactas extraídas de la imagen.

```css
:root {
  --ds2-bg: #100b1d;
  --ds2-panel: #1b1128;
  --ds2-panel-alt: #271930;
  --ds2-violet: #a94cf3;
  --ds2-violet-bright: #d475ff;
  --ds2-copper: #b66e62;
  --ds2-border: #dd9476;
  --ds2-gold: #f1bb67;
  --ds2-parchment: #e9bd89;
  --ds2-text: #fff0d9;
  --ds2-muted: #c4acc0;
  --ds2-danger: #d45262;
  --ds2-hp: #4dcf6a;
  --ds2-resource: #55b5e7;
}
```

- **Paneles:** fondo opaco casi negro/morado, filete cobrizo y luz interior discreta. Variar el contorno por función, con esquinas angulares y remates tipo pergamino/metal; no aplicar un marco cerrado idéntico a todas las zonas. Evitar tarjetas SaaS modernas, vidrio translúcido, sombras difusas excesivas y esquinas muy redondeadas.
- **Selección:** borde dorado luminoso para personaje/acción seleccionada; violeta eléctrico para habilidad activa; roja para enemigo/amenaza. No depender exclusivamente del color: usar borde, indicador, cursor o símbolo.
- **Texto:** títulos de cartela con sabor medieval, pero textos de acción, números, costes y descripciones con fuente **legible a tamaño de juego**. Si se usa fuente pixel, verificar acentos y 'ñ'. Nada de textos renderizados previamente dentro de una imagen para datos dinámicos.
- **Iconos:** dibujos pixel art figurativos sobre recuadros oscuros con borde cobrizo/morado. Mantener un mismo tamaño base y un área clara de enfoque. La hilera de la **última referencia** usa iconos ilustrados (waifu, sillón, joystick, personaje tipo Kuromi): **preferir esa dirección a pictogramas abstractos o siluetas genéricas**. Son ejemplos visuales, no habilidades confirmadas.
- **Efectos:** halo sutil de selección, brillo violeta al enfocar una habilidad y feedback de daño/curación breve; preservar nitidez del pixel art (escalado nearest-neighbor cuando aplique).

## Personajes: referencias oficiales dentro de esta skill

Los cuatro del mockup de combate son **El Negro, Jhony, Papasito y Papafrita**. Consultar estas imágenes **antes de integrar sprites o retratos**:

- `references/el-negro.png`: kenku híbrido, buzo amarillo, anteojos, rodete, capa de plumas violetas y garras aviares.
- `references/jhony.png`: anteojos rectangulares, pelo recogido, barba y piercing, ropa negra/roja, mochila con manta y hacha.
- `references/papasito.png`: aasimar bardo, ojos blancos, pelo corto rizado, capa violeta con notas, instrumento musical y equipo de viaje.
- `references/papafrita.png`: enano barbudo, gorra clara, camiseta azul/amarilla de Boca, pieles, mochila cargada y hacha.

**Importante:** si en el mockup de interfaz algún personaje luce diferente a su hoja oficial, **manda la hoja oficial**. No cambiar por una versión del primer juego, ni intercambiar retratos, atuendos, nombres o armas. Reutilizar assets originales del repositorio cuando existan. Los archivos adjuntos sirven como referencias de arte y **no constituyen spritesheets exportados, frames individuales, atlas ni licencia para rasterizarlos como recortes de producción**.

## Componentes recomendados

Implementar o adaptar a la arquitectura existente, sin imponer framework:

- `TurnOrderBar`: retratos por turno, indicador actual, enemigos/aliados distinguibles y estados.
- `PartyStatus`: tarjetas de cada personaje, vida, recursos reales, efectos y selección.
- `CombatCommandMenu`: atacar / habilidad / defender / objeto / pasar **solo cuando esas acciones existan**; navegación teclado/mando/ratón según soporte real.
- `SkillIconGrid`: iconos de tamaño homogéneo con seleccionado, disponible, deshabilitado, cooldown/coste si aplica; no quemar iconos en un único fondo.
- `SkillDetailsPanel`: nombre, categoría, explicación, costes, objetivo y restricciones del elemento seleccionado.
- `CombatFeedback`: selección de objetivo, daño/curación, avisos, estados alterados y transiciones sin bloquear lectura.

Estos nombres son **conceptuales**, no una orden de reestructurar carpetas/clases. Inspeccionar primero cómo está organizada la UI en el repositorio.

## Interacción y estados obligatorios

Diseñar y probar: actor actual, personaje no activo, botón enfocado, acción seleccionada, acción deshabilitada, elección de objetivo, confirmación/cancelación, turno enemigo, daño, curación, descripción extensa y ventana estrecha. Las barras deben leer del estado del juego, nunca de cifras hardcodeadas de la ilustración. Mantener descripciones cortas dentro de su panel (wrapping, scroll o tooltip según necesidad).

## Reglas de implementación

1. **Auditar primero**: motor, resolución interna, escalado, UI existente, pipeline de assets, input actual y datos de combate. No asumir Phaser, Godot o web sin mirar el proyecto.
2. Identificar componentes reutilizables y definir tokens de color, bordes y espaciados en un lugar central.
3. Construir un prototipo funcional de combate con las cuatro zonas de la pantalla y datos reales o claramente marcados como mocks de desarrollo.
4. Reutilizar retratos, sprites y iconos existentes; si falta un asset, dejar una ruta/placeholder explícito y registrarlo. **No reemplazar silenciosamente** por uno parecido.
5. Verificar a escala real: 16:9 como referencia, resoluciones de escritorio menores y el formato que de verdad soporte el juego.
6. Probar navegación, foco, selección y legibilidad antes de sumar ornamentación secundaria.
7. Comparar screenshot del juego frente a `references/ui-combate-objetivo.png` y corregir diferencias en jerarquía, proporciones, color, marcos, iconos y tamaño de texto.

## Cosas que NO hacer

- No hacer HUD de Vampire Survivors/Brotato: sin cronómetro de oleadas, barra de XP o centenares de enemigos si el combate actual es por turnos.
- No reemplazar los cuatro protagonistas por Warrior, Solago u otros personajes.
- No usar la imagen de referencia como un fondo plano ni generar una UI inmóvil que solo parezca interactiva.
- No convertir los botones de habilidad en iconos Unicode/emojis si hay arte pixel art disponible.
- No inventar estadísticas, nombres de habilidades, daño ni porcentajes de curación: los textos del mockup son **ilustrativos**.
- No reducir todo el diseño a sprites chibi nuevos; usar la escala y calidad de los sprites ya aprobados.
- No sacrificar usabilidad para que la captura se vea idéntica: el diseño debe responder a tamaños, textos y estados reales.

## Criterios de aceptación

- [ ] Vista lateral y combate por turnos, con cuatro aliados a la izquierda y enemigos a la derecha.
- [ ] Personajes identificables y fieles a las cuatro referencias oficiales.
- [ ] Orden de turnos visible y actor actual inequívoco.
- [ ] Panel de acciones, iconos ilustrados tipo referencia y descripción contextual coherentes.
- [ ] Marcos y paleta de fantasía oscura/pixel art, con jerarquía visual similar a la imagen principal.
- [ ] Siluetas diferenciadas, placa de nombre sobresaliente y vida con contorno escalonado; no una cuadrícula de cajas iguales con esquinas cortadas.
- [ ] En cambios solo de HUD, fondo, personajes e iconos permanecen intactos.
- [ ] HP/recursos/acciones conectados al estado y sin valores de muestra en producción.
- [ ] Texto legible y navegación funcional con los dispositivos soportados por el proyecto.
- [ ] Captura comparativa final y lista explícita de assets pendientes, si los hay.

## Entrega del agente

Entregar cambios implementados, screenshots de antes/después (o estado actual versus referencia), comandos de validación y lista breve de diferencias pendientes. Si una limitación de assets impide fidelidad, reportarla en vez de inventar un personaje o elemento.

Separar la validación funcional de la aprobación visual: pasar tests no prueba fidelidad artística. Revisar capturas de escritorio y ventana estrecha, incluidos desbordes de los adornos. Si se trabaja en WSL, no entregar únicamente enlaces `file:///` con rutas Linux: proporcionar la ruta de Windows `\\wsl.localhost\<distribución>\...` usando la distribución detectada, o adjuntar la imagen mediante un mecanismo visible en el cliente. No copiar archivos a Windows sin autorización.

## Ubicación en este repositorio

- HUD y estilos: `web/index.html`, `web/style.css`, `web/main.ts`
- Escena Phaser del campo de batalla: `web/BattleScene.ts`, `web/layout.ts`
- Retratos e iconos: `web/portraits.ts`, `web/icons.ts`
- Estado de presentación: `src/presentation/battleSession.ts`
- Datos de contenido y combate: `data/`, `src/content/`, `src/combat/`
- Tests: `tests/` (vitest) y Playwright (`npm run test:browser`)

## Referencias de personajes en este repositorio

Las hojas oficiales viven en `context/referencias/`; este skill las indexa en `references/README.md`. Ver ahí la prioridad vigente antes de usar cualquier imagen.

El mockup de referencia está en `references/ui-combate-objetivo.png` (1420×807) y es la imagen a comparar en la validación visual.
