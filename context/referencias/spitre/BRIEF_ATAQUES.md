# Discord Survivors 2 — Brief de sprites de ataques (efectos de habilidad)

Documento para el/la artista que crea las hojas de sprites de los **efectos** de los ataques:
proyectiles, rayos, ondas expansivas y curas a distancia. Complementa a
`BRIEF_ANIMACIONES_RANGED_Y_CAST.md` (poses del cuerpo del personaje) y a
`enemies/BRIEF_ENEMIGOS_FALTANTES.md` (hojas de personajes).

> **Esto NO es la animación del cuerpo.** Acá se dibuja solo el efecto que se forma en el lanzador,
> viaja y estalla en el objetivo. La pose de disparo/casteo del personaje va en su propia hoja
> (`ranged` / `cast`, ver `BRIEF_ANIMACIONES_RANGED_Y_CAST.md`).

Referencia visual ya aprobada: `web/assets/sprites/abilities/ranged-generic/`
(`sheet.png` + `map.json`), copia en
`context/referencias/spitre/abilities/ranged-generic/web/assets/sprites/abilities/ranged-generic/`.
Es una estrella azul de energía que se carga, vuela como cometa y estalla. Las hojas nuevas siguen
ese mismo formato y calidad, cambiando forma, color y motivo por habilidad.

## Tamaño y formato (obligatorio)

| Dato | Valor |
| --- | --- |
| Cuadro (frame) | **362 × 362 px** |
| Grilla | **4 columnas × 3 filas** = 12 cuadros |
| Lienzo total (`sheet.png`) | **1448 × 1086 px** |
| Pivote / ancla | Centro del cuadro: `anchorPixels: { "x": 181, "y": 181 }` |
| Formato | PNG RGBA, fondo transparente |
| Dirección de diseño | El efecto se dibuja mirando a la **derecha (+X)**; el juego rota la hoja hacia el objetivo (ángulo lanzador → objetivo) |
| Escala en juego | Se dibuja a **0,55 × cámara** (≈ 199 × 199 px en pantalla con cámara 1,0), con suavizado activado |

El cuadro de 362 × 362 no se llena entero: el efecto debe quedar **centrado** y entrar con margen
transparente (en la hoja genérica la estrella ocupa entre ~90 y ~340 px según el cuadro). El centro
del cuadro es el punto del efecto: en `travel` el centro del cuadro viaja hasta el objetivo, así que
el proyectil debe estar centrado ahí (la estela puede quedar detrás, a la izquierda, dentro del
cuadro).

### Estados (filas de la hoja)

| Estado | Fila | Índices | Cuadros | Cuándo se juega en el juego |
| --- | ---: | --- | ---: | --- |
| `windup` | 0 | 0, 1, 2, 3 | 4 | 0–20 % del efecto (≈ 180 ms): el efecto se forma en el lanzador |
| `travel` | 1 | 4, 5, 6, 7 | 4 | 20–85 % (≈ 585 ms): viaja del lanzador al objetivo |
| `impact` | 2 | 8, 9, 10, 11 | 4 | 85–100 % (≈ 135 ms): estalla en el objetivo |

Duración total en juego: **900 ms** (a velocidad normal). Los 4 cuadros de cada estado se reparten
parejos dentro de su tramo. El estado `impact` se dibuja sobre la casilla objetivo; `windup`, sobre
la casilla del lanzador. No hay hoja trasera para efectos.

### `map.json` de cada hoja

```json
{
  "frameWidth": 362,
  "frameHeight": 362,
  "columns": 4,
  "rows": 3,
  "anchorPixels": { "x": 181, "y": 181 },
  "animations": {
    "windup": { "row": 0, "frames": 4, "indices": [0, 1, 2, 3] },
    "travel": { "row": 1, "frames": 4, "indices": [4, 5, 6, 7] },
    "impact": { "row": 2, "frames": 4, "indices": [8, 9, 10, 11] }
  }
}
```

### Cómo se conecta

- Carpeta sugerida: `web/assets/sprites/abilities/<id-de-habilidad>/` con `sheet.png` + `map.json`
  (por ejemplo `abilities/bow-shot`).
- En `data/combat/abilities.json`, la habilidad referencia la hoja con
  `"sprite": { "sheet": "abilities/<id-de-habilidad>", "states": ["windup", "travel", "impact"] }`.
- Mientras una habilidad no tenga hoja propia cae al efecto procedural de respaldo: no se rompe
  nada y se puede entregar hoja por hoja. La hoja `abilities/ranged-generic` queda como referencia.
- Cuidado con `indices` en `map.json`: `travel` debe usar 4–7 e `impact` 8–11. Si se copian
  0–3 en las tres animaciones, el juego dibuja la fila de `windup` en todos los estados.

## Qué se dibuja hoy (estado del motor)

| Grupo | Cantidad | ¿Usa la hoja hoy? | Efecto actual |
| --- | ---: | --- | --- |
| Rango, 1 casilla, daño | 25 | **Sí** (canal `sheet`) | Hoja propia `abilities/<id>` |
| Rango, área, daño | 11 | **Sí** (canal `sheet`, reemplaza al `burst`) | Hoja propia `abilities/<id>` |
| Rango, 1 casilla, cura | 3 | **Sí** (canal `sheet` + destello de cura) | Hoja propia `abilities/<id>` |
| Rango, área, cura | 4 | **Sí** (canal `sheet` + destello de cura) | Hoja propia `abilities/<id>` |
| Cuerpo a cuerpo | 39 | No | Efecto `slash` procedural (arco de golpe) |

Las 43 habilidades de las primeras cuatro filas ya declaran `sprite` en `abilities.json` y tienen su
hoja en `web/assets/sprites/abilities/<id>/`; están especificadas abajo. Si una habilidad no tiene
hoja, el motor mantiene el efecto procedural de respaldo (`burst` / `heal` / `slash`). Los 39 ataques
cuerpo a cuerpo no llevan hoja de efecto y figuran al final como inventario.

---

## Héroes

Las descripciones son el texto exacto de `data/combat/abilities.json`. Los colores son orientativos:
mantener el estilo, contorno y paleta de la hoja del personaje.

### Negro — clip de cuerpo `ranged` (arco)

| ID | Habilidad | Descripción | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `bow-shot` | Flechazo | Dispara sin levantarse del sillón. | Rango 4 · Daño 5 · 1 casilla · enemigo | Punta de flecha que brilla con una línea de arco tensándose → flecha de madera con estela celeste corta → astillas y destello blanco-celeste |
| `negro-lazy` | Me da paja | El esfuerzo justo para el daño máximo. | Rango 5 · Daño 10 · 1 casilla · enemigo | Chispa mínima y perezosa, un aro flojo → proyectil fino y recto casi sin estela → destello chico y seco |
| `negro-drift` | Joystick con drift | El stick se mueve solo; el tiro también. | Rango 4 · Daño 6 · 1 casilla · enemigo · `prone` 1 turno | Punta de flecha que se bambolea con la mira torcida → flecha en zigzag con estela celeste serpenteante → anillo bajo de polvo que hace tropezar |
| `negro-otaku` | Modo Otaku | Se conecta con su poder interior y con el wifi del vecino. | Rango 5 · Daño 13 · 1 casilla · enemigo | Esfera oscura con tres arcos tipo señal wifi abriéndose alrededor → cometa violeta-celeste con arcos de señal y chispas → estrella con anillos concéntricos de señal |
| `negro-vulture` | El buitre | Espera el error, lo marca y después cobra. | Rango 5 · Daño 9 · cruz de 5 · enemigo | Marca/pluma oscura que gira y se enciende con borde carmesí → pluma negra en arco con estela de sombra → círculo de plumas y sombra que estalla en cruz |
| `negro-perfect-shot` | No pienso levantarme | El tiro más fuerte de alguien que no se va a mover. | Rango 6 · Daño 19 · 1 casilla · enemigo | Punto blanco-dorado que concentra con anillos lentos y línea de mira → flecha recta, larga y muy brillante con líneas de velocidad → destello grande y limpio en estrella |

### Maxi — clip de cuerpo `cast` (magia de pacto)

| ID | Habilidad | Descripción | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `eldritch-blast` | Rayo láser | Es magia de pacto; él la llama rayo láser y suena mejor. | Rango 5 · Daño 7 · 1 casilla · enemigo | Orbe violeta-blanco que se concentra con un aro de energía → bolt magenta-violeta con núcleo blanco y estela → estallido violeta en estrella |
| `maxi-object-study` | Objeto de estudio | Lo examina como un bug que no piensa reportar. | Rango 4 · Daño 10 · 1 casilla · enemigo | Retícula/cursor violeta tipo "inspeccionar" con orbe chico → orbe violeta con anillos de escaneo → estallido cuadrado tipo píxel/debug en violeta |
| `maxi-involuntary-response` | Respuesta involuntaria | La entidad contesta antes de que termine la pregunta. | Rango 3 · Daño 8 · 1 casilla · enemigo · `stunned` 1 turno | Pulso oscuro con forma de ojo/tentáculo que se abre (la entidad) → rayo quebrado violeta-blanco con chispas → flash filoso con anillo de estática |
| `maxi-is-this-real` | ¿Esto es real? | Una ilusión tan buena que hasta el mapa duda. | Rango 4 · Daño 10 · cruz de 5 · enemigo | Orbe violeta-rosa que parpadea con cuadraditos (glitch) → onda que se expande con píxeles desfasados → onda expansiva violeta-rosa con parpadeo y cuadrados |
| `maxi-survival-instinct` | Instinto de supervivencia | El primer instinto de un autognomo: no apagarse. | Rango 5 · Daño 19 · 1 casilla · enemigo | Núcleo blanco-azul que "arranca" como una luz que se prende → cometa violeta-blanco muy intenso con chispas → flash grande con anillos |

### Papasito — clip de cuerpo `cast` (bardo; daño y cura)

| ID | Habilidad | Descripción | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `papasito-shut-up` | ¡Callate la boca! | El insulto más educado del reino. | Rango 4 · Daño 5 · 1 casilla · enemigo | Bocanada de sonido dorado-verdosa desde la mano → onda sonora / globo de diálogo chico que avanza → doble aro de sonido dorado |
| `papasito-uuuuy` | ¡UUUUYYYY, HIJO DE PUTA! | Se le acabó la paciencia paraguaya. | Rango 3 · Daño 7 · 1 casilla · enemigo · `stunned` 1 turno | Pulso naranja-rojo de enojo → onda de grito dentada naranja-amarilla → estallido con signos de "!" y chispas |
| `papasito-fake` | Paraguayo trucho | No habla guaraní, pero la ilusión cuela igual. | Rango 4 · Daño 12 · 1 casilla · enemigo | Orbe rosa-magenta con brillo de espejismo → cometa rosa-violeta con destellos → estallido rosa con estrellita/antifaz |
| `papasito-chipa` | Chipá calentito | Cura con chipá recién hecho y una sonrisa. | Rango 3 · Cura 10 · 1 casilla · aliado | Chispa dorada cálida con migas → orbe dorado tipo chipá con migas → resplandor dorado-verde suave con un plus |
| `papasito-song` | Serenata paraguaya | Cura en ronda; el volumen hace el resto. | Rango 3 · Cura 8 · cruz de 5 · aliado | Notas musicales doradas que se forman → aro de notas y luz que se expande → aro dorado suave sobre el área |
| `papasito-feast` | Sopa paraguaya | El plato más contundente del inventario. | Rango 4 · Cura 15 · cruz de 5 · aliado | Resplandor naranja-dorado con vapor → ola cálida con vapor y notas → aro dorado grande sobre el área |

### Warrior — clip de cuerpo `cast` (druida de esporas; daño y cura)

| ID | Habilidad | Descripción | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `warrior-spores` | Esporas | Un estornudo del bosque. | Rango 3 · Daño 5 · 1 casilla · enemigo | Puff de esporas verde-amarillas → nube chica de esporas a la deriva → poof de esporas |
| `warrior-smoke` | Humo jujeño | Cubre la zona con humo y una calma sospechosa. | Rango 3 · Daño 4 · cruz de 5 · enemigo · `poisoned` 2 por turno × 2 turnos | Humo verde-oliva que se junta → nube espesa verde-marrón → aro de humo que se queda en el área |
| `warrior-understood` | Entiendo | Dijo que sí. Igual se lanzó. | Rango 3 · Daño 7 · cruz de 5 · enemigo · `prone` 1 turno | Remolino verde-marrón con raíces → ola horizontal de raíces y viento → estallido de raíces y polvo que baja |
| `warrior-mushrooms` | Hongos mágicos | Cura, alimenta y deja una charla interesante. | Rango 4 · Cura 13 · 1 casilla · aliado | Brillo verde-dorado de hongo → orbe de esporas dorado-verde → floración verde-dorada con un plus |
| `warrior-pachamama` | Bendición de la Pachamama | La tierra devuelve un poco de lo que le sacaron. | Rango 4 · Cura 10 · cruz de 5 · aliado | Resplandor verde-tierra → ola verde-dorada con hojas → aro verde suave sobre el área |
| `warrior-circle` | Círculo de las Esporas | El círculo cura; el humo hace el resto. | Rango 4 · Cura 18 · cruz de 5 · aliado | Aro de sombreros de hongo y esporas → círculo de esporas que se expande → aro verde-dorado grande en capas |

### Papafrita — clip de cuerpo `cast` (grito/onda)

| ID | Habilidad | Descripción | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `papafrita-podcast` | Podcast infinito | Un episodio de tres horas, pero en onda expansiva. | Rango 2 · Daño 6 · cruz de 5 · enemigo | Remolino naranja-rojo tipo bocina/grito → arco de onda expansiva naranja → anillo con ondas de sonido |

### Solago — clip de cuerpo `cast` (bendición)

| ID | Habilidad | Descripción | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `solago-protection` | Por la jermu | Se planta adelante, aunque en su casa no le hagan caso. | Rango 2 · Cura 16 · 1 casilla · aliado | Sigilo/escudo dorado que se dibuja → pulso dorado de protección → estallido cálido dorado con un plus |

---

## Enemigos (solo frente)

Las habilidades de enemigo no tienen `description` en el JSON, por eso la columna queda en "—".

### Proyectil / rayo (1 casilla)

| ID | Habilidad | Quién lo usa | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `arcane-bolt` | Proyectil arcano | Mago, Glasstaff, Cultista | Rango 4 · Daño 7 · 1 casilla · enemigo | Orbe azul-violeta que se concentra → cometa azul-violeta con estela → estrella azul-violeta |
| `web-shot` | Telaraña | Araña gigante, Araña gigante de la mina | Rango 4 · Daño 3 · 1 casilla · enemigo · `stunned` 1 turno | Bola de hilo blanco que se enrolla → ovillo blanco con hilo → red/plasta de telaraña que se abre |
| `life-drain` | Drenaje vital | Wraith, Mormesk | Rango 2 · Daño 10 · 1 casilla · enemigo | Jirón oscuro verde-violeta con partículas que entran → estela oscura con partículas que tira hacia atrás → estallido oscuro con espiral que drena |
| `poison-spit` | Escupitajo venenoso | Araña gigante de la mina | Rango 3 · Daño 6 · 1 casilla · enemigo · `poisoned` 3 por turno × 2 turnos | Gota verde venenosa que se forma → globo verde con chispas → salpicadura verde ácida |
| `veteran-shot` | Flechazo veterano | Goblin veterano, Mercenario, Esqueleto arquero | Rango 5 · Daño 8 · 1 casilla · enemigo | Punta de flecha gris-acero con tensión → flecha pesada con estela gris-rojiza → estallido seco con astillas |
| `nothic-gaze` | Mirada corruptora | Nothic | Rango 4 · Daño 12 · 1 casilla · enemigo · `poisoned` 2 por turno × 2 turnos | Ojo verde que se abre y brilla → rayo verde enfermizo con motivo de ojo → estallido verde con anillo corrupto |
| `glasstaff-blast` | Descarga de Glasstaff | Glasstaff | Rango 5 · Daño 13 · 1 casilla · enemigo | Cristal azul-violeta que se carga → cometa de fragmento azul-violeta → estallido de esquirlas azules |
| `mormesk-curse` | Maldición de Mormesk | Mormesk | Rango 4 · Daño 12 · 1 casilla · enemigo · `poisoned` 3 por turno × 2 turnos | Orbe necrótico oscuro verde-violeta → cometa oscuro humeante → estallido oscuro con jirones |
| `spectator-ray` | Rayo ocular | Espectador | Rango 5 · Daño 12 · 1 casilla · enemigo | Ojo/pedúnculo que se ilumina (rayo ámbar) → rayo fino ámbar → estallido chico ámbar |
| `spectator-paralysis` | Rayo paralizante | Espectador | Rango 5 · Daño 8 · 1 casilla · enemigo · `stunned` 1 turno | Ojo con brillo amarillo-verdoso → rayo zigzagueante amarillo-verde → estallido con anillos |
| `nezznar-bolt` | Descarga de Nezznar | Nezznar | Rango 5 · Daño 14 · 1 casilla · enemigo | Orbe violeta oscuro con hilos de telaraña → cometa violeta oscuro con hebras → estallido violeta oscuro |
| `spectator-wound` | Rayo hiriente | Espectador | Rango 5 · Daño 17 · 1 casilla · enemigo | Ojo con brillo rojo → rayo rojo filoso → estallido rojo con cortes |

### Área

| ID | Habilidad | Quién lo usa | Mecánica | Sprite: `windup` → `travel` → `impact` |
| --- | --- | --- | --- | --- |
| `arcane-burst` | Explosión arcana | Glasstaff | Rango 4 · Daño 8 · cruz de 5 · enemigo | Resplandor violeta que se junta → círculo arcano que se expande → onda expansiva violeta |
| `acid-splash` | Salpicadura ácida | Gelatina | Rango 2 · Daño 9 · cruz de 5 · enemigo | Masa verde-amarilla que se comprime → arco de gotas ácidas → charco/salpicadura verde-amarilla en el área |
| `fire-burst` | Estallido de fuego | Mago | Rango 4 · Daño 10 · cruz de 5 · enemigo | Brasa naranja que se aviva → bola de fuego con estela → llamarada en aro |
| `dragon-breath` | Aliento venenoso | Venomfang | Rango 4 · Daño 13 · 3×3 de 9 · enemigo · `poisoned` 3 por turno × 2 turnos | Gas verde tóxico que se junta en la boca → cono/ola de gas verde → nube verde densa en el área |
| `nezznar-web` | Red de la Araña Negra | Nezznar | Rango 4 · Daño 6 · cruz de 5 · enemigo · `stunned` 1 turno | Ovillo de red violeta-blanco → red que se despliega → red que cubre el área con aro |
| `nezznar-darkness` | Estallido de sombras | Nezznar | Rango 5 · Daño 16 · cruz de 5 · enemigo | Orbe negro-violeta → ola de sombra con borde violeta → estallido oscuro con borde violeta |

---

## Ataques cuerpo a cuerpo (sin hoja de efecto hoy)

Estos 39 ataques tienen rango 1 y no declaran `sprite`: el motor dibuja un arco de golpe (`slash`)
procedural sobre el objetivo. No necesitan hoja de efecto para el estado actual del juego; se listan
para cerrar el inventario de ataques.

| ID | Habilidad | Uso | Descripción (JSON) |
| --- | --- | --- | --- |
| `weapon-strike` | Golpe | Solago | Un golpe honesto de quien no leyó la build. |
| `dagger-strike` | Daga | Negro | Para cuando el sillón queda lejos. |
| `shield-bash` | Golpe de escudo | Solago | Se tapa la cara; los dientes igual asoman. |
| `pickaxe-strike` | Picazo | Maxi | No es magia, pero el pico abre igual. |
| `maxi-need-touch` | Necesito tocarlo | Maxi | La mano espectral toca primero y pregunta después. |
| `papafrita-axes` | Doble hacha | Papafrita | Una hacha para cada mano y ninguna para pensar. |
| `papafrita-more` | ¿Y sabés qué más? | Papafrita | Empieza a hablar y el enemigo se rinde antes de que termine. |
| `papafrita-no-farm` | ¡NO VINIMOS A FARMEAR! | Papafrita | Lo grita mientras guarda tres ítems en la mochila. |
| `papafrita-berserk` | Modo berserker | Papafrita | Perdió Boca y el mundo se enteró. |
| `papafrita-bonebreaker` | Quebrantahuesos | Papafrita | El apellido no es decorativo. |
| `johnny-fists` | Puñetazos | Johnny | La build más barata: dos manos y una guía. |
| `johnny-stomp` | Pisotón accidental | Johnny | Iba a caminar y se le cruzó el enemigo. |
| `johnny-circle` | ¡ERA UN CÍRCULO! | Johnny | El área es redonda. Él lo va a explicar igual. |
| `johnny-2000` | 2.000 horas al pedo | Johnny | Todo Project Zomboid condensado en un golpe. |
| `johnny-rage` | ¡La concha de tu madre! | Johnny | Se calentó y el enemigo quedó aturdido. |
| `johnny-combo` | Combo de 2.000 horas | Johnny | La guía decía que esto se podía encadenar. |
| `solago-bite` | Mordisco de murganeo | Solago | Yorick se lo enseñó; los dientes ayudan. |
| `solago-devotion` | Devoción a la jermu | Solago | Cura con la fe de quien no tiene voz ni voto en su casa. |
| `solago-smite` | Castigo de la jermu | Solago | El castigo llega con retraso de conexión. |
| `solago-scissors` | La tijera | Solago | La jermu aparece, corta el área y se va. |
| `heavy-strike` | Golpe pesado | Enemigo | — |
| `bite` | Mordida | Enemigo | — |
| `claw` | Garra | Enemigo | — |
| `poison-bite` | Mordida venenosa | Enemigo | — |
| `sweep` | Barrido | Enemigo | — |
| `crushing-blow` | Golpe aplastante | Enemigo | — |
| `necrotic-touch` | Toque necrótico | Enemigo | — |
| `veteran-strike` | Golpe veterano | Enemigo | — |
| `veteran-bite` | Mordida feroz | Enemigo | — |
| `veteran-claw` | Garra feroz | Enemigo | — |
| `pounce` | Embestida | Enemigo | — |
| `blood-bite` | Picadura | Enemigo | — |
| `paralyzing-claw` | Garra paralizante | Enemigo | — |
| `klarg-crush` | Martillazo de Klarg | Enemigo | — |
| `captain-cleave` | Tajo del capitán | Enemigo | — |
| `grol-cleave` | Hachazo de Grol | Enemigo | — |
| `brughor-axe` | Hacha de Brughor | Enemigo | — |
| `dragon-bite` | Mordida de dragón | Enemigo | — |
| `dragon-tail` | Coletazo | Enemigo | — |

---

## Checklist de validación por hoja

- [ ] PNG RGBA transparente de **1448 × 1086 px** (4 columnas × 3 filas de **362 × 362 px**).
- [ ] 12 cuadros: `windup` 0–3, `travel` 4–7, `impact` 8–11.
- [ ] Sin fondo, sombra horneada, texto, UI, marcos ni borde de cuadro.
- [ ] Efecto centrado en el cuadro y mirando a la derecha (+X); en `travel` el proyectil queda
      centrado (la estela puede ir detrás).
- [ ] Nada toca los bordes del cuadro: dejar margen transparente; legible al 55 % de escala.
- [ ] `map.json` con `frameWidth` 362, `frameHeight` 362, `columns` 4, `rows` 3,
      `anchorPixels` {181, 181} y las animaciones `windup` / `travel` / `impact` con sus índices.
- [ ] Carpeta `web/assets/sprites/abilities/<id>/` y, si se activa, `sprite.sheet` en
      `data/combat/abilities.json`.
- [ ] Mientras no exista la hoja propia, la habilidad sigue usando `abilities/ranged-generic`.
