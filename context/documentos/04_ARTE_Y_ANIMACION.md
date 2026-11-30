# Dirección visual, arte IA y animación

## Estilo aprobado como dirección

**Pixel art 2D más detallado que el primer Discord Survivors**, caricaturesco y reconocible, en lugar de adoptar la pintura oscura de *Darkest Dungeon*. En el combate táctico isométrico, sprites compactos y legibles sobre la casilla, con siluetas fuertes, estados claros y equipamiento de D&D. UI de pergamino/dark fantasy, violetas, bronces y contrastes cálidos en las hojas recientes; el UI todavía puede cambiar.

**Regla de oro:** personajes reconocibles antes que fidelidad anatómica a una raza. Por ejemplo, El Negro conserva su cara humana deliberadamente mientras luce patas y plumaje kenku; Papasito mantiene su cara real pero con ojos aasimar.

## Prioridad de referencias (más importante primero)

1. **Correcciones explícitas del usuario** hechas después de cada imagen.
2. **Fotos reales** para identidad, proporciones, pelo, expresión y contextura.
3. **Pixel art del primer juego** para rasgos icónicos, colores y coherencia.
4. **Imagen de ficha D&D original del usuario** para raza, armadura y concepto fantástico.
5. **Hoja DS2 generada** para composición, accesorios, efectos, UI, puesta en escena y poses. **Puede contener errores**.

## Por qué las hojas generadas NO son spritesheets finales

Sus cuadros no tienen tamaño ni pivote uniforme, los frames no mantienen necesariamente la anatomía ni la pose, y los fondos/textos están integrados en el mismo PNG. Nunca cargar una hoja completa como si fuera un atlas con celdas regulares sin un proceso de separación/redibujo y validación.

## Pipeline recomendado para producción con IA

1. Definir **ficha maestra** del personaje con foto, sprite DS1, ficha D&D y lista de rasgos bloqueados.
2. Generar/editar **un sprite base de combate aislado**, cuerpo completo, vista 3/4 uniforme, fondo transparente, mismo canvas/pivote y misma línea de pies.
3. Aprobar tamaño, silueta, paleta, pose neutral y perspectiva en una pantalla de combate real.
4. Generar únicamente las poses necesarias: `idle`, `prepare`, `attack`, `hit`, `dead`; algunas podrán ser el sprite base más desplazamientos/tweens.
5. Añadir efectos **por separado**: proyectiles, slash, auras, destellos, partículas, sacudida de cámara, números de daño y audio.
6. Alinear todos los frames a un **mismo punto de pies** y respetar la escala; conservar bordes pixelados (`nearest` / sin suavizado).
7. Crear retratos expresivos separados: normal, hablando, riéndose, enojado, sorprendido, etc.
8. Generar fondos con 2–4 capas según necesidad para parallax ligero y variaciones de iluminación.
9. Validar en tamaño de juego: el sprite debe ser legible en pantalla real, no solo ampliado.
10. Integrar nombres de asset, metadata, pivotes y validación automatizada.

## Tamaños / formatos propuestos, no cerrados

- **Formato:** PNG RGBA con transparencia para sprites; fondos PNG/WebP según plataforma; no escalar imágenes a mano con filtrado borroso.
- **Juego:** 16:9 adaptable; la resolución interna exacta se decidirá con un prototipo. Escalado pixelado sin interpolación para assets pixel art.
- **Sprite:** reposo y ataque en lienzo uniforme; pivot de pies estable.
- **Retratos:** formato vertical/mediano, versión neutral más expresiones.
- **UI:** números, badges y fuentes compatibles con tamaños pequeños; no incrustar textos permanentes en imágenes traducibles.

## Animación por efectos (apta para Phaser)

- Cuerpo a cuerpo: anticipar → 0.1–0.3 s de avance → efecto/impacto → hit freeze breve → regresar.
- Rango: preparar → proyectil/arco de magia → impacto → retorno.
- Defender: guardia/escudo con pulso o aura.
- Daño: flash, pequeño empuje, número, cambio facial; no alterar el HP solamente al terminar animación.
- Muerte: caída/desvanecimiento + señal de ficha perdida. **La muerte debe estar registrada lógicamente antes de que se cargue otra escena**.
- Ritmo y duraciones son sugerencias para prototipo, no diseño fijado.

## Continuidad / prohibiciones

- No adelgazar a El Negro, exagerar su barba ni ponerle mirada hacia arriba o pose de campeón superatlético.
- No cambiar a Papasito por un rubio genérico de fantasía; tampoco olvidar sus ojos blancos y que es bardo.
- No vestir a Papafrita tan cubierto de armadura que deje de ser «enano bostero».
- No hacer que Jhony parezca un bárbaro irreconocible; conservar su estilo y piercings.
- Evitar símbolos/composiciones sacadas directamente de la UI de *Darkest Dungeon*; inspirarse, no copiar diseños propietarios.
