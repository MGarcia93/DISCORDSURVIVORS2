# STEP 4 — GLASSTAFF, EL MAGO DE CRISTAL

## CINEMÁTICA — ENCUENTRO CON GLASSTAFF

*Una galería subterránea con columnas, estanterías y restos de muebles. Un hombre de túnicas oscuras sostiene un bastón de cristal.*

### SI FUE INTERCEPTADO
**[CONDICIÓN: glasstaff_posicion = interceptado]**

**Tomy:** Bueno, consiguieron cortarle el camino. Glasstaff se encuentra frente a ustedes, sin una salida inmediata.

**Glasstaff:** ¡Imposible! ¡Mis hombres debían detenerlos!

**Jhony:** Bueno, tus hombres están todos muertos.

**Negro:** JAJAJA, se quedó sin empleados.

**Glasstaff:** ¡MALDITOS SEAN!

### SI ESTÁN CERCA
**[CONDICIÓN: glasstaff_posicion = cerca]**

**Tomy:** Bueno, llegan justo cuando Glasstaff está intentando abrir una salida.

**Jhony:** ¡AHÍ ESTÁ EL HIJO DE PUTA!

**Glasstaff:** ¡Ustedes otra vez! ¡¿Es que nunca se cansan?!

**Negro:** ¡Y BUENO, DEJÁ DE CORRER!

### SI LLEVA VENTAJA
**[CONDICIÓN: glasstaff_posicion = lejos]**

*Glasstaff preparó símbolos mágicos en el suelo.*

**Tomy:** Bueno, como llegaron más tarde, Glasstaff tuvo tiempo de preparar sus defensas.

**Glasstaff:** ¡Por fin! Los estaba esperando.

**Negro:** Uh, mirá, ahora se hace el malo.

**Jhony:** Bueno, lo cagamos a palos igual.

## REVELACIÓN DE SU IDENTIDAD

**Glasstaff:** Soy Glasstaff, señor de la Marca Roja. Y ustedes han destruido todo lo que construí.

**Papafrita:** ¿Vos sos Iarno Albrek?

**Glasstaff:** ¿Dónde escucharon ese nombre?

**Maxi Blanco:** En las cartas que dejaste tiradas.

**Negro:** Bastante pelotudo para tener un escondite secreto.

**Glasstaff:** ¡SILENCIO!

**Tomy:** Bueno, con su reacción terminan de confirmar que Glasstaff e Iarno Albrek son la misma persona.

**Jhony:** Bueno, ahora sí. ¿Le pegamos?

**Tomy:** ¡PARÁ, QUE ESTÁ HABLANDO!

**Glasstaff:** ¡NO PERMITIRÉ QUE ARRUINEN MIS PLANES!

## COMBATE — JEFE

**Mecánicas propuestas:** hechizos a distancia; escudo mágico; bastón como foco; posible movimiento mágico corto; intento de huida al bajar su vida. Ajustar al sistema de combate.

- `interceptado`: no dispone de salida inmediata.
- `cerca`: empieza junto a una salida todavía cerrada.
- `lejos`: defensas preparadas y acceso a escape.

### DIÁLOGOS REACTIVOS

**[SI ACTIVA EL ESCUDO]**

**Glasstaff:** ¡NINGUNO DE USTEDES PODRÁ TOCARME!

**Negro:** ¡LA CONCHA DE TU MADRE, TIENE ESCUDO!

**Jhony:** ¡BUENO, ROMPÁMOSLO!

**[SI MAXI BLANCO USA CONJURO]**

**Glasstaff:** ¡¿QUÉ CLASE DE BRUJERÍA ES ESA?!

**Maxi Blanco:** Y... magia.

**Glasstaff:** ¡ESO NO ES MAGIA NORMAL!

**Maxi Blanco:** Ah, debe ser una de las que cambió el agente.

**Tomy:** ¡MAXI, CONCENTRATE EN EL COMBATE!

**[SI NEGRO ACIERTA ATAQUE FURTIVO]**

**Glasstaff:** ¡MALDITO PÁJARO!

**Negro:** ¡TOMÁ, PELOTUDO!

**[SI JHONY GOLPEA A GLASSTAFF]**

**Jhony:** ¡TOMÁ, HIJO DE PUTA!

**Glasstaff:** ¡ALEJATE DE MÍ!

**Jhony:** ¡VENÍ, QUE TODAVÍA NO TERMINÉ!

**[SI PAPAFRITA ROMPE EL ESCUDO]**

**Tomy:** Papafrita consigue romper la protección del mago.

**Papafrita:** ¡AHORA SÍ!

**Negro:** Bueno, ahora peguémosle antes de que ponga otro.

**[SI PAPASITO USA INSPIRACIÓN BÁRDICA]**

**Tomy:** Papasito inspira a sus compañeros.

**Glasstaff:** ¡¿QUÉ CLASE DE CANCIÓN ES ESA?!

**Papasito:** ¡CALLATE LA BOCA!

**Jhony:** JAJAJA, el primer bardo que inspira puteando.

**[SI SOLAGO BLOQUEA CONJURO]**

**Solago:** ¡NO PASÁS!

**Glasstaff:** ¡MALDITO GOBLIN!

**Negro:** ¡DALE, MURGANA, AGUANTÁ!

**[SI WARRIOR USA ESPORAS]**

**Glasstaff:** ¡¿QUÉ ES ESA NUBE?!

**Warrior:** Esporas, ura.

**Glasstaff:** ¡ME ESTÁN ARRUINANDO LOS CONJUROS!

## FASE FINAL — INTENTO DE HUIDA

**Glasstaff:** ¡BASTA! ¡ESTO NO TERMINA ACÁ!

**Jhony:** ¡EH, VOLVÉ, HIJO DE PUTA!

**Negro:** ¡NO LO DEJEN ESCAPAR!

**Tomy:** Bueno, Glasstaff intenta huir. Tienen una última oportunidad para detenerlo.

**[CONDICIÓN: glasstaff_escape_bloqueado = true]**

**Glasstaff:** ¡NO! ¡LA SALIDA!

**Negro:** ¡JAJAJA, TE CAGAMOS!

**Tomy:** Bueno, no puede escapar por acá. El combate continúa hasta que lo derroten o se rinda.

**[CONDICIÓN: glasstaff_escape_bloqueado = false]**

*Oportunidad de interrumpir la huida con ataques, control o bloqueo según reglas de combate.*

**[SI DETIENEN LA HUIDA]**

**Glasstaff:** ¡SUÉLTENME!

**Jhony:** ¡AHORA TE QUEDÁS ACÁ!

*El combate continúa.*

**[SI NO DETIENEN LA HUIDA]**

*Glasstaff escapa por los túneles.*

**Negro:** ¡LA CONCHA DE TU MADRE, SE ESCAPÓ!

**Jhony:** ¡DALE, SIGÁMOSLO!

**Tomy:** No llegan a alcanzarlo. Glasstaff consiguió escapar.

**SISTEMA:** `glasstaff_resultado=escapado`; finaliza el combate.

## RESOLUCIÓN AL DERROTARLO

### A — CAPTURARLO
**[CONDICIÓN: reducido sin golpe mortal]**

**Glasstaff:** ¡BASTA! ¡ME RINDO!

**Jhony:** Bueno, lo tenemos.

**Negro:** Ahora sí, que empiece a hablar.

**Tomy:** Bueno, consiguieron capturarlo vivo.

**SISTEMA:** `glasstaff_resultado=capturado`, `glasstaff_vivo=true`, `glasstaff_interrogatorio_disponible=true`.

### B — MATARLO
**[CONDICIÓN: golpe mortal y no capturado]**

*El bastón rueda por el suelo, sin brillo.*

**Tomy:** Bueno... Glasstaff está muerto.

**Jhony:** Bueno, listo.

**Papafrita:** Pará, ¿y ahora cómo averiguamos lo que sabe de la Araña Negra?

**Negro:** ¡Y BUENO, NO DIJISTE NADA ANTES!

**Tomy:** Bueno, todavía pueden revisar sus pertenencias.

**SISTEMA:** `glasstaff_resultado=muerto`, `glasstaff_vivo=false`, `glasstaff_interrogatorio_disponible=false`.

## DESPUÉS DEL COMBATE

**[CONDICIÓN: capturado]**

**Tomy:** Bueno, tienen a Glasstaff como prisionero. Pueden interrogarlo antes de volver a Phandalin.

**Jhony:** Bueno, que hable.

**Negro:** A ver qué sabe.

**[CONDICIÓN: muerto]**

**Tomy:** Bueno, aunque Glasstaff murió, todavía tienen sus documentos y las cartas relacionadas con la Araña Negra.

**Maxi Blanco:** Por lo menos no nos quedamos sin ninguna pista.

**Jhony:** ¿Y el bastón?

**Tomy:** Lo pueden recuperar.

**Jhony:** Bien.

**[CONDICIÓN: escapado]**

**Tomy:** Bueno, Glasstaff se escapó, pero ya destruyeron la organización que tenía en Phandalin.

**Negro:** Bueno, algo es algo.

**Jhony:** Pero al mago lo tenemos que encontrar después.

**Tomy:** Puede que vuelvan a cruzárselo.

**SISTEMA:** Step 4 completado. Siguiente: Step 5 — Las consecuencias de Glasstaff.

**FLAGS:** `glasstaff_resultado=capturado|muerto|escapado`; `glasstaff_vivo`; `glasstaff_interrogatorio_disponible`; `glasstaff_baston_obtenido` se resuelve después; conservar `glasstaff_escape_bloqueado`.
