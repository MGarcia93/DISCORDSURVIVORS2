# STEP 4 — LA PATRULLA DEL ARROYO

**Capítulo 3 — La telaraña de la Araña Negra**  
**Stage 1 — Tras el rastro de Gundren**

## ANTES DEL COMBATE — DOS VARIANTES

### SI AYUDARON AL CAMPAMENTO

**[CONDICIÓN: cazadores_decision = ayudar]**

*Anochece. Los cazadores apagan las fogatas y se esconden entre las tiendas. Goblins avanzan por el bosque con bolsas vacías.*

**Tomy:** Cae la noche y escuchan una patrulla que se acerca al campamento.

**Jhony:** Bueno, ahí vienen.

**Negro:** Que se acerquen un poquito más.

**Goblin:** ¡RÁPIDO! ¡AGARREN LA COMIDA Y NOS VAMOS!

**Negro:** JAJAJA, vinieron a hacer las compras.

**Goblin:** ¡¿QUIÉN DIJO ESO?!

**[CONDICIÓN: cazadores_defensa_preparada = true]**

*El primer goblin pisa una trampa.*

**Goblin:** ¡AAAAH! ¡MI PIERNA!

**Jhony:** JAJAJA, ¡FUNCIONÓ!

**Papafrita:** Ahora tenemos la ventaja.

**Tomy:** Consiguieron sorprenderlos.

`patrulla_arroyo_ventaja = jugadores`

**[CONDICIÓN: cazadores_defensa_preparada = false]**

*Un goblin tropieza con un obstáculo, pero no cae.*

**Goblin:** ¡¿QUÉ MIERDA ES ESTO?!

**Negro:** ¡LA TRAMPA! ¡TENÍAS QUE CAERTE!

**Tomy:** Descubren las defensas antes de la emboscada.

`patrulla_arroyo_ventaja = ninguna`

### SI PERSIGUIERON A LOS GOBLINS

**[CONDICIÓN: cazadores_decision = perseguir]**

*El grupo sigue las huellas hasta un arroyo. Del otro lado, varios goblins revisan provisiones.*

**Tomy:** Encuentran una patrulla Cragmaw junto al arroyo.

**Jhony:** Ahí están.

**Papafrita:** Hay uno vigilando desde las piedras.

**Goblin vigía:** ¡EH! ¡INTRUSOS!

**Jhony:** Bueno, cagamos la sorpresa.

**Tomy:** Los goblins se preparan para defenderse.

`patrulla_arroyo_ventaja = ninguna`

## COMBATE — PATRULLA CRAGMAW

**Tipo:** Combate normal obligatorio.  
**Enemigos:** Goblins con dagas, arqueros y un explorador Cragmaw. Ajustar a los combatientes vivos.

**Si el explorador da una orden:**

**Explorador Cragmaw:** ¡NO DEJEN QUE SE LLEVEN LAS PROVISIONES!

**Jhony:** ¡PERO SI USTEDES LAS ROBARON!

**Si Negro acierta con el arco:**

**Goblin:** ¡AAAAH! ¡ME DIO UNA FLECHA!

**Negro:** ¡Y SÍ, ES UN ARCO!

**Si Jhony elimina a un goblin:**

**Jhony:** ¡TOMÁ, HIJO DE PUTA!

**Si Papafrita golpea:**

**Goblin:** ¡CUIDADO CON EL ENANO!

**Papafrita:** ¡VENGAN DE A UNO!

**Si Solago protege:**

**Goblin:** ¡SAQUEN A ESE GOBLIN DEL MEDIO!

**Solago:** ¡YO NO ESTOY CON USTEDES!

**Si Papasito apoya:**

**Tomy:** Papasito inspira a sus compañeros.

**Jhony:** Bueno, ahora sí. A pegar.

**Si Warrior usa esporas:**

**Goblin:** ¡¿QUÉ ES ESA NUBE?!

**Warrior:** Honguitos, ura.

**Si Maxi Blanco conjura:**

**Goblin:** ¡¿QUÉ CLASE DE BICHO ES ESE?!

**Maxi Blanco:** Un autognomo.

**Goblin:** ¡NO SÉ QUÉ ES ESO!

**Maxi Blanco:** Bueno, ya somos dos.

## DESPUÉS DEL COMBATE

*Entre las provisiones aparece una mochila con el símbolo del campamento. Contiene cantimplora, cuchillo de caza y pañuelo con sangre.*

**Papafrita:** ¿Será del cazador desaparecido?

**Jhony:** Revisemos.

**Tomy:** Parece que sí. De pronto oyen un golpe débil entre los arbustos.

**Voz:** ¡Eh...! ¡Ayuda...!

## EVENTO — DARÍO

*Encuentran a un hombre herido y atado detrás de un árbol.*

**Cazador:** ¡Gracias a los dioses! Pensé que no salía de acá.

**Negro:** Por lo menos encontramos uno vivo.

**Papafrita:** ¿Sos del campamento de Héctor?

**Cazador:** Sí, Darío. Los goblins me capturaron cuando intenté seguirlos.

**Jhony:** ¿Sabés dónde está su castillo?

**Darío:** No llegué hasta ahí, pero escuché hablar de un viejo puente de piedra más al norte.

**Maxi Blanco:** ¿Y viste pasar a un enano prisionero?

**Darío:** Vi pasar goblins con un prisionero. No pude verle la cara.

**Tomy:** Es otra pista sobre Gundren, todavía sin confirmación.

## DECISIÓN — QUÉ HACER CON DARÍO

### A — ESCOLTARLO

*El grupo ayuda a Darío a llegar a una zona segura y acompaña su regreso.*

**Darío:** Gracias. No sé cómo habría salido de ahí solo.

**Jhony:** Caminá despacio.

*Antes de marcharse, Darío señala unas piedras cubiertas de musgo.*

**Darío:** Esperen. Los goblins usan el puente viejo, pero hay un sendero de cazadores que llega por debajo.

**Papafrita:** ¿Por dónde?

**Darío:** Busquen tres piedras blancas junto al arroyo. Si necesitan acercarse al puente sin que los vean, les va a servir.

**Jhony:** ¿Y por qué no lo dijiste antes?

**Darío:** Porque todavía estaba atado a un árbol.

**Maxi Blanco:** Bueno, tiene sentido.

**Tomy:** Obtienen una ruta lateral que puede ayudarles con el Sigilo del Step 5.

- `cazador_dario_rescatado = true`
- `cazador_dario_escoltado = true`
- `pista_paso_lateral_puente = true`

### B — INDICARLE EL CAMINO

*Le entregan provisiones y señalan una ruta despejada de regreso.*

**Darío:** Entendido. Creo que puedo llegar desde acá.

**Jhony:** Cuidado con los goblins.

**Darío:** Después de esto, no pienso acercarme a otro.

- `cazador_dario_rescatado = true`
- `cazador_dario_escoltado = false`
- `pista_paso_lateral_puente = false`

## INFORMACIÓN Y CIERRE

**Tomy:** La patrulla derrotada y el testimonio de Darío confirman que usan un viejo puente de piedra.

**Papafrita:** Entonces vamos a buscarlo.

**Jhony:** ¿Y ahí está el castillo?

**Tomy:** No necesariamente. Es otro punto de referencia.

**Negro:** Un mapa para encontrar un puente para encontrar un castillo.

**Maxi Blanco:** JAJAJA, misión para desbloquear otra misión.

**Tomy:** Están investigando una fortaleza escondida, no siguiendo carteles en la ruta.

*El grupo sigue adelante.*

## SISTEMA

- `patrulla_arroyo_derrotada = true`
- `patrulla_arroyo_ventaja = jugadores | ninguna`
- `cazador_dario_rescatado = true`
- `cazador_dario_escoltado = true | false`
- `pista_paso_lateral_puente = true | false`
- `pista_puente_piedra = true`
- `pista_prisionero_cragmaw = true`
- Siguiente nodo: **Step 5 — El puente de piedra**.

**Muerte permanente:** las acciones de rescate requieren personajes vivos; quienes perdieron su personaje pueden hablar como jugadores fuera del combate.
