# DISCORD SURVIVORS 2 — CAPÍTULO 3, STAGE 2

## EL CASTILLO CRAGMAW

**Estado:** Versión revisada de los diálogos y continuidad, separada del texto completo aprobado en conversación. Las bifurcaciones de jugabilidad todavía están resumidas y requieren expansión antes de implementarse como escenas definitivas.

## Orden de lectura

1. `01_Las_puertas_del_castillo.md`
2. `02_El_castillo_por_dentro.md`
3. `03_Los_goblins_del_castillo.md`
4. `04_El_ala_norte.md`
5. `05_El_trato_de_Grol.md`
6. `06_El_rey_y_el_prisionero.md`
7. `07_Salir_de_Cragmaw.md`

## Rutas y combates

| Step | Objetivo | Combate |
|---|---|---|
| 1 | Entrar al castillo | Evitable |
| 2 | Investigar el depósito | Evitable |
| 3 | Explorar habitaciones | Evitable |
| 4 | Superar al capitán | Evitable |
| 5 | Resolver la negociación con Grol | Condicional |
| 6 | Resolver el conflicto y rescatar a Gundren | Condicional |
| 7 | Abandonar Cragmaw | Evitable |

## Flags principales

- `castillo_entrada = mensajeros | muralla | torre | fuerza`
- `castillo_alarma_interior = true | false`
- `castillo_deposito_resolucion = engaño | soborno | sigilo | combate`
- `castillo_pista_habitacion_rey = true`
- `castillo_pista_ala_norte = true`
- `castillo_capitan_resolucion = engaño | soborno | sigilo | combate`
- `grol_resolucion = negociacion | combate | retirada`
- `gundren_vivo = true | false`
- `gundren_rescatado = true | false`
- `doppelganger_estado = escapado | derrotado | capturado`
- `castillo_escape_resolucion = sigilo | engaño | combate`
- `stage_c3_s2_completado = true`

## Reglas de diálogo

- Cada intervención debe responder lógicamente a lo anterior, retomar una situación concreta o abrir claramente un tema nuevo.
- Maxi Blanco provoca y descansa; Negro interrumpe, dice boludeces y devuelve las cargadas; Papafrita se engancha con explicaciones o remates; Solago razona de formas inesperadas y a veces su lógica sirve.
- Jhony participa de manera natural y no es siempre la voz de la razón. Papasito y Warrior intervienen cuando aportan algo propio.
- Las fichas muertas siguen apareciendo, conversando y realizando las acciones escritas de las cinemáticas. No vuelven al combate ni realizan habilidades de combate o pruebas jugables reservadas a héroes vivos. Distinguir la puesta en escena de las acciones jugables: un diálogo sin variantes por muerte no exige retirar al personaje de la cinemática.
- Las cargadas, puteadas y el humor negro tienen que surgir de situaciones concretas, no insertarse por obligación.
- Tomy es un DM permisivo; explica, arbitra y retoma la partida sin enojarse por todas las cargadas.
- Papasito no es albañil. La referencia al oficio es una broma del grupo, no una competencia o profesión real.

## Continuidad

- Gundren puede sobrevivir o morir de acuerdo con decisiones y amenazas anunciadas previamente; no muere por una tirada arbitraria.
- La negociación con Grol puede evitar combatir contra él.
- Retirarse tras una oferta rechazada es temporal: el grupo cambia de plan y retoma el Step 5. No reinicia alarmas ni recursos, no concede descanso y no resuelve el rescate.
- `grol_resolucion = retirada` es intermedio; `gundren_vivo = true` no implica `gundren_rescatado = true`. El Step 7 y `stage_c3_s2_completado = true` requieren haber resuelto el destino de Gundren y obtenido las pistas para continuar.
- El enviado de la Araña Negra es un doppelganger; no se revela la identidad definitiva de la Araña Negra.
- Su intento de llevarse a Gundren se anuncia y resuelve en el mismo encuentro del Step 6. Interrumpirlo no equivale automáticamente a rescatar al prisionero. Si el enviado huye, abandona a Gundren dentro de Cragmaw; no abre una misión de persecución ni se lleva el mapa automáticamente. Las demás amenazas y el estado del rescate se conservan.
- Conservar alarmas, recursos, rutas descubiertas y consecuencias entre steps.


## ACTUALIZACIÓN — BIFURCACIÓN TRAS CRAGMAW

El **Step 7** fue actualizado para cerrar con regreso obligatorio a Phandalin, presentación de **cuatro encargos**, selección de **una sola misión obligatoria** y **descanso obligatorio de fin de stage**.

- Ruta 3A: Thundertree (disponible en esta fase del desarrollo).
- Ruta 3B: Wyvern Tor (futura).
- Otras futuras: Old Owl Well y Conyberry/Agatha.
- Después de una ruta, se continúa al Stage 4: El camino a la mina.
- Se conserva el mapa y Gundren sigue condicionado a lo ocurrido en el castillo.
- Los Steps 5 y 6 aclaran ahora la retirada temporal y distinguen supervivencia de rescate. No se agregan encuentros ni un desenlace de abandono permanente.

**Importante:** el retorno a Phandalin y la misión extra obligatoria son adaptaciones de Discord Survivors 2; no deben atribuirse a la campaña jugada de Tomy.
