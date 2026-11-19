# STEP 3 — LA PERSECUCIÓN DE GLASSTAFF

## INICIO

*El grupo llega a una bifurcación: un corredor asciende a las ruinas; otro desciende hacia una puerta de hierro.*

**Tomy:** Bueno, llegan a un cruce. Hay dos caminos y no saben por cuál escapó Glasstaff.

**Jhony:** Bueno, nos dividimos.

**Negro:** ¡NO, BOLUDO! ¡DESPUÉS NOS MATAN POR SEPARADO!

**Papafrita:** Pará, podríamos buscar huellas o alguna señal de por dónde pasó.

**Jhony:** Bueno, hagamos eso.

**Solago:** Si quiere escapar, tiene que llegar a una salida. No hace falta correrle atrás todo el tiempo.

**Jhony:** Eso. Le cortamos el camino.

**Negro:** Pará, ¿Solago tiró una buena?

**Solago:** Y sí. El problema es que ustedes no me escuchan.

**Papafrita:** Una idea buena y ya quiere dirigir la campaña.

**Solago:** Y... viendo cómo vienen ustedes...

*Son propuestas de los jugadores por Discord, incluso si sus fichas murieron. No revelan la ruta correcta ni ejecutan el atajo: el jugador conserva ambas opciones y un aventurero vivo debe realizar la prueba correspondiente.*

**Tomy:** Pueden investigar el pasillo o intentar adelantarse para cortarle la salida.

## DECISIÓN

### OPCIÓN A — SEGUIR EL RASTRO

*Prueba de Supervivencia o Investigación; dificultad modificada por `glasstaff_ventaja_persecucion`.*

**[ÉXITO]**

*Hay marcas recientes en el polvo y una puerta que todavía se balancea.*

**Tomy:** Bueno, encuentran huellas que conducen al corredor de las ruinas. Parece que Glasstaff pasó hace muy poco.

**Negro:** ¡LISTO, VAMOS!

**Jhony:** ¡DALE, QUE LO AGARRAMOS!

**SISTEMA:** `glasstaff_rastro_encontrado=true`, `glasstaff_posicion=cerca`.

**[FALLO]**

*Pierden minutos buscando señales.*

**Tomy:** Bueno, no consiguen identificar las huellas. Cuando finalmente encuentran señales del mago, ya les lleva más ventaja.

**Negro:** ¡LA CONCHA DE TU MADRE!

**Jhony:** ¡Y BUENO, CORRAMOS!

**SISTEMA:** `glasstaff_rastro_encontrado=false`, `glasstaff_posicion=lejos`.

### OPCIÓN B — CORTARLE EL CAMINO

**Jhony:** Para mí está tratando de salir de acá.

**Negro:** Y sí, boludo, se está escapando.

**Jhony:** ¡BUENO, ENTONCES VAMOS A LA SALIDA!

**Tomy:** Bueno, pueden intentar encontrar un atajo.

*Prueba de Percepción o Investigación; dificultad modificada por `glasstaff_ventaja_persecucion`.*

**[ÉXITO]**

*Una escalera de servicio lleva a una galería superior.*

**Tomy:** Bueno, consiguen adelantarse. Escuchan los pasos de Glasstaff detrás de una puerta cercana.

**Maxi Blanco:** Mirá, le encontramos el atajo.

**Negro:** ¡DALE, ANTES DE QUE SE NOS VAYA!

**SISTEMA:** `glasstaff_atajo_encontrado=true`, `glasstaff_posicion=interceptado`.

**[FALLO]**

*El corredor termina bloqueado por escombros.*

**Jhony:** ¡LA CONCHA DE TU MADRE!

**Negro:** ¡VISTE, BOLUDO! ¡NOS METIMOS POR CUALQUIER LADO!

**Tomy:** Bueno, tienen que retroceder y retomar la persecución.

**Jhony:** ¡DALE, VOLVAMOS!

**SISTEMA:** `glasstaff_atajo_encontrado=false`, `glasstaff_posicion=lejos`.

## CONSECUENCIAS

**[CONDICIÓN: glasstaff_posicion = interceptado]**

*Glasstaff aparece del otro lado de una puerta y se topa con los aventureros.*

**Glasstaff:** ¡¿CÓMO LLEGARON ANTES QUE YO?!

**Negro:** ¡JA! ¡TE CAGAMOS!

**Jhony:** Bueno, ahora no te vas a ningún lado.

**Tomy:** Bueno, lograron cerrarle el paso. Glasstaff no tiene una salida inmediata.

**SISTEMA:** `glasstaff_escape_bloqueado=true`.

**[CONDICIÓN: glasstaff_posicion = cerca]**

*Glasstaff intenta abrir una puerta reforzada.*

**Glasstaff:** ¡MALDITA SEA!

**Jhony:** ¡AHÍ ESTÁ!

**Negro:** ¡DALE, QUE LO TENEMOS!

**Tomy:** Bueno, todavía pueden alcanzarlo antes de que abra la puerta.

**SISTEMA:** `glasstaff_escape_bloqueado=false`.

**[CONDICIÓN: glasstaff_posicion = lejos]**

*Encuentran una puerta de hierro abierta.*

**Tomy:** Bueno, llegan bastante después que Glasstaff. Escuchan que está preparando algo más adelante.

**Jhony:** ¡LA CONCHA DE TU MADRE!

**Negro:** ¡DALE, NO PAREMOS!

**Papafrita:** Ojo, que si sabe que lo estamos siguiendo capaz prepara alguna trampa.

**SISTEMA:** `glasstaff_escape_bloqueado=false`.

## ESTADO DEL GRUPO

**[CONDICIÓN: 1 <= personajes_vivos_combate <= 3]**

**Tomy:** Bueno, tengan cuidado. Con los personajes que les quedan, enfrentarse a Glasstaff puede ser complicado.

**Maxi Blanco:** Che, Tomi, ¿y si intentamos hablar con él?

**Tomy:** Pueden hacerlo, Don.

**Jhony:** Bueno, primero lo encontramos.

**[CONDICIÓN: personajes_vivos_combate = 0]**

*No se inicia la persecución: estado de derrota por falta de combatientes.*

## FINAL

**Tomy:** Bueno, ya lo encontraron o están muy cerca de hacerlo. A partir de ahora, lo que pase depende de cómo encaren el enfrentamiento.

**Jhony:** ¿Podemos capturarlo?

**Tomy:** Sí.

**Negro:** ¿Y matarlo?

**Tomy:** También.

**Papafrita:** Conviene interrogarlo. Todavía no sabemos todo lo que está haciendo la Araña Negra.

**Negro:** Bueno, vemos si se deja.

**Tomy:** ¡PERO NO LO MATEN ANTES DE INTENTAR HABLAR!

**Jhony:** Bueno, bueno.

**SISTEMA:** Step 3 completado. Siguiente: Step 4 — Glasstaff, el Mago de Cristal.

**FLAGS:** `glasstaff_rastro_encontrado` o `glasstaff_atajo_encontrado` según ruta; `glasstaff_posicion=interceptado|cerca|lejos`; `glasstaff_escape_bloqueado=true|false`; conservar ventajas previas.
