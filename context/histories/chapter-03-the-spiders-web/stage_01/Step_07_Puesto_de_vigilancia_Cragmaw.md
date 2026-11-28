# STEP 7 — EL PUESTO DE VIGILANCIA CRAGMAW

**Capítulo 3 — La telaraña de la Araña Negra**  
**Stage 1 — Tras el rastro de Gundren**

## INTRODUCCIÓN — EL FINAL DEL SENDERO

*El grupo sigue el sendero oculto entre árboles oscuros. Marcas talladas conducen hacia una colina.*

**Tomy:** Notan que alguien marcó el camino. Las señales llevan a una zona elevada.

**Papafrita:** Deben ser los Cragmaw.

**Jhony:** ¿Y para dónde van las marcas?

**Tomy:** Hacia la colina.

**Negro:** Espero que ahora sí encontremos el castillo.

**Maxi Blanco:** Si no está acá, el Negro se vuelve a Phandalin.

**Negro:** Llevamos un montón buscando a Gundren. Que aparezca de una vez.

## EL PUESTO

*Una torre de madera se alza sobre una plataforma de piedra. Dos guardias vigilan el camino y un tercero descansa junto a una fogata.*

**Tomy:** Encuentran un puesto de vigilancia Cragmaw. El camino pasa junto a la torre.

**Papafrita:** Podemos aprovechar que están distraídos.

**Goblin vigía:** ¡EL JEFE DIJO QUE NADIE PASE SIN AUTORIZACIÓN!

**Goblin guardia:** ¡YA SÉ!

**Goblin vigía:** ¡ENTONCES DEJÁ DE DORMIR!

**Goblin guardia:** ¡NO ESTOY DURMIENDO!

**Jhony:** Están discutiendo entre ellos.

### ALERTA POR STEP 6

**[CONDICIÓN: ruinas_exploradores_derrotados = false]**

*Los guardias no esperan intrusos.*

**Tomy:** Como evitaron a los exploradores, nadie de esa patrulla dio aviso sobre ustedes.

`puesto_cragmaw_alerta_inicial = false`

**[CONDICIÓN: ruinas_exploradores_derrotados = true]**

**Goblin guardia:** ¡LOS EXPLORADORES TENDRÍAN QUE HABER VUELTO HACE RATO!

**Tomy:** Están inquietos porque falta una patrulla. Sigilo y Engaño serán más difíciles, pero no hay combate obligatorio.

`puesto_cragmaw_alerta_inicial = true`

## DECISIÓN — SUPERAR EL PUESTO

### A — PASAR CON SIGILO

**Papafrita:** Hay bastante vegetación. Podemos rodearlos.

**Negro:** Esta vez no hay que subir ninguna torre, ¿no?

**Jhony:** No, pero tratá de hacer algo de pícaro.

**Tomy:** Prueba grupal de Sigilo con personajes vivos; más difícil si el puesto está en alerta.

**[ÉXITO]**

*Rodean la torre. Los guardias siguen discutiendo.*

**Goblin vigía:** ¡TE DIJE QUE VIGILES EL CAMINO!

**Goblin guardia:** ¡Y LO ESTOY VIGILANDO!

**Maxi Blanco:** Están más ocupados peleándose que mirando.

**Negro:** Sigamos antes de que nos vean.

- `puesto_cragmaw_resolucion = sigilo`
- `puesto_cragmaw_guardias_derrotados = false`
- `puesto_cragmaw_alarma = false`
- Sin combate. No hay botín.

**[FALLO]**

*Una rama se quiebra.*

**Goblin vigía:** ¡¿QUIÉN ANDA AHÍ?!

**Tomy:** Los descubrieron; se inicia combate.

`puesto_cragmaw_resolucion = sigilo_fallido`

### B — ENGAÑO NORMAL

**Maxi Blanco:** Podríamos decir que venimos de parte de los otros goblins.

**Papafrita:** ¿Y si preguntan quién nos mandó?

**Maxi Blanco:** Inventamos algo.

**Tomy:** Prueba de Engaño con un personaje vivo; la alerta modifica la dificultad.

**[ÉXITO]**

**Goblin guardia:** ¿QUIÉN LOS MANDÓ?

**Maxi Blanco:** Traemos información para el jefe. Sobre el enano que capturaron.

**Goblin guardia:** ¿EL PRISIONERO? Está bien. Pero no se acerquen a la torre.

*Los dejan pasar.*

- `puesto_cragmaw_resolucion = engaño`
- `puesto_cragmaw_guardias_derrotados = false`
- `puesto_cragmaw_alarma = false`
- `castillo_cragmaw_identidad_mensajeros = true`

**[FALLO]**

**Goblin guardia:** ¡MENTIRA! ¡EL JEFE NO MANDÓ A NADIE!

**Maxi Blanco:** Bueno, había que intentar.

*Combate.*

`puesto_cragmaw_resolucion = engaño_fallido`

### C — PLAN DE SOLAGO: DISCREMACIÓN

**[CONDICIÓN: Solago vivo]**

*El grupo observa el puesto desde unos arbustos.*

**Papafrita:** Hay tres guardias. Podemos rodearlos, pero alguno nos puede ver.

**Solago:** Pará, déjenmelo a mí. Tengo un plan.

**Negro:** A ver con qué sale este.

**Solago:** Podemos entrar con discremación.

**Maxi Blanco:** ¿Con qué?

**Solago:** Discremación. Sin hacer ruido, sin que nadie sospeche.

**Maxi Blanco:** Discreción, Solago.

**Solago:** Bueno, eso. Se entendió.

**Negro:** Sí, hasta que hablaste.

**Solago:** Escuchame. Yo voy primero y ustedes me siguen disimuladamente.

**Jhony:** ¿Y qué vas a hacer cuando te vean?

**Solago:** Me hago pasar por un goblin.

*Un breve silencio.*

**Maxi Blanco:** Pero vos sos un goblin.

**Solago:** Bueno, mejor todavía. No tengo que actuar.

**Negro:** JAJAJAJA, ¡ES UN HIJO DE PUTA!

**Papafrita:** Pará, fuera de joda, podría funcionar. Si uno de los suyos aparece primero, capaz no sospechan del resto.

**Tomy:** Es una buena idea. Solago puede intentar convencer a los guardias de que está acompañado por un grupo autorizado.

**Solago:** ¿Vieron? Ustedes se ríen, pero yo pienso.

**Maxi Blanco:** Bueno, tampoco exageremos.

#### ÉXITO EN ENGAÑO

*Solago se acerca a los guardias.*

**Goblin guardia:** ¡ALTO! ¿QUIÉN SOS?

**Solago:** Vengo de la patrulla. Traigo gente para el jefe.

**Goblin guardia:** ¿Y POR QUÉ VIENEN CON VOS?

**Solago:** Porque me siguen.

**Goblin guardia:** ¿Y POR QUÉ TE SIGUEN?

**Solago:** Porque voy adelante.

*El guardia lo mira.*

**Goblin guardia:** ... Bueno, pasen. Pero no se queden acá.

*El grupo atraviesa el puesto sin combatir.*

**Jhony:** No puedo creer que haya funcionado.

**Solago:** Les dije que confiaran en mí.

**Negro:** Lo peor es que no mintió en ninguna de las respuestas.

**Maxi Blanco:** JAJAJA, lo cagó con lógica de Solago.

- `puesto_cragmaw_resolucion = engaño_solago`
- `puesto_cragmaw_guardias_derrotados = false`
- `puesto_cragmaw_alarma = false`
- `castillo_cragmaw_identidad_mensajeros = true`
- Sin combate; posibilidad de ser reconocido como mensajero en Stage 2.

#### FALLO EN ENGAÑO

**Goblin guardia:** ¡ESPERÁ! ¡YO NO TE CONOZCO!

**Solago:** ¡Y YO TAMPOCO TE CONOZCO A VOS! ¿CUÁL ES EL PROBLEMA?

**Goblin guardia:** ¡INTRUSOS!

**Negro:** Bueno, la discremación duró poco.

*Comienza el combate.*

`puesto_cragmaw_resolucion = engaño_solago_fallido`

### D — ATACAR

**Negro:** Podemos atacar y seguir.

**Papafrita:** Primero neutralicemos al vigía. Tiene un cuerno para dar la alarma.

**Jhony:** Entonces vamos por el de arriba.

**Tomy:** Pueden intentar interrumpirlo antes de que lo toque.

`puesto_cragmaw_resolucion = ataque`

## COMBATE CONDICIONAL — GUARDIAS CRAGMAW

**Solo si ataque, Sigilo fallido o Engaño fallido (normal/Solago).**  
**Enemigos:** Guardias goblins, arqueros Cragmaw y un vigía.

### MECÁNICA — EL CUERNO

- Inicializar `puesto_cragmaw_alarma = false`.
- El vigía puede preparar y tocar el cuerno durante el combate.
- Si logra tocarlo: `puesto_cragmaw_alarma = true`; el castillo comienza en alerta alta.
- Si es interrumpido: se conserva `false`.

**Goblin vigía:** ¡VOY A AVISAR AL CASTILLO!

**Negro:** ¡BAJEN A ESE!

**Si Negro lo interrumpe con el arco:**

**Goblin vigía:** ¡AAAAH!

**Negro:** ¡AHORA TOCÁ EL CUERNO!

**Si Jhony derrota un guardia:**

**Jhony:** ¡TOMÁ, HIJO DE PUTA!

**Si Papafrita ataca:**

**Goblin:** ¡CUIDADO CON EL ENANO!

**Papafrita:** ¡VENÍ, QUE TE ESPERO!

**Si Solago protege:**

**Solago:** ¡A MÍ NO ME PASÁS!

**Si Warrior usa esporas:**

**Goblin:** ¡NO VEO NADA!

**Warrior:** Mejor, ura.

**Si Papasito apoya:**

**Tomy:** Papasito refuerza a sus compañeros.

**Papasito:** ¡CALLATE LA BOCA!

**Maxi Blanco:** Pero nadie dijo nada.

**Si Maxi Blanco conjura:**

**Goblin:** ¡¿QUÉ ES ESA COSA?!

**Maxi Blanco:** Un problema tuyo.

### DESPUÉS DEL COMBATE

*Revisan monedas, provisiones y una tablilla con órdenes de vigilancia y control de patrullas.*

**Jhony:** Bueno, ¿qué tenían?

**Tomy:** Órdenes para identificar quién se acerca a la fortaleza.

**Papafrita:** Entonces ya estamos muy cerca.

- `puesto_cragmaw_guardias_derrotados = true`

## REVELACIÓN — EL CASTILLO CRAGMAW

*El sendero sube entre los árboles. Más allá del bosque aparecen restos de torres y murallas, una fortaleza antigua con antorchas encendidas y goblins patrullando.*

**[MÚSICA — REVELACIÓN DEL CASTILLO CRAGMAW]**

**Tomy:** Después de todas las pistas, finalmente llegan a un lugar desde donde pueden observarlo.

**Jhony:** ¿Ese es?

**Tomy:** Sí. El Castillo Cragmaw.

**Negro:** ¡AL FIN!

**Maxi Blanco:** JAJAJA, mirá la cara de felicidad.

**Negro:** Nos pasamos medio bosque buscando este lugar.

**Papafrita:** Encontrarlo era una parte. Ahora tenemos que entrar.

*Una patrulla transporta suministros hacia un acceso del castillo. En sus escudos se ve el símbolo Cragmaw.*

**Warrior:** Mirá, ura. Hay bastante movimiento.

**Solago:** Y sí, tienen un castillo. No van a estar todos durmiendo.

**Maxi Blanco:** Por lo menos alguien está trabajando.

**Tomy:** Por lo que averiguaron, rey Grol podría tener a Gundren prisionero en el interior.

**Papafrita:** Y los documentos de Glasstaff ya relacionaban a los Cragmaw con la Araña Negra.

**Jhony:** Entonces hay que encontrar al rey.

**Tomy:** Exactamente.

*La relación con la Araña Negra procede de pistas anteriores; NO hay figura encapuchada explicando los planes del enemigo desde lejos.*

## ESTADO DE ALERTA PARA EL SIGUIENTE STAGE

**[CONDICIÓN: puesto_cragmaw_alarma = true]**

*Desde las murallas se oyen cuernos.*

**Goblin:** ¡INTRUSOS EN EL BOSQUE! ¡REFUERCEN LAS ENTRADAS!

**Tomy:** El castillo está en alerta alta.

`castillo_cragmaw_alerta = alta`

**[CONDICIÓN: puesto_cragmaw_alarma = false]**

*Las patrullas continúan normalmente.*

**Tomy:** No parece que sepan que están acá.

`castillo_cragmaw_alerta = baja`

*Si cruzaron mediante Engaño normal o de Solago, conservar `castillo_cragmaw_identidad_mensajeros = true`; no garantiza que todos los guardias del castillo crean la historia.*

## FINAL DEL STAGE

*El grupo observa la fortaleza desde una posición cubierta.*

**Maxi Blanco:** Bueno, Tomi, ¿y ahora?

**Tomy:** Ahora tienen que encontrar una manera de entrar al castillo.

**Negro:** Por lo menos sabemos dónde está.

**Jhony:** Y si Gundren sigue ahí, hay que sacarlo.

**Papafrita:** Primero conviene observar los accesos.

**Solago:** Yo digo que probemos por la entrada de atrás.

**Maxi Blanco:** ¿Viste alguna entrada de atrás?

**Solago:** No. Pero todos los castillos tienen.

**Negro:** JAJAJA, es increíble la seguridad con la que habla.

**Tomy:** Eso lo investigarán en el siguiente stage.

*[FUNDIDO A NEGRO]*

> **STAGE 1 COMPLETADO — TRAS EL RASTRO DE GUNDREN**

## SISTEMA

- `puesto_cragmaw_descubierto = true`
- `puesto_cragmaw_alerta_inicial = true | false`
- `puesto_cragmaw_resolucion = sigilo | engaño | engaño_solago | ataque | sigilo_fallido | engaño_fallido | engaño_solago_fallido`
- `puesto_cragmaw_guardias_derrotados = true | false` (asignar `true` solo tras ganar la pelea)
- `puesto_cragmaw_alarma = true | false` (solo `true` si efectivamente tocaron el cuerno)
- `castillo_cragmaw_descubierto = true`
- `castillo_cragmaw_alerta = baja | alta`
- `castillo_cragmaw_identidad_mensajeros = true | false`
- `arana_negra_conexion_cragmaw = true`
- `stage_c3_s1_completado = true`
- Siguiente stage: **Capítulo 3, Stage 2 — El Castillo Cragmaw**.

**Notas:** Sigilo o Engaño exitosos evitan el combate. El plan de Solago solo puede ejecutarlo físicamente si vive. Los personajes muertos no pelean ni actúan físicamente, pero sus jugadores continúan participando en conversaciones meta. Los diálogos reactivos de combate requieren personaje vivo y seleccionado.
