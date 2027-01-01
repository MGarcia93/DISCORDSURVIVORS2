# Campaign dialogue art
Branch: feat/c4-closing-cinematics. Delivery: ask-on-risk, forecast ~300 authored lines excluding generated art.
Runner: Playwright dialogue browser, Vitest. Visual approval precedes new regression tests.
## Specs
S1. "si" to "todos los mapas de la campaña, creando un fondo cinematográfico propio para cada ubicación con el estilo aprobado de Phandalin". Check real dialogue screens across chapters, retain staged shots.
S2. "si pero es demasiado denfoque pensa que molesta a lso ojos no comiente un poco menos y un overlecio de degrado de transparente osturo" — approved pilot: 0.6px, transparent-to-dark gradient.
## Tasks
- [x] T1 S1–S2 inline: one connected art atlas and routing change, shared renderer; no independent writer surfaces. Commit pending.
- [ ] T2 S1–S2 inline: inspect campaign coverage and responsive framing; regression checks after approval. Commit pending.
## Log
L1. che sabes quie en los dialogos entre o despeus pelea no me gusta el fondo que usa porque no queda con lo de hoy tendria que mostrar el mapaa en donde esta  o una imagen replñesentand del mapa donde esta con fomato mas a lo de cinematica
L2. 2027-01-01 "ahora si" approved the Phandalin pilot. "ok vamos a los otros" / "si" expanded scope. "dale entonces" authorized low exploration only.
L3. Read-only mapping found 50 encounters, shared locations, branch rests, and mixed C4 stage handoffs. Prior suite failure: M03 tile (5,4). Preserve unrelated working edits.
L4. T1: 9 generated 1672×941 sheets in web/assets/dialogue, standalone market, named beat overrides. Desktop captures showed edge portraits clipped with 6+ party members; scoped size to the scene container. Typecheck and diff check clean. RDD off.
L5. T2: Chromium decoded all sheets. Resolved 128/130 playable entries and 82 authored follow-ups; exceptions: global.first-death, c4.s3.step3.after. Ten desktop scenes and three mobile samples in previews/campaign; all ten desktop casts now fit. Visual approval pending before new regression suite.
