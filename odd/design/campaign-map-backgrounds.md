# Fondos del mapa de campaña — prompts para generación de imágenes

Objetivo: generar **19 imágenes de fondo** para el mapa de nodos de la campaña
(`web/campaign/`), reemplazando la cartografía SVG genérica actual por terreno
propio de cada lugar.

- **4 fondos de capítulo** (vista de capítulo / *Chapter map*): uno por capítulo, `c1`–`c4`.
- **15 fondos de stage** (vista de ruta / *Stage route*): uno por stage, `c1.s1`–`c4.s3`,
  incluidos `c3.s3a` y `c3.s3b`.
- Si falta una imagen, se conserva el SVG genérico de respaldo.

> Los prompts están en inglés porque los modelos de imagen rinden mejor así.
> Copiá un bloque por vez en tu IA generadora. La explicación y los archivos son en español.

## Especificación común para las 19 imágenes

| Campo | Valor |
| --- | --- |
| Formato | PNG, sin transparencia (opaca) |
| Relación | Panorámica ancha ~3:1 (recomendado 3072×1024; mínimo 1920×640) |
| Uso | Fondo completo de `.map-chart`, detrás de los caminos punteados y los nodos |
| Estilo | Pixel art de fantasía oscura, pintado a mano, vista elevada en tres cuartos |
| Paleta | Terreno `#343035`, montañas `#4b4550`, bosque `#203e38`, río `#4e6670`, acentos cobre `#bca07a`, luz baja y bruma sutil |
| Composición | Recorrido horizontal izquierda → derecha; contenido importante entre el 10 % y el 90 % del ancho; bordes exteriores de bajo detalle (pueden recortarse) |
| Franja central | Mantener la banda media horizontal **calma y de bajo contraste**: encima se dibujan la ruta punteada y los nodos |
| Prohibido | Personajes, criaturas, texto, letras, números, iconos, sellos, HUD, marcos, cuadrícula, brújula, marcadores de mapa |
| Nombre final | `web/assets/campaign-map/<id>.png` (ej. `c1.png`, `c1.s1.png`, `c3.s3a.png`) |

**Bloque de estilo base** (ya va repetido dentro de cada prompt):

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map,
elevated three-quarter view of the landscape, horizontal left-to-right composition.
Muted dark palette: charcoal brown ground #343035, slate-violet hills #4b4550,
deep teal forest #203e38, dusty blue water #4e6670, warm copper accents #bca07a,
low ambient light, subtle atmospheric haze. Crisp 16-bit pixel art with a hand-painted
look and soft depth; cohesive with Darkest Dungeon and classic D&D cartography.
Keep the middle horizontal band calmer and lower-contrast so a route line and node
markers can be overlaid on top. No characters, no creatures, no text, no letters,
no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map
pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

**Negativo sugerido:**

```
text, letters, numbers, watermark, logo, UI, HUD, frame, border, grid, compass,
map pins, characters, creatures, monsters, photorealism, 3D render, oversaturated,
bright colors, blurred
```

---

## Fondos de capítulo (vista de capítulo)

### c1 — Capítulo 1 — Goblin Arrows (`c1.png`)

Bosque y colinas del Triboar Trail, camino de tierra serpenteante, un peñasco con boca de
cueva oscura hacia la derecha. Prefigura la emboscada y el escondite Cragmaw.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a forested frontier landscape along the Triboar Trail. Rolled charcoal-brown ground #343035 with a dirt road winding left to right, scattered dark-teal pine trees #203e38, low slate-violet hills #4b4550 in the distance, a thin dusty blue stream #4e6670, and a rocky outcrop on the right with a dark cave mouth hinting at a goblin hideout. Elevated three-quarter view, horizontal left-to-right composition. Muted palette with warm copper accents #bca07a, low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c2 — Capítulo 2 — Phandalin (`c2.png`)

Aldea fronteriza de Phandalin: casas de madera y piedra, taberna, plaza, granja y, sobre una
colina a la derecha, la mansión Tresendar en ruinas. Montañas de la Espada al fondo.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a small frontier village in a hilly valley. Timber-and-stone houses with steep roofs, a tavern and a modest town square, fenced fields, a dirt road crossing left to right, and a ruined stone manor with a broken tower on a low hill toward the right. Slate-violet mountains #4b4550 on the horizon, charcoal-brown ground #343035, deep teal trees #203e38, a dusty blue brook #4e6670. Elevated three-quarter view, horizontal left-to-right composition. Muted palette with warm copper accents #bca07a and a few soft window lights, low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c3 — Capítulo 3 — The Spider's Web (`c3.png`)

Región de Neverwinter Wood: bosque oscuro y denso, ruinas de piedra de un castillo en el
centro, un pueblo quemado con torre rota a un lado, un cerro rocoso con campamento de
saqueadores al otro, y un sendero de montaña hacia una mina lejana.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a dark woodland region at the edge of Neverwinter Wood. Dense deep-teal forest #203e38, a crumbling grey stone castle ruin half-hidden among trees near the center, a burnt ruined village with a broken tower and dead ash-grey trees on one side, a rocky tor with a small raider camp on the other, and a narrow trail climbing toward distant mountains with a mine entrance on the horizon. Charcoal-brown ground #343035, slate-violet hills #4b4550, a dusty blue river #4e6670, faint ember-orange and warm copper accents #bca07a. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c4 — Capítulo 4 — Wave Echo Cave (`c4.png`)

Montaña de la mina Wave Echo Cave: frente rocoso con boca de mina, andamiaje y vagonetas de
madera, un campamento de mineros y un resplandor azulado que sale de la cueva.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a rugged mountain mining site. A slate-violet rock face #4b4550 with a timber-framed mine entrance, wooden headframe, rails and a couple of ore carts, a small abandoned miners' camp with tents and crates, pine trees #203e38 scattered on the slopes, and a faint cold blue glow spilling from the tunnel mouth. Charcoal-brown ground #343035, a dusty blue mountain stream #4e6670, warm copper accents #bca07a from lanterns. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

---

## Fondos de stage (vista de ruta del stage)

### c1.s1 — La emboscada del camino (`c1.s1.png`)

Tramo de camino de tierra en el bosque, árboles a ambos lados, un carro volcado a un costado
y el claro donde ocurre la emboscada.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a forest dirt road seen as a stage route. A winding ochre-brown road running left to right across charcoal ground #343035, dense dark-teal pines #203e38 lining both sides, underbrush and roots, an overturned wooden cart and scattered crates on the shoulder, a low grassy clearing in the middle. Slate-violet hills #4b4550 in the background, dusty blue stream #4e6670 far left. Elevated three-quarter view, horizontal left-to-right composition. Muted palette with warm copper accents #bca07a, low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c1.s2 — Stage 2 — sendero y refuerzos (`c1.s2.png`)

Sendero cerrado en S entre rocas y bosque, con un arroyo y un pequeño saliente rocoso; más
tenso y vertical que el camino anterior.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a narrow forest trail winding between rocky slopes. A packed-earth path curving left to right through charcoal ground #343035, mossy boulders and exposed rock ledges, dense deep-teal pines #203e38 crowding the edges, a thin dusty blue stream #4e6670 crossing the trail, and a hint of a dark cave hill in the distance. Slate-violet rock faces #4b4550. Elevated three-quarter view, horizontal left-to-right composition. Muted palette with warm copper accents #bca07a, low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c1.s3 — El escondite Cragmaw (`c1.s3.png`)

Interior de cueva: galería amplia con estalagmitas, pasarelas y escalones de roca, un arroyo
subterráneo y un paso elevado con luz de fogata al fondo.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a goblin cave hideout interior. A wide cavern hall with charcoal-brown stone floor #343035, slate-violet rock walls #4b4550, stalagmites and hanging stalactites, rough stone ledges and steps rising to a higher passage, a dark dusty blue underground stream #4e6670, scattered crates and crude wooden barricades, warm ember-orange glow from a campfire deeper in the cave. Elevated three-quarter view, horizontal left-to-right composition. Muted palette with warm copper accents #bca07a, low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c2.s1 — Bienvenidos a Phandalin (`c2.s1.png`)

Calle principal del pueblo: casas de madera y piedra, cartel de taberna, plaza de tierra,
pozo y huertas; ambiente de pueblo fronterizo.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: the main street of a small frontier village. Timber-and-stone houses with steep shingled roofs lining a wide dirt street running left to right, a wooden tavern sign and trough, a stone well in a modest square, wooden fences and vegetable plots, a cart parked by a house. Charcoal-brown ground #343035, deep teal trees #203e38, slate-violet hills #4b4550 behind the rooftops, warm copper accents #bca07a from lanterns and windows. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c2.s2 — Los matones de la Marca Roja (`c2.s2.png`)

Callejones del pueblo por detrás de las casas: pasadizos entre muros de madera, un depósito
con cajas y barriles, puertas cerradas y una taberna al fondo.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: the back alleys of a frontier village. Narrow passages between timber-and-stone building walls, stacked crates and barrels beside a warehouse, shuttered doors and low fences, a back entrance to a tavern with a dim lantern, puddles on charcoal-brown cobbles #343035, slate-violet roofs #4b4550, deep teal weeds and a bare tree #203e38, warm copper light #bca07a from a few windows. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c2.s3 — La mansión Tresendar (`c2.s3.png`)

Mansión en ruinas y sótanos: fachada derruida con columnas, escaleras que bajan a un sótano
de piedra, pasillos con arcos y puertas de madera.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a ruined manor and its cellars. A crumbling stone manor with broken columns and a collapsed roof on a low hill, wide steps descending into a shadowy stone cellar, arched corridors and heavy wooden doors below, rubble and roots breaking through the walls. Charcoal-brown floor #343035, slate-violet stonework #4b4550, deep teal ivy and shrubs #203e38, dusty blue water seeping in the lower passage #4e6670, warm copper accents #bca07a from a hanging lantern. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c2.s4 — Glasstaff (`c2.s4.png`)

Cámara del mago en el sótano: escritorio con libros y velas, estanterías, alfombra gastada,
un pequeño laboratorio de alquimia y un resplandor violeta mágico.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: the hidden study of a wizard in an underground chamber. A stone room with a heavy desk and scattered books and scrolls, tall bookshelves, a worn patterned rug, alchemy glassware and candles on a side table, a dark archway leading deeper, faint violet magical glow and warm copper candlelight #bca07a. Slate-violet walls #4b4550, charcoal-brown flagstones #343035, dusty blue shadowed corners #4e6670. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c3.s1 — Tras el rastro de Gundren (`c3.s1.png`)

Camino que sale de Phandalin hacia el bosque: huellas y marcas de carro, lindero de árboles
altos, un puente de madera sobre un arroyo y el bosque cerrándose al fondo.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a road leaving a frontier village and entering a dark forest. A dirt road running left to right through charcoal ground #343035, cart ruts and fresh footprints in the mud, a weathered wooden bridge over a dusty blue stream #4e6670, tall deep-teal pines #203e38 closing in toward the right, distant slate-violet hills #4b4550, a broken wooden signpost (no text). Warm copper accents #bca07a in the low light, subtle haze. Elevated three-quarter view, horizontal left-to-right composition. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c3.s2 — El Castillo Cragmaw (`c3.s2.png`)

Castillo en ruinas invadido por el bosque: muros de piedra derrumbados, patio interior,
salón con pilares, escalinata y pasadizos oscuros.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a ruined forest castle interior and courtyard. Crumbling grey stone walls and broken towers half-covered in ivy, an open courtyard with a cracked flagstone floor, a great hall with rows of squat pillars and a broken stone stair, dark doorways leading to side chambers, tree roots and deep-teal vines #203e38 creeping through the masonry. Charcoal-brown stone #343035, slate-violet shadows #4b4550, warm copper #bca07a from a few guttering torches, subtle haze. Elevated three-quarter view, horizontal left-to-right composition. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c3.s3a — Thundertree (`c3.s3a.png`)

Pueblo abandonado y quemado: casas en ruinas cubiertas de ceniza, árboles muertos, una torre
de piedra rota y un halo verdoso tenue entre la bruma.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: an abandoned burnt village in a dark forest. Collapsed timber houses reduced to blackened frames, ash-grey ground and dead leafless trees, a broken stone tower on a rise, a dusty blue shallow stream #4e6670, pale eerie greenish mist drifting between the ruins, slate-violet hills #4b4550 behind. Charcoal-brown ground #343035, faint warm copper #bca07a on one surviving lantern. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, heavy subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c3.s3b — Wyvern Tor (`c3.s3b.png`)

Cerro rocoso de saqueadores: campamento con hogueras entre peñascos, tiendas y empalizadas
rústicas, boca de cueva lateral y sendero de montaña.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a rocky hill hideout of raiders. Jagged slate-violet crags #4b4550 and charcoal-brown ground #343035, a rough camp with hide tents, crude wooden palisades and two small campfires, a dark cave mouth in the rock wall, a narrow dirt trail climbing across the middle, scattered pine trees #203e38 and a dusty blue stream #4e6670 in the valley below. Warm copper accents #bca07a, low ambient light, subtle haze. Elevated three-quarter view, horizontal left-to-right composition. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c3.s4 — El camino a la mina (`c3.s4.png`)

Sendero de montaña hacia Wave Echo Cave: peñascos a ambos lados, un puente o vado sobre un
arroyo, la boca de la mina asomando a lo lejos entre las montañas.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a mountain trail leading to a distant mine. A rocky dirt path crossing left to right between slate-violet cliffs #4b4550, charcoal-brown ground #343035, a small wooden bridge over a dusty blue mountain creek #4e6670, sparse deep-teal pines #203e38, and the dark opening of a mine entrance with wooden supports visible far ahead on the right. Warm copper accents #bca07a from a wayside lantern, low ambient light, subtle haze. Elevated three-quarter view, horizontal left-to-right composition. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c4.s1 — Los túneles olvidados (`c4.s1.png`)

Galerías de extracción: túnel de mina con vigas de madera, vías y vagonetas, un campamento
minero abandonado, escaleras y un pozo, con luz fría entrando por una grieta.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: the upper galleries of an old mine. A wide tunnel with timber support beams, iron rails and ore carts, a small abandoned miners' camp with crates and a cold fire pit, stone steps down to a lower gallery, a shaft opening with pale cold light, charcoal-brown floor #343035, slate-violet rock walls #4b4550, a dusty blue underground stream #4e6670, warm copper #bca07a from a single lantern. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c4.s2 — Las profundidades de la mina (`c4.s2.png`)

Niveles profundos: barracones de piedra, una fundición con resplandor naranja, celdas y
pasillos, el arroyo subterráneo cayendo en cascada entre la roca.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: the deep levels of a mine. Rough stone barracks with bunk frames and crates, a stone foundry with a glowing orange furnace and anvil, iron grates and barred doors along a corridor, a dusty blue underground stream #4e6670 tumbling over rocks, deep charcoal-brown ground #343035, slate-violet cavern walls #4b4550, warm orange and copper #bca07a glow from the forge, low ambient light, subtle haze. Elevated three-quarter view, horizontal left-to-right composition. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

### c4.s3 — La Araña Negra (`c4.s3.png`)

Templo de Dumathoin en la caverna final: gran sala con columnas enanas, grietas de lava o
forja azulada, telarañas gigantes entre estalagmitas y un altar de piedra.

```
Wide panoramic dark-fantasy pixel-art background for a tabletop campaign node map: a massive underground temple cavern. A great stone hall with squat dwarven pillars and a cracked altar, giant pale spiderwebs strung between stalagmites and broken statues, a faint arcane blue-green glow from a stone forge crack, deep charcoal-brown floor #343035, slate-violet cavern walls #4b4550, dusty blue pools #4e6670, sparse warm copper #bca07a embers. Elevated three-quarter view, horizontal left-to-right composition. Low ambient light, subtle haze. Crisp 16-bit pixel art, hand-painted look, soft depth, Darkest Dungeon / classic D&D cartography. Keep the middle horizontal band calmer and lower-contrast so a route line and node markers can be overlaid. No characters, no creatures, no text, no letters, no numbers, no icons, no UI, no HUD, no frame, no border, no grid, no compass, no map pins, no watermark, no logo. 3:1 aspect ratio, 3072x1024.
```

---

## Lista de archivos a entregar

| Archivo | Vista | Lugar |
| --- | --- | --- |
| `c1.png` | Capítulo | Goblin Arrows — bosque del Triboar Trail |
| `c2.png` | Capítulo | Phandalin y la mansión Tresendar |
| `c3.png` | Capítulo | Neverwinter Wood, castillo, Thundertree, Wyvern Tor |
| `c4.png` | Capítulo | Wave Echo Cave exterior |
| `c1.s1.png` | Ruta | La emboscada del camino |
| `c1.s2.png` | Ruta | Sendero y refuerzos |
| `c1.s3.png` | Ruta | Escondite Cragmaw |
| `c2.s1.png` | Ruta | Bienvenidos a Phandalin |
| `c2.s2.png` | Ruta | Los matones de la Marca Roja |
| `c2.s3.png` | Ruta | La mansión Tresendar |
| `c2.s4.png` | Ruta | Glasstaff |
| `c3.s1.png` | Ruta | Tras el rastro de Gundren |
| `c3.s2.png` | Ruta | El Castillo Cragmaw |
| `c3.s3a.png` | Ruta | Thundertree |
| `c3.s3b.png` | Ruta | Wyvern Tor |
| `c3.s4.png` | Ruta | El camino a la mina |
| `c4.s1.png` | Ruta | Los túneles olvidados |
| `c4.s2.png` | Ruta | Las profundidades de la mina |
| `c4.s3.png` | Ruta | La Araña Negra |

Guardar en `web/assets/campaign-map/` con esos nombres exactos; el id de capítulo/stage
se usa como clave del fondo (sin extensión). Cualquier imagen faltante cae al SVG genérico.
