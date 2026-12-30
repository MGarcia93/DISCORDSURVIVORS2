# Discord Survivors 2 — Brief de animaciones de ataque a distancia (`ranged`) y casteo (`cast`)

Documento para el/la artista que crea las hojas de sprites. Acompaña a
`enemies/BRIEF_ENEMIGOS_FALTANTES.md` (formato base, escala y estilo) y agrega lo que falta para
las animaciones de **ataque a distancia** y **casteo**.

En el juego, las acciones se separan en tres canales según la habilidad:

- **Cuerpo a cuerpo** (`tactical.range = 1`) → fila `attack` existente. No se toca.
- **A distancia** (`ranged`): armas de proyectil (arco, flecha, ballesta) y proyectiles naturales
  (telaraña, escupitajo, salpicadura).
- **Casteo** (`cast`): magia, rayos, aliento, canalización y curaciones/apoyo a distancia.

**Estado (2026-12-29):** las siete hojas de héroe (frente y espalda) ya traen `ranged` (fila 6) y
`cast` (fila 7); Negro espalda completó el clip de 8 cuadros y Papafrita sumó ambas filas. Cuando una
hoja no tiene la fila que corresponde, el juego sigue usando `attack` como respaldo (no se rompe; se
puede entregar de a poco). Las tablas de abajo quedan como registro de lo pedido originalmente.

## Especificación técnica común

- **Qué es cada clip:** una fila de **8 cuadros** que se juega **una sola vez** durante la ventana
  de golpe de **620 ms** (≈ 77,5 ms por cuadro; el motor reparte los 8 cuadros en ese tiempo) y
  vuelve a `idle`. No es un loop. El primer y el último cuadro deben coincidir con el `idle` de la
  hoja para que no salte el cambio.
- **Contenido de los 8 cuadros:**
  - `ranged`: preparación / carga (1–3), liberación / disparo (4–5) y recuperación (6–8).
  - `cast`: concentración / carga (1–3; manos, bastón o arma se elevan o brillan), liberación /
    canalización (4–5; extiende manos, bastón o cuerpo y sale el efecto) y recuperación (6–8).
- **El proyectil o efecto viaja en el juego:** las habilidades a distancia usan la hoja genérica
  `abilities/ranged-generic` (`windup` / `travel` / `impact`). La pose del cuerpo es lo esencial;
  si el artista suma una flecha, estela, rayo o llamarada chica en el cuadro de liberación se
  acepta, pero no es obligatorio.
- **La fila `cast` sirve para daño y para cura/apoyo:** hay héroes cuyas habilidades a distancia
  curan (rango > 1) y usan el mismo canal de casteo. El gesto debe leerse como "acción a distancia
  / canalización" más que como un golpe cuerpo a cuerpo.
- **Filas nuevas en la hoja:** se agregan debajo de `death` (fila 5), sin modificar las filas
  0–5 existentes. Cada cuadro sigue siendo **256 × 224 px**, en una grilla de 8 columnas:
  - **`ranged` → fila 6, índices 48–55.**
  - **`cast` → fila 7, índices 56–63.**
  - Si la hoja solo necesita `ranged`: `rows: 7`, lienzo **2048 × 1568** (8 × 7).
  - Si la hoja necesita `cast` (sola o acompañada): `rows: 8`, lienzo **2048 × 1792** (8 × 8);
    si no lleva `ranged`, la fila 6 queda transparente. Mantener siempre a `cast` en la fila 7.
- **PNG:** RGBA con fondo transparente, sin sombra horneada, sin texto ni UI, sin marcos.
  Mantener escala, iluminación, contorno y línea de pies de la hoja existente. Conservar el
  `anchorPixels` actual de cada `map.json` / `back-map.json` (no mover el pivote).
- **JSON:** actualizar `rows` y agregar solo las animaciones que la hoja lleva:

```json
"rows": 8,
"animations": {
  "ranged": {
    "row": 6,
    "frames": 8,
    "indices": [48, 49, 50, 51, 52, 53, 54, 55]
  },
  "cast": {
    "row": 7,
    "frames": 8,
    "indices": [56, 57, 58, 59, 60, 61, 62, 63]
  }
}
```

- **Referencia ya aprobada:** `web/assets/sprites/negro/map.json` + `web/assets/sprites/negro/sheet.png`
  (fila 6, índices 48–55) y la vista previa `web/assets/sprites/negro/ranged-preview.png`.
- **Entrega gradual:** mientras una hoja no tenga la fila nueva, el juego sigue usando `attack` sin
  romperse. Se puede entregar hoja por hoja.

## Héroes (frente y espalda)

Los héroes tienen dos hojas: **frente** (`sheet.png` + `map.json`) y **espalda**
(`back-sheet.png` + `back-map.json`). Ambas necesitan las filas nuevas (salvo lo ya entregado).
Los enemigos solo tienen frente.

| Prioridad | Personaje (id) | Clip que necesita | Hojas que faltan | Habilidades (rango) | Pose sugerida |
| --- | --- | --- | --- | --- | --- |
| 1 | **Negro** (`negro`) | `ranged` | **Solo espalda**: completar `back-sheet.png` (hoy tiene borrador de 3 cuadros en fila 4, índices 36–38; pasar a fila 6, índices 48–55, `rows: 7` y borrar el borrador) | bow-shot (4), negro-lazy (5), negro-drift (4), negro-otaku (5), negro-vulture (5), negro-perfect-shot (6) | Disparo de arco: tensar, soltar, recuperar; misma pose que la fila `ranged` frontal aprobada, vista de espaldas |
| 2 | **Maxi** (`maxi`) | `cast` | Frente + espalda | eldritch-blast (5), maxi-object-study (4), maxi-involuntary-response (3), maxi-is-this-real (4), maxi-survival-instinct (5) | Canalización de pacto/rayo con mano extendida o pico; el `attack` actual queda para picazo y toque |
| 3 | **Papasito** (`papasito`) | `cast` | Frente + espalda | papasito-shut-up (4), papasito-chipa (3), papasito-uuuuy (3), papasito-song (3), papasito-fake (4), papasito-feast (4) — 3 daño y 3 cura | Canalización/ejecución de bardo a distancia (mano extendida / gesto de canto); debe servir también para las curaciones |
| 4 | **Warrior** (`warrior`) | `cast` | Frente + espalda | warrior-spores (3), warrior-mushrooms (4), warrior-smoke (3), warrior-pachamama (4), warrior-understood (3), warrior-circle (4) — 3 daño y 3 cura | Canalización natural/druídica hacia adelante (manos al frente, esporas/humo); legible también como cura |
| 5 | **Papafrita** (`papafrita`) | `cast` | Frente + espalda | papafrita-podcast (2) | Grito/onda expansiva hacia adelante (podcast); el resto de sus habilidades son cuerpo a cuerpo y siguen en `attack` |
| 6 | **Solago** (`solago`) | `cast` | Frente + espalda | solago-protection (2, cura aliado) | Gesto de protección/bendición hacia adelante, legible como cura; el resto sigue en `attack` |
| — | **Johnny** (`johnny`) | Ninguno | No necesita | Ninguna (todas rango 1) | No entregar filas nuevas salvo que en el futuro sume habilidades a distancia |

## Enemigos (solo frente)

Los enemigos no tienen hoja de espalda. Cada hoja nueva o existente con habilidad a distancia o
casteo lleva la fila que corresponde (`ranged` fila 6 / `cast` fila 7, 8 cuadros cada una), con el
mismo formato común. En enemigos con cuerpo a cuerpo **y** ataque a distancia/casteo: `attack` =
ataque cuerpo a cuerpo característico y la fila nueva = pose a distancia/casteo. En enemigos con
**solo** habilidades a distancia/casteo, la fila nueva lleva la pose de lanzamiento/rayo/aliento.

### Hoja ya existente que necesita la fila nueva

- **goblin-archer — Goblin arquero** (`goblin_arquero_frente.png`, aprobada, cap. 1). Tiene
  `bow-shot` (rango 4) y `dagger-strike` (rango 1). La fila `attack` actual ya muestra el disparo
  de arco: agregar la fila 6 `ranged` con el disparo de arco de 8 cuadros (se puede partir de la
  pose actual) y, si se quiere dejar prolijo, redibujar `attack` como puñalada para su
  `dagger-strike`. No necesita `cast`.

### Hojas faltantes: clip `ranged` (proyectil)

Se crean según la descripción, escala y base de `enemies/BRIEF_ENEMIGOS_FALTANTES.md`; acá se
listan las que usan `ranged` y la pose de su fila.

| Cap. | Enemigo (id) | Uso | Habilidades a distancia | Pose `ranged` (8 cuadros) |
| --- | --- | --- | --- | --- |
| 1 | `goblin-veteran` | activo | veteran-shot (5) | Disparo de arco con cuerpo de veterano (comparte pose con el arquero) |
| 2 | `redbrand-archer` | activo | bow-shot (4) | Disparo de arco: tensa (1–3), suelta (4–5), retroceso y recuperación (6–8). `attack` = puñalada |
| 2 | `bandit` | activo | bow-shot (4) | Disparo de arco con arco corto. `attack` = tajo de espada corta |
| 3 | `giant-spider` | activo | web-shot (4) | Disparo de telaraña con hilo blanco saliendo de las hileras. `attack` = mordida |
| 3 | `mercenary` | activo | veteran-shot (5) | Disparo con arco corto/ballesta. `attack` = tajo de espada |
| 4 | `skeleton-archer` | activo | veteran-shot (5) | Disparo de arco con flecha de hueso. `attack` = puñalada |
| 4 | `ooze` | activo | acid-splash (2) | Se comprime y escupe salpicadura ácida verde-amarilla |
| 4 | `mine-giant-spider` | opcional | poison-spit (3), web-shot (4) | Escupitajo venenoso (chorro verde) y telaraña. `attack` = mordida |

### Hojas faltantes: clip `cast` (magia, rayo, aliento, canalización)

| Cap. | Enemigo (id) | Uso | Habilidades de casteo | Pose `cast` (8 cuadros) |
| --- | --- | --- | --- | --- |
| 2 | `nothic` | activo | nothic-gaze (4) | Ojo gigante que se ilumina y dispara rayo verde. `attack` = zarpazo |
| 2 | `glasstaff` | activo (jefe) | arcane-bolt (4), glasstaff-blast (5), arcane-burst (4) | Alza el bastón, el cristal brilla azul-violeta y dispara/canaliza |
| 2 | `mage` | opcional | arcane-bolt (4), fire-burst (4) | Extiende bastón o mano y dispara rayo azul / fuego |
| 3 | `cultist` | activo | arcane-bolt (4) | Extiende mano o báculo y lanza energía verde venenosa. `attack` = puñalada |
| 3 | `venomfang` | activo (jefe opcional) | dragon-breath (4) | Aliento venenoso: inhala (1–3), exhala cono de gas verde (4–8) |
| 4 | `wraith` | opcional | life-drain (2) | Extiende la mano y drena con aura oscura/violeta y partículas que vuelven a él. `attack` = toque necrótico |
| 4 | `mormesk` | activo (jefe opcional) | mormesk-curse (4), life-drain (2) | Canaliza con ambas manos y lanza magia necrótica oscura |
| 4 | `spectator` | activo (jefe) | spectator-ray (5), spectator-paralysis (5), spectator-wound (5) | Los ojos se abren y un pedúnculo dispara un rayo de color |
| 4 | `nezznar` | activo (jefe final) | nezznar-bolt (5), nezznar-web (4), nezznar-darkness (5) | Bastón o mano extendida lanzando energía violeta oscura / red / estallido de sombras |

## Orden de entrega sugerido

1. **Negro espalda** (completar los 8 cuadros de `ranged`; es el único héroe que ya tiene la
   animación aprobada de frente y hoy se ve un borrador de 3 cuadros).
2. **Héroes con `cast`** (frente + espalda): Maxi, Papasito, Warrior, Papafrita, Solago.
3. **Enemigo existente:** agregar la fila `ranged` a `goblin-arquero`.
4. **Hojas nuevas de enemigos** en el orden de capítulos del brief de enemigos, incluyendo la
   fila `ranged` o `cast` según la tabla que corresponda.

## Checklist de validación por hoja

- [ ] PNG RGBA transparente: 2048 × 1568 (`rows: 7`, solo `ranged`) u 2048 × 1792 (`rows: 8`, con
      `cast`); cuadros de 256 × 224 px.
- [ ] `ranged` en fila 6, índices 48–55; `cast` en fila 7, índices 56–63; 8 cuadros cada uno;
      filas 0–5 intactas (y fila 6 transparente si la hoja solo lleva `cast`).
- [ ] Primer y último cuadro de cada clip coinciden con el `idle` de la hoja; pies sobre el pivote
      existente.
- [ ] `rows` y las animaciones agregadas están en `map.json` / `back-map.json` (enemigos:
      `map.json`); nombre de textura sin cambios.
- [ ] Sin sombra horneada, fondo, texto ni UI; mismo estilo, escala e iluminación que la hoja.
- [ ] Si todavía no está la fila, la hoja sigue funcionando con el fallback `attack` (no hace falta
      romper la entrega).
