# Discord Survivors 2 — Brief de sprites de enemigos faltantes

Documento para el/la artista que crea las hojas de sprites. Toma como modelo aprobado las tres hojas
existentes de Cragmaw en esta misma carpeta (`goblin_guerrero_frente.png`, `goblin_arquero_frente.png`,
`goblin_guardia_frente.png`): mismo formato, misma escala de referencia, mismo nivel de detalle, misma
vista de frente/3-4 y misma línea de pies.

## Especificación técnica común (igual para todas las hojas)

- **Formato:** PNG RGBA con fondo transparente, sin sombra horneada, sin texto ni UI.
- **Lienzo:** 2048 × 1344 px = grilla de **8 columnas × 6 filas**; cada cuadro mide **256 × 224 px**.
- **Dirección:** solo frente / 3-4 hacia el jugador. Los enemigos no tienen hoja de espalda.
- **Ancla / pivote de pies:** `x = 128`, `y = 204` (misma para todas las hojas). Mantener los pies en
  esa línea y dejar el margen inferior libre.
- **Vista:** caricaturesca y legible en tamaño de juego; silueta fuerte, contorno oscuro grueso,
  iluminación consistente con las hojas de goblins existentes. Nada de fondos ni marcos.
- **Estados por fila** (mociones de 8 cuadros por columna, resto transparente):

| Fila | Estado | Cuadros | Contenido | Índices |
| --- | --- | --- | --- | --- |
| 0 | `idle` | 6 | reposo / respiración | 0–5 |
| 1 | `walk` | 8 | caminar | 8–15 |
| 2 | `dash` | 6 | embestida / carrera corta | 16–21 |
| 3 | `attack` | 8 | ataque característico (giro/release + efecto) | 24–31 |
| 4 | `hurt` | 4 | retroceso por golpe | 32–35 |
| 5 | `death` | 6 | caída y último cuadro (opcional humo/alma) | 40–45 |

- **Entrega:** `<id>_frente.png` + `<id>_frente.json` con la misma estructura que
  `goblin_guerrero_frente.json` (frameWidth 256, frameHeight 224, columns 8, rows 6, anchorPixels
  `{x:128, y:204}`, direction `front`, animaciones). El nombre de textura dentro del JSON debe ser el
  nombre exacto del PNG entregado.
- **Tamaño:** usar el goblin existente como escala 1.0. Las escalas de cada ficha son relativas a ese
  goblin. Los jefes y el dragón ocupan más cuadro, pero sin salirse de los 256 × 224 px.
- **Voladores** (murciélago, stirge, wraith, espectador): mantener el ancla en el mismo punto de suelo
  y dibujar el cuerpo flotando 10–25 px por encima.
- **Ataque:** la fila `attack` muestra el ataque característico de la ficha. Los proyectiles mágicos o
  a distancia vuelan en el juego con una hoja genérica (`abilities/ranged-generic`), así que la fila
  `attack` debe mostrar sobre todo la **pose del cuerpo** (preparación, liberación y recuperación);
  si el artista suma una flecha/estela/llamarada chica en el cuadro de release, se acepta, pero no es
  obligatorio. Cuando un enemigo tiene dos estilos de ataque (cuerpo a cuerpo y a distancia), la fila
  `attack` lleva el principal; si se quiere cubrir el otro, entregar una hoja variante con el mismo
  cuerpo y otra fila `attack` (se indica en cada ficha como "variante opcional").
- **Ataque a distancia (`ranged`) y casteo (`cast`):** además de las filas de la tabla, los enemigos
  con habilidad a distancia o de casteo (alcance > 1) necesitan la fila extra que corresponda:
  `ranged` en fila 6 (índices 48–55) y/o `cast` en fila 7 (índices 56–63), 8 cuadros cada una.
  Especificación y lista de enemigos afectados en `../BRIEF_ANIMACIONES_RANGED_Y_CAST.md`.
- **Variantes:** varios enemigos comparten una base morfológica (lobos, esqueletos, zombis, arañas,
  bugbears, matones humanos, guardias goblin). Se pueden reutilizar cuerpos cambiando paleta, equipo
  y detalles; cada ficha indica la base sugerida.

## Cómo leer este brief

Cada enemigo trae: **id / nombre**, si aparece en encuentros actuales, **base sugerida**, **descripción**
y **ataque**. La prioridad de producción sigue el orden de los capítulos (1 → 4). Los marcados como
*opcional* existen en los datos pero hoy no están puestos en encuentros de campaña.

---

## Capítulo 1 — Cragmaw (bosque y cueva)

### wolf — Lobo
- **Uso:** activo (cap. 1 y 3). **Base:** propia.
- **Descripción:** lobo gris oscuro/marrón, lomo erizado, hocico abierto con colmillos, ojos amarillos,
  collar o trapo rojo de Cragmaw (opcional). Cuadrúpedo, más largo que alto; en escala ~0.8 de alto pero
  ancho. Postura agresiva.
- **Ataque:** embestida con mordida (`pounce` / `bite`): se agazapa (cuadros 1–3), salta hacia adelante
  con fauces abiertas (4–6), muerde y cae/retrocede (7–8). La fila `dash` es galope rasante.

### goblin-veteran — Goblin veterano
- **Uso:** activo (cap. 1). **Base:** variante de `goblin-guerrero` (no puede quedar idéntico).
- **Descripción:** goblin curtido: piel verde oliva apagada, cicatriz o parche en un ojo, casco de cuero
  con pinchos o capucha, cota de malla remendada, capa corta roja, arco corto a la espalda y espada
  corta/garrote en mano. Escala 1.0 goblin.
- **Ataque:** tajo veterano con espada corta (`veteran-strike`), paso al frente y estela. Variante
  opcional: hoja con pose de disparo de arco (`veteran-shot`, compartiendo pose con goblin arquero,
  pero cuerpo de veterano) si se quiere cubrir su ataque a distancia.

### bugbear — Bugbear
- **Uso:** activo (caps. 1, 4). **Base:** bugbear común (base para Klarg, Grol, Brughor y bugbear veterano).
- **Descripción:** humanoide grande y peludo (~1.4× goblin), pelaje marrón oscuro, cara de oso con
  colmillos, orejas puntiagudas, ojos amarillos, jorobado, brazos largos. Armadura de cuero con tiras
  y garrote/maza con pinchos en una mano.
- **Ataque:** mazazo pesado (`heavy-strike` / `crushing-blow`): levanta el garrote sobre la cabeza
  (1–3), lo estrella con paso al frente (4–6) y recupera (7–8); polvo en el impacto.

### klarg — Klarg (jefe)
- **Uso:** activo (cap. 1, jefe). **Base:** bugbear más grande y armado.
- **Descripción:** bugbear jefe (~1.6× goblin), pelaje gris oscuro/negro con cicatrices, hombreras de
  metal oxidado, correas rojas, taparrabos de piel, maza enorme con pinchos. Expresión soberbia y
  gritona; en la historia levanta la maza.
- **Ataque:** martillazo de Klarg (`klarg-crush`): alza la maza con las dos manos por encima de la
  cabeza, la descarga con todo el cuerpo y onda de impacto. Variante opcional de barrido lateral
  (`sweep`) con estela amplia.

---

## Capítulo 2 — Phandalin y la guarida Tresendar

### redbrand — Redbrand
- **Uso:** activo (cap. 2). **Base:** matón humano base (base para redbrand arquero, capitán y bandido).
- **Descripción:** matón humano (~1.15× goblin), túnica/capa roja raída sobre cota de cuero, bandana
  roja en el cuello o brazo, pelo sucio, barba de días, porra de madera con pinchos o espada corta
  oxidada. Rufián de pueblo con actitud canchera.
- **Ataque:** golpe con porra/espada (`weapon-strike` / `dagger-strike`): tajo horizontal con paso
  corto y estela.

### redbrand-archer — Redbrand arquero
- **Uso:** activo (cap. 2). **Base:** variante de Redbrand más flaco y ágil.
- **Descripción:** capucha o manto rojo, arco corto de cazador, carcaj a la espalda, cuchillo al cinto;
  misma paleta roja de facción que Redbrand.
- **Ataque:** disparo de arco (`bow-shot`): tensa la cuerda (1–3), suelta con la flecha saliendo (4–5),
  retroceso y recuperación (6–8).

### bandit — Bandido
- **Uso:** activo (caps. 2 y 3). **Base:** humano rural; podés reutilizar cuerpo de Redbrand cambiando
  paleta y equipo.
- **Descripción:** bandido común (~1.1× goblin), capucha verde/marrón, máscara de tela, cota de cuero,
  espada corta en mano y arco corto a la espalda. Colores tierra/verdes, sin rojo Redbrand, para
  distinguirlo a simple vista.
- **Ataque:** tajo con espada corta (`veteran-strike`). Variante opcional: pose de disparo de arco
  (`bow-shot`).

### redbrand-captain — Capitán Marca Roja (opcional)
- **Uso:** jefe de historia del cap. 2; hoy no figura en los encuentros de campaña. **Base:** humano
  corpulento, variante de Redbrand.
- **Descripción:** capitán humano corpulento (~1.25–1.3× goblin), capa roja larga con forro oscuro,
  peto/placas de metal sobre cuero, espada larga y escudo redondo con marca roja, barba espesa,
  expresión brutal.
- **Ataque:** tajo del capitán (`captain-cleave`): espadazo amplio en arco con giro de torso y estela
  rojiza. Variante opcional: embate de escudo (`shield-bash`) con el hombro.

### nothic — Nothic
- **Uso:** activo (cap. 2, evento/combate opcional). **Base:** propia.
- **Descripción:** criatura monstruosa encorvada (~1.2× goblin pero ancha), carne gris-marrón podrida,
  un único ojo gigante verdoso/amarillo en el centro de la cabeza, boca enorme llena de dientes, brazos
  largos con garras, postura agazapada. Inquietante.
- **Ataque:** mirada corruptora (`nothic-gaze`): el ojo gigante se ilumina y dispara un rayo verde
  (fila `attack`). Alternativa o variante opcional: zarpazo con las dos garras (`claw`).

### glasstaff — Glasstaff (jefe)
- **Uso:** activo (cap. 2, jefe). **Base:** mago humano traidor.
- **Descripción:** Iarno Albrek, mago humano (~1.1× goblin): túnica/manto verde oscuro o gris con
  bordes plateados, barba corta descuidada, capucha, bastón de vidrio cristalino en la mano (de ahí su
  nombre). Detalle rojo Redbrand escondido bajo la capa si se quiere. Distinguirlo de Nezznar y del
  mago genérico.
- **Ataque:** descarga de Glasstaff (`glasstaff-blast` / `arcane-bolt`): alza el bastón, el cristal
  brilla azul-violeta y dispara; pose de canalización. Variante opcional: estallido en área
  (`arcane-burst`) con las dos manos.

### mage — Mago genérico (opcional)
- **Uso:** no usado en la campaña actual (solo prototipo). **Base:** mago genérico.
- **Descripción:** mago aprendiz (~1.05× goblin), túnica azul/violeta sencilla, capucha, bastón de
  madera con punta de cristal simple, libro o bolsa al cinto.
- **Ataque:** proyectil arcano (`arcane-bolt`): extiende el bastón/mano y dispara un rayo azul.

---

## Capítulo 3 — La telaraña de la araña

### hobgoblin — Hobgoblin
- **Uso:** activo (cap. 3). **Base:** propia (goblinoides militarizados).
- **Descripción:** goblinoide militar (~1.3× goblin), piel rojiza/marrón anaranjada, cara severa,
  armadura de placas oscuras con hombreras, yelmo con cresta, escudo y espada/lanza; postura recta y
  disciplinada, colores hierro y rojo oscuro.
- **Ataque:** tajo con espada (`veteran-strike` / `sweep`) con escudo al frente; barrido amplio o
  embate de escudo (`shield-bash`) como variante opcional.

### orc — Orco
- **Uso:** activo (cap. 3). **Base:** propia.
- **Descripción:** orco salvaje (~1.3× goblin), piel verde grisácea, musculoso, colmillos inferiores
  grandes, armadura de pieles y cuero con pinchos, hacha de guerra o garrote, ojos rojos/amarillos.
  Tribu Wyvern Tor en tonos marrón y rojo.
- **Ataque:** hachazo con paso y estela (`veteran-strike` / `heavy-strike`).

### ogre — Ogro (opcional)
- **Uso:** no usado en encuentros actuales (solo fixture). **Base:** ogro común (base para Gog).
- **Descripción:** gigante torpe (~1.9× goblin), panza enorme, piel gris-verdosa o marrón, ropa
  harapienta, garrote de árbol con pinchos, un ojo más grande que el otro, dientes torcidos.
- **Ataque:** golpe aplastante (`crushing-blow`): alza el garrote con ambas manos y golpea el suelo;
  variante opcional de barrido (`sweep`).

### brughor — Brughor Axe-Biter (jefe orco)
- **Uso:** activo (cap. 3, jefe). **Base:** orco jefe más grande y equipado.
- **Descripción:** jefe orco (~1.45× goblin), piel verde oscuro, mandíbula prominente con colmillos,
  cresta de pelo/mohawk, armadura de placas de cuero y metal con huesos/calaveras, taparrabos de piel
  y un hacha grande de dos filos (su arma característica; en la historia cae con ella).
- **Ataque:** hachazo de Brughor (`brughor-axe`): golpe brutal descendente/diagonal con ambas manos y
  estela; barrido amplio (`sweep`) como variante opcional.

### gog — Gog (ogro)
- **Uso:** activo (cap. 3). **Base:** ogro más bestial y grande.
- **Descripción:** ogro enorme (~2.0× goblin), piel pálida grisácea, barriga grande, brazos largos, cara
  boba/confundida (dice "Gog no entender"), garrote primitivo con piedras atadas y correas de cuero.
  Más grande e imponente que el ogro común.
- **Ataque:** golpe aplastante (`crushing-blow`): levanta el garrote con las dos manos y aplasta;
  variante opcional de barrido (`sweep`).

### grol — Grol (rey bugbear)
- **Uso:** activo (cap. 3, jefe). **Base:** bugbear más grande y con corona.
- **Descripción:** rey bugbear enorme (~1.6–1.7× goblin), pelaje marrón oscuro, corona rústica de
  hueso/metal o yelmo con cuernos, armadura de placas improvisada, capa de piel roja, hacha o garrote
  de guerra. Actitud de rey gritón.
- **Ataque:** hachazo de Grol (`grol-cleave`): arco amplio con ambas manos y estela; golpe aplastante
  como variante opcional.

### mercenary — Mercenario
- **Uso:** activo (cap. 3). **Base:** guerrero humano profesional, variante de bandido/Redbrand.
- **Descripción:** mercenario humano (~1.2× goblin), armadura de cuero con placas metálicas, casco
  abierto, capa corta verde/gris, espada larga y arco corto/ballesta a la espalda. Soldado de fortuna.
- **Ataque:** tajo profesional con espada (`veteran-strike`); variante opcional de disparo
  (`veteran-shot`).

### cultist — Cultista (cultistas del dragón)
- **Uso:** activo (cap. 3). **Base:** propia.
- **Descripción:** humano encapuchado (~1.05× goblin) con túnica verde oscura/negra, capucha o máscara
  con motivo de dragón, báculo con forma de garra/colmillo y puñal en la otra mano. Colores de culto
  al dragón verde.
- **Ataque:** proyectil arcano (`arcane-bolt`): extiende mano/báculo y lanza energía verde venenosa;
  puñalada (`dagger-strike`) como variante opcional.

### zombie — Zombi (ceniza)
- **Uso:** activo (caps. 3 y 4). **Base:** zombi base (base para zombi de la mina).
- **Descripción:** cadáver reanimado de campesino (~1.1× goblin), piel gris cenicienta, ropa harapienta
  marrón/gris, ojos blancos vacíos, boca abierta, brazos extendidos, postura encorvada y polvo de
  ceniza.
- **Ataque:** zarpazo lento con ambos brazos hacia adelante (`claw`).

### spider — Araña
- **Uso:** activo (cap. 3). **Base:** araña base (base para araña gigante).
- **Descripción:** araña de tamaño mediano (cuerpo ~0.7 goblin), 8 patas largas, cefalotórax
  negro/azulado, abdomen con marcas rojas o violáceas, ojos rojos múltiples, quelíceros con colmillos.
  Se mueve agachada.
- **Ataque:** mordida venenosa (`poison-bite`): se agacha, lanza una mordida con colmillos y destello
  verde venenoso.

### giant-spider — Araña gigante
- **Uso:** activo (caps. 3 y 4). **Base:** araña más grande; base para la versión de mina.
- **Descripción:** araña de cueva imponente (~1.2× goblin de alto), cuerpo negro/azul oscuro, abdomen
  grande con marcas rojas o violáceas, patas peludas, ojos rojos.
- **Ataque:** mordida venenosa con baba verde (`poison-bite`); variante opcional de disparo de
  telaraña (`web-shot`) con hilo blanco saliendo de las hileras.

### dire-wolf — Lobo feroz (opcional)
- **Uso:** no usado en encuentros actuales. **Base:** lobo más grande y oscuro.
- **Descripción:** lobo enorme (~1.3× goblin de alto, más largo), pelaje negro/azul oscuro, ojos rojos,
  cicatrices, colmillos más grandes, pelaje erizado.
- **Ataque:** salto y mordida feroz (`veteran-bite` / `pounce`); `dash` como galope rápido.

### venomfang — Venomfang (jefe dragón verde joven)
- **Uso:** activo (cap. 3, jefe opcional). **Base:** propia.
- **Descripción:** dragón verde joven pero enorme (ocupa gran parte del cuadro, ~2.5–3× goblin de
  alto): alas plegadas o semiabiertas, cuello largo, cabeza con cuernos, escamas verdes con vientre
  amarillento, crestas/aletas y cola. Postura orgullosa y amenazante.
- **Ataque:** aliento venenoso (`dragon-breath`): inhala (1–3), exhala un cono de gas verde (4–8). La
  mordida (`dragon-bite`) y el coletazo (`dragon-tail`) pueden quedar como variantes opcionales.

### veteran-guard — Guardia veterano (opcional)
- **Uso:** no usado en encuentros actuales. **Base:** variante de `goblin-guardia` (guardia goblin
  veterano).
- **Descripción:** guardia goblin más curtido y equipado: casco de metal con abolladuras, escudo
  reforzado, cota de malla, cicatrices y capa corta roja; misma silueta que `goblin-guardia` pero más
  imponente.
- **Ataque:** tajo veterano (`veteran-strike`) y embate de escudo (`shield-bash`).

---

## Capítulo 4 — Wave Echo Cave

### skeleton — Esqueleto
- **Uso:** activo (cap. 4). **Base:** esqueleto guerrero base (base para esqueleto arquero).
- **Descripción:** esqueleto animado (~1.1× goblin), huesos viejos amarillentos/grisáceos, armadura
  oxidada en jirones (peto roto, hombreras), espada oxidada y escudo redondo abollado; puntos de luz
  azul/roja en las cuencas de los ojos.
- **Ataque:** tajo con espada oxidada (`veteran-strike`); los huesos se articulan con crujido.

### skeleton-archer — Esqueleto arquero
- **Uso:** activo (cap. 4). **Base:** variante del esqueleto base.
- **Descripción:** esqueleto arquero con armadura de cuero podrida, arco corto antiguo, carcaj con
  flechas de hueso y capucha rota; mismo brillo azul en los ojos.
- **Ataque:** disparo de arco (`veteran-shot`): tensa la cuerda y suelta la flecha.

### bat — Murciélago
- **Uso:** activo (cap. 4). **Base:** propia.
- **Descripción:** murciélago de cueva pequeño (~0.5× goblin), alas membranosas oscuras, orejas
  grandes, ojos rojos/amarillos, colmillos; vuela aleteando.
- **Ataque:** mordida en picada (`bite`): se lanza con las alas extendidas y muerde; el aleteo cubre
  `idle`/`walk`, y `dash` es el vuelo rápido.

### stirge — Stirge
- **Uso:** activo (cap. 4). **Base:** propia.
- **Descripción:** insecto-murciélago gigante (~0.5–0.6× goblin), cuerpo rojo/marrón hinchado, alas
  membranosas, probóscide larga en forma de aguja, patas delgadas, ojos rojos. Vuela.
- **Ataque:** picadura (`blood-bite`): clava la probóscide y succiona; la barriga se hincha o se
  ilumina en rojo.

### ghoul — Ghoul
- **Uso:** activo (cap. 4). **Base:** propia.
- **Descripción:** no-muerto demacrado (~1.15× goblin), piel grisácea/azulada, harapos, garras largas y
  negras, colmillos, ojos amarillos, lengua larga, postura encorvada y hambrienta.
- **Ataque:** zarpazo con ambas garras (`veteran-claw`): avance y dos garras; en la versión paralizante
  (`paralyzing-claw`) agregar destello violáceo en las garras.

### ooze — Gelatina
- **Uso:** activo (cap. 4). **Base:** propia.
- **Descripción:** gelatina translúcida verde ácida (~1.1× goblin de ancho), burbujas, restos de huesos
  u objetos flotando adentro, forma de montículo que se aplasta y estira al moverse; sin ojos.
- **Ataque:** salpicadura ácida (`acid-splash`): se comprime y escupe/embiste con una salpicadura
  verde-amarilla; la fila `attack` muestra la contracción y el golpe.

### mine-zombie — Zombi de la mina
- **Uso:** activo (cap. 4). **Base:** variante del zombi base.
- **Descripción:** zombi minero (~1.15× goblin), piel gris ceniza/carbón, ropa de minero con casco y
  lámpara apagada o rota, polvo de carbón, ojos blancos/amarillos.
- **Ataque:** zarpazo lento y pesado con ambos brazos (`veteran-claw`).

### mine-giant-spider — Araña gigante de la mina (opcional)
- **Uso:** no usado en encuentros actuales. **Base:** variante de la araña gigante.
- **Descripción:** araña gigante adaptada a la mina (~1.3× goblin): cuerpo negro grisáceo con polvo de
  carbón, marcas violáceas/rojas, patas más gruesas y algunos jirones de telaraña.
- **Ataque:** escupitajo venenoso (`poison-spit`) con chorro verde desde la boca; variante opcional de
  mordida feroz (`veteran-bite`).

### bugbear-veteran — Bugbear veterano
- **Uso:** activo (cap. 4). **Base:** variante del bugbear base.
- **Descripción:** bugbear veterano (~1.5× goblin), pelaje grisáceo con cicatrices, armadura de placas
  improvisadas con hombreras de metal, yelmo y garrote con pinchos. Se diferencia del bugbear común por
  el equipo y las marcas de guerra.
- **Ataque:** mazazo aplastante (`crushing-blow` / `veteran-strike`) con paso al frente y polvo;
  variante opcional de barrido (`sweep`).

### wraith — Wraith (opcional)
- **Uso:** no usado en encuentros actuales. **Base:** wraith base (base para Mormesk).
- **Descripción:** espectro oscuro flotante (~1.4× goblin), manto etéreo negro y violeta humeante que
  se deshilacha en la base (sin piernas), dos ojos brillantes bajo la capucha, brazos largos y
  esqueléticos, aura de sombra.
- **Ataque:** toque necrótico (`necrotic-touch` / `life-drain`): extiende la mano y drena con aura
  oscura/violeta y partículas que vuelven a él.

### mormesk — Mormesk, el Espectro (jefe)
- **Uso:** activo (cap. 4, jefe opcional). **Base:** wraith más imponente (mago espectral).
- **Descripción:** espectro antiguo (~1.5× goblin), manto oscuro con jirones de mago y bordes con runas
  arcanas, ojos brillantes violetas/cyan, brazos espectrales; puede llevar bastón o vara espectral.
  Colores negro, violeta profundo y turquesa.
- **Ataque:** maldición de Mormesk (`mormesk-curse`): canaliza con ambas manos y lanza magia necrótica
  oscura; toque necrótico/drenaje como variante opcional.

### spectator — Espectador
- **Uso:** activo (cap. 4, jefe). **Base:** propia.
- **Descripción:** aberración flotante tipo beholder (~1.3× goblin de diámetro): esfera gris-azulada o
  violácea con surcos, un ojo central grande con iris dorado/verde, cuatro ojos con pedúnculos con
  luces de colores, boca con dientes; levita sin patas.
- **Ataque:** rayo ocular (`spectator-ray` / `spectator-paralysis` / `spectator-wound`): los ojos se
  abren y un pedúnculo dispara un rayo de color; la fila `attack` muestra el ojo iluminado y el rayo.

### nezznar — Nezznar, la Araña Negra (jefe final)
- **Uso:** activo (cap. 4, jefe final). **Base:** propia.
- **Descripción:** drow mago (~1.15× goblin), piel gris oscuro/púrpura negruzca, pelo blanco largo,
  ojos rojos, túnica/armadura negra con detalles arácnidos plateados o violetas, capa y bastón de mago
  drow con punta en forma de araña o cristal oscuro; símbolo de la Araña Negra. Distinguirlo de
  Glasstaff y del mago genérico.
- **Ataque:** descarga de Nezznar (`nezznar-bolt`): bastón/mano extendida lanzando energía violeta
  oscura; red de la Araña Negra (`nezznar-web`) y estallido de sombras (`nezznar-darkness`) como
  variantes o efectos de área.

---

## Orden de producción sugerido

1. **Cap. 1:** wolf, goblin-veteran, bugbear, klarg.
2. **Cap. 2:** redbrand, redbrand-archer, bandit, nothic, glasstaff.
3. **Cap. 3:** hobgoblin, orc, brughor, gog, grol, mercenary, cultist, zombie, spider, giant-spider,
   venomfang.
4. **Cap. 4:** skeleton, skeleton-archer, bat, stirge, ghoul, ooze, mine-zombie, bugbear-veteran,
   mormesk, spectator, nezznar.
5. **Opcionales:** redbrand-captain, veteran-guard, dire-wolf, ogre, wraith, mine-giant-spider, mage.

## Referencia rápida de archivos existentes

- `context/referencias/spitre/enemies/goblin_guerrero_frente.png` / `.json` — hoja aprobada (modelo).
- `context/referencias/spitre/enemies/goblin_arquero_frente.png` / `.json` — hoja aprobada.
- `context/referencias/spitre/enemies/goblin_guardia_frente.png` / `.json` — hoja aprobada.
- En el juego las hojas viven en `web/assets/sprites/enemies/<id>/sheet.png` + `map.json`.
