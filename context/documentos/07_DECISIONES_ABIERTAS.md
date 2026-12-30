# Decisiones de diseño — estado actualizado

**Actualizado:** 24 de diciembre de 2026.

Este documento reemplaza la lista original de decisiones abiertas (noviembre de 2026). Varias preguntas ya quedaron resueltas por el contenido autorado y el juego implementado; abajo se distingue **cerrado (con fuente)** de **pendiente real**.

## Cerrado (definido en el contenido o el juego)

### Historia / mundo
- **Causa del transporte a D&D:** se revela una sola vez, al principio, en el prólogo (`context/histories/prologo/01_portal_de_salida.md` y `02_un_mundo_diferente.md`): Tomi estaba en el Discord sin que el grupo lo viera, tomó el mundo D&D que Maxi Blanco dejó sin terminar, lo terminó/reprogramó y el portal de salida redirige al grupo hacia ese mundo para jugar la campaña pendiente. Después del prólogo no se explica más: conservar el misterio.
- **Tomi como DM:** definido en el prólogo (`context/histories/prologo/03_creacion_solago_y_warrior.md` y `04_skill_agente_ia.md`); no es villano.
- **Phandalin / Lost Mine:** campaña adaptada a Phandelver con contenido propio del grupo en `context/histories/` y `src/story/chapters/` (4 capítulos, 50 combates).
- **Final y regreso a Discord:** escrito e integrado en `c4.s3.step3` — "El fin de la campaña" (`context/histories/chapter-04-wave-echo-cave/stage-03/03_step_3_el_fin_de_la_campana.md`).
- **Muerte permanente, reemplazos y consecuencias:** regla narrativa en `src/story/chapters/global/global-first-death.ts`: Tomy bloqueó la capacidad de crear/modificar personajes; la muerte es permanente (la ficha no combate ni usa habilidades), no hay reemplazo ni resurrección, y el integrante del Discord sigue apareciendo y hablando en escenas/diálogos de toda la campaña. Derrota total = derrota terminal de la run.

### Reglas
- **Dados:** d20; 1 natural falla y 20 natural critica (`src/combat/resolveAttack.ts`, README).
- **Iniciativa/turnos:** línea temporal por velocidad con umbral de 100 puntos (`src/combat/timeline.ts`).
- **Daño/defensa/curación/estados:** implementados (`src/combat/`, `13_PLAN_COMBATE_TACTICO.md`, `19_PANTALLA_TACTICA.md`); valores provisionales sujetos a balance.
- **Movimiento, alturas, alcances y áreas:** tablero táctico isométrico con reglas T1–T17 (`13_PLAN_COMBATE_TACTICO.md`).
- **Descansos:** recuperación completa al confirmar el descanso de cierre de stage (`02_GDD_MECANICAS.md`, `src/rest/`); no revive muertos ni repone consumibles gastados.
- **Consumibles compartidos:** poción de curación, poción de vitalidad, antídoto y estimulante (`web/consumables.ts`; curación/estados en `src/combat/`).
- **Reorganizar el grupo:** permitido en el mapa (`web/app/partyScreen.ts`); no restaura recursos.
- **Agencia narrativa:** elecciones y ramas condicionales implementadas (T14, `odd/tasks/narrative-choices-branches.md`).
- **Plataforma:** web con TypeScript + Vite y tablero Canvas 2D (`05_TECNOLOGIA_ARQUITECTURA.md`, `package.json`); Phaser quedó como preferencia no usada.
- **Permisos de publicación:** fuera de alcance; proyecto interno sin fines de lucro para amigos.
- **Economía:** decidido (2026-12-25): solo se **gana oro** desde recompensas autoradas de la historia (monedas de `grantReward` convertidas a oro; pago de Barthen 40, cofre de C4 129, botín de veteranos 6.65), persistido en el guardado y visible en el panel de grupo. **Sin tienda ni compras**: `exchangeInventory`/soborno, reputación y estrés quedan fuera de alcance.

### Personajes (clases y kits)
Definidos en `context/discord_survivors_2_habilidades.md`: Maxi Blanco (7R41D0R), Negro (Broferatus), Papafrita (Maximliano, Quebrantahuesos), Jhony (monje humano), Papasito (Rowan, aasimar bardo), Solago (paladín de Devoción) y Warrior (druida del Círculo de las Esporas). Solago y Warrior ya están integrados al juego.

## Pendiente real (no bloquea jugar)

- **Detalles finos de fichas:** definidos en `context/discord_survivors_2_habilidades.md` (subclases, pacto, aasimar, spells, Blessed Warrior, coste de curación y balance de las dos técnicas DS2); solo se revisan si aparece una ficha real de Roll20 que contradiga algo o si el usuario corrige un nombre.
- **Economía de gasto (tienda/soborno/reputación):** fuera de alcance por decisión del usuario: solo se gana oro de la historia, no se compra nada. El oro ganado ya se persiste y se muestra en el panel de grupo.
- **Estrés:** no está definido ni forma parte del alcance actual.
- **Arte:** animaciones de ataque a distancia/casteo de héroes (encargo en curso; ver `context/referencias/spitre/BRIEF_ANIMACIONES_RANGED_Y_CAST.md`).
- **Balance (T16):** primer pase automático y simulación táctica reproducible (`tests/balanceSimulation.test.ts`, hallazgos en `odd/tasks/balance-simulation.md`); falta decisión de ajustes sobre los outliers detectados y playtest humano.
