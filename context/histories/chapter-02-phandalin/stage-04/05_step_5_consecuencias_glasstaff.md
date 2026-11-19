# STEP 5 — LAS CONSECUENCIAS DE GLASSTAFF

## INICIO

*El grupo se reúne tras el combate, entre los restos de la galería.*

**Tomy:** Bueno, ya resolvieron el enfrentamiento con Glasstaff. Ahora vamos a ver qué pueden averiguar antes de regresar a Phandalin.

## RUTA A — GLASSTAFF CAPTURADO

**[CONDICIÓN: glasstaff_resultado = capturado]**

*Glasstaff está atado a una columna y su bastón fuera de alcance.*

**Jhony:** Bueno, ahora hablá.

**Glasstaff:** No tengo nada que decirles.

**Negro:** Uh, arrancamos bien.

**Papafrita:** Pará, podemos preguntarle por la Araña Negra.

**Maxi Blanco:** Che, Tomi, ¿podemos interrogarlo?

**Tomy:** Sí, Don. Justamente lo capturaron vivo para eso.

### DECISIÓN A — PERSUADIRLO

*Prueba de Persuasión. Solo personajes vivos y disponibles.*

**[ÉXITO]**

**Glasstaff:** Está bien... Les diré lo que sé. Pero no esperen que la Araña Negra me proteja si hablo.

**Jhony:** Bueno, entonces hablá.

**Glasstaff:** La Araña Negra busca la Cueva del Eco de las Olas. Cree que allí encontrará la Forja de los Conjuros.

**Papafrita:** Ah, entonces todo esto tiene que ver con la mina perdida.

**Tomy:** Exactamente.

**Glasstaff:** Los goblins Cragmaw también trabajan para él. Su rey tiene información sobre el paradero de Gundren Rockseeker.

**Negro:** Bueno, por fin una pista que sirve.

**SISTEMA:** `glasstaff_interrogatorio_exito=true`; `pista_cueva_eco=true`; `pista_rey_cragmaw=true`.

**[FALLO]**

**Glasstaff:** No pienso decirles nada.

**Jhony:** ¡DALE, HIJO DE PUTA!

**Tomy:** Bueno, no consiguen hacerlo hablar, pero todavía tienen las cartas que encontraron en el despacho.

**SISTEMA:** `glasstaff_interrogatorio_exito=false`.

### DECISIÓN B — INTIMIDARLO: PAPAFRITA O SOLAGO

*En vez de amenazas físicas, el grupo lo amenaza con dejarlo escuchando a uno de sus compañeros. Solo puede ejecutar la escena alguien vivo y capaz de participar.*

**Jhony:** Para mí lo apretamos un poquito y habla.

**Negro:** Pará, tengo una idea mejor.

**Glasstaff:** ¡No conseguirán intimidarme!

**Negro:** Bueno, entonces te dejamos encerrado con Papafrita.

**Glasstaff:** ¿Y eso qué debería significar?

**Maxi Blanco:** También podemos dejarte con Solago.

**Solago:** ¿Y yo qué hice?

**Jhony:** JAJAJA, nada, boludo.

#### OPCIÓN B1 — DEJARLO CON PAPAFRITA

**[CONDICIÓN: Papafrita está vivo y puede participar]**

**Negro:** Bueno, si no querés hablar, te dejamos con Papafrita.

**Glasstaff:** ¿Y qué va a hacerme ese enano?

**Papafrita:** Pará, primero quiero entender una cosa. ¿Vos eras de la Alianza de los Lores, no?

**Glasstaff:** Sí, ¿y qué?

**Papafrita:** Bueno, entonces explicame cómo pasaste de ser un representante de la Alianza a dirigir una banda de chorros en un sótano.

**Glasstaff:** ¡Eso no es asunto tuyo!

**Papafrita:** No, pero escuchame. Tenías todo un pueblo para controlar y lo primero que hiciste fue poner a tus hombres a apretar comerciantes. ¿No pensaste que eventualmente alguien iba a venir a cagarte a palos?

**Glasstaff:** ¡MIS PLANES ERAN MUCHO MÁS COMPLEJOS!

**Papafrita:** ¡BUENO, PERO TE SALIERON PARA EL ORTO! Porque encima mandaste a tus guardias de a grupos separados. Nosotros venimos matando Redbrands desde que entramos al pueblo y vos seguías mandando más.

**Negro:** JAJAJA, le está haciendo una devolución de la campaña.

**Papafrita:** ¡Y OTRA COSA! ¿Cómo vas a dejar las cartas de la Araña Negra arriba del escritorio? ¡SI SOS EL JEFE DE UNA ORGANIZACIÓN CRIMINAL!

**Glasstaff:** ¡NO TENÍAN QUE ENTRAR A MI DESPACHO!

**Papafrita:** ¡PERO ENTRAMOS! ¡Y ENCIMA TENÍAS UNA SALIDA SECRETA Y TE ALCANZAMOS IGUAL!

**Glasstaff:** ¡BASTA!

**Papafrita:** No, pará, porque lo del bastón también. ¡Te hacés llamar Glasstaff para que nadie sepa quién sos y andás con un bastón de cristal que te identifica en todos lados!

**Jhony:** JAJAJA, es verdad.

*Pasan varios minutos.*

**Papafrita:** Y después está lo de los prisioneros. ¿Para qué los tenías encerrados? ¡Si lo único que conseguiste fue que viniéramos a rescatarlos y nos enteráramos de más cosas!

**Glasstaff:** ¡POR FAVOR, CALLATE!

**Papafrita:** ¡PARÁ, QUE TODAVÍA NO TERMINÉ! ¡TE FALTA LO DE LOS BUGBEARS!

**Glasstaff:** ¡ESTÁ BIEN! ¡VOY A HABLAR! ¡LES VOY A CONTAR TODO LO DE LA ARAÑA NEGRA!

**Negro:** JAJAJAJA, ¡LO HIZO MIERDA!

**Maxi Blanco:** Che, Tomi, ¿esto cuenta como intimidación o como crítica constructiva?

**Tomy:** El tipo se rindió para que Papafrita deje de explicarle su propia historia.

**Papafrita:** ¡PERO SI TODAVÍA ME FALTABAN UN MONTÓN DE COSAS!

**Glasstaff:** ¡NOOOOO!

**SISTEMA:** `glasstaff_metodo_interrogatorio=papafrita`.

#### OPCIÓN B2 — DEJARLO CON SOLAGO

**[CONDICIÓN: Solago está vivo y puede participar]**

**Negro:** Bueno, si no querés escuchar a Papafrita, te dejamos con Solago.

**Glasstaff:** ¿Y ese qué va a hacerme?

**Solago:** Bueno, ¿sabés todo lo que tuve que aguantar con estos hijos de puta?

**Glasstaff:** ¿Qué?

**Solago:** Para empezar, me metieron en un mundo de League of Legends y me empezaron a decir murganeo.

**Glasstaff:** ¿Qué es un murganeo?

**Solago:** ¡NO IMPORTA! ¡LA COSA ES QUE ME BARDEABAN TODO EL TIEMPO!

**Negro:** JAJAJA, por algo será.

**Solago:** ¡CALLATE, PELOTUDO! ¡ESTOY CONTANDO!

**Solago:** Después aparece Yorick, me confunde con uno de sus bichos y encima me tengo que cagar a palos con él.

**Glasstaff:** Bueno, pero eso no parece tan...

**Solago:** ¡Y ESPERÁ! ¡QUE DESPUÉS ME EMPEZARON A JODER CON MI JERMU!

**Glasstaff:** ¿Tu qué?

**Solago:** ¡MI JERMU, BOLUDO! ¡QUE SEGÚN ELLOS NO ME DEJA HACER NADA!

**Negro:** JAJAJA, ¿y es mentira?

**Solago:** ¡SÍ, PELOTUDO!

*Pasan varios minutos.*

**Solago:** ¡Y CUANDO POR FIN TERMINAMOS TODO ESO, ME MANDAN A ESTE MUNDO Y ME HACEN GOBLIN!

**Glasstaff:** ¿No eras un goblin antes?

**Solago:** ¡NO, PELOTUDO! ¡ME HICIERON ASÍ PORQUE SOY PETISO Y TENGO DIENTES GRANDES!

**Glasstaff:** Ah...

**Solago:** ¡Y ENCIMA ME HICIERON PALADÍN! ¡AHORA TENGO QUE CUIDAR A TODOS ESTOS HIJOS DE PUTA QUE NO PARAN DE BARDEARME!

**Glasstaff:** Entiendo...

**Solago:** ¡NO, NO ENTENDÉS! ¡PORQUE ENCIMA EL NEGRO SE LA PASA DICIÉNDOME QUE NO SÉ JUGAR!

**Negro:** ¡Y BUENO, SI NO SABÉS QUÉ BOTONES APRETAR!

**Solago:** ¡CALLATE LA BOCA!

**Glasstaff:** ¿Puedo decir algo?

**Solago:** ¡PARÁ, QUE TODAVÍA ME FALTA CONTARTE LO DE LA DONCELLA!

**Glasstaff:** ¡NO! ¡POR FAVOR! ¡YA ENTENDÍ!

**Solago:** ¡Y DESPUÉS ESTÁ LO DEL ESCUDO! ¡PORQUE YO LOS DEFIENDO Y ENCIMA ME DICEN QUE NO SIRVO PARA NADA!

**Glasstaff:** ¡ESTÁ BIEN! ¡LES VOY A CONTAR TODO LO QUE QUIERAN!

**Negro:** JAJAJAJA, ¡LO VOLVIÓ LOCO!

**Solago:** ¡PERO SI TODAVÍA NO TERMINÉ!

**Glasstaff:** ¡POR FAVOR, NO QUIERO ESCUCHAR NADA MÁS!

**Maxi Blanco:** Che, Tomi, ¿no se supone que el paladín tiene que proteger a la gente?

**Tomy:** Sí.

**Maxi Blanco:** Bueno, a este lo está haciendo mierda.

**Tomy:** ¡MAXI, EL TIPO YA CONFESÓ! ¡SÁQUENLO DE AHÍ!

**Solago:** ¡Y BUENO, SI ME PREGUNTÓ!

**Glasstaff:** ¡YO NO TE PREGUNTÉ NADA!

**SISTEMA:** `glasstaff_metodo_interrogatorio=solago`.

#### CONFESIÓN COMÚN TRAS B1 O B2

**Glasstaff:** ¡LA ARAÑA NEGRA ESTÁ BUSCANDO UNA MINA ANTIGUA! ¡LOS CRAGMAW TIENEN INFORMACIÓN SOBRE GUNDREN! ¡ESO ES TODO!

**Tomy:** Bueno, Glasstaff termina confesando.

**SISTEMA:** `glasstaff_interrogatorio_exito=true`; `pista_rey_cragmaw=true`; `pista_cueva_eco=true`.

**[CONDICIÓN: Papafrita y Solago no pueden participar]**

*Se utiliza una prueba de Intimidación convencional, sin intervención física de personajes muertos. Éxito: revela las mismas pistas; fallo: guarda `glasstaff_interrogatorio_exito=false`.*

### DESTINO DEL PRISIONERO

**Tomy:** Bueno, ahora tienen que decidir qué hacer con el prisionero.

**Jhony:** ¿Lo llevamos al pueblo?

**Tomy:** Pueden entregarlo a las autoridades de Phandalin.

**Negro:** Bueno, que se hagan cargo ellos.

*Sacan a Glasstaff bajo custodia.*

**SISTEMA:** `glasstaff_destino=entregado_phandalin`; `glasstaff_resultado=capturado`.

## RUTA B — GLASSTAFF MUERTO

**[CONDICIÓN: glasstaff_resultado = muerto]**

**Tomy:** Bueno, Glasstaff está muerto. Ya no pueden interrogarlo.

**Jhony:** Bueno, revisémoslo.

**Negro:** ¡NO PERDÉS UNA, BOLUDO!

**Jhony:** ¡Y BUENO, ESTÁ MUERTO! ¡NO LO VA A NECESITAR!

**Papafrita:** Igual conviene buscar documentos. Capaz llevaba algo de la Araña Negra.

**Tomy:** Bueno, pueden revisar sus pertenencias.

**Tomy:** Encuentran elementos de alquimia y un objeto con el símbolo de la Alianza de los Lores.

**Maxi Blanco:** Bueno, otra prueba de que era Iarno.

**Jhony:** ¿Y el bastón?

**Tomy:** También pueden recuperarlo.

**Jhony:** Bien.

**Negro:** JAJAJA, estaba esperando eso desde que empezó la pelea.

**Papafrita:** Por lo menos tenemos la carta de la Araña Negra que encontramos antes.

**Tomy:** Sí. Aunque Glasstaff murió, esa información sigue siendo válida.

**Negro:** Bueno, seguimos buscando al otro entonces.

**SISTEMA:** `glasstaff_pertenencias_revisadas=true`; `glasstaff_baston_obtenido=true`; `glasstaff_prueba_alianza=true`. La carta del despacho se conserva.

## RUTA C — GLASSTAFF ESCAPÓ

**[CONDICIÓN: glasstaff_resultado = escapado]**

*El túnel de salida continúa hacia una zona derrumbada.*

**Jhony:** ¡LA CONCHA DE TU MADRE! ¡SE NOS FUE!

**Negro:** ¡Y BUENO, YA ESTÁ, BOLUDO!

**Papafrita:** Igual, si escapó, puede avisarle a la Araña Negra que estamos buscándolo.

**Tomy:** Sí, esa es una posibilidad.

**Maxi Blanco:** Che, Tomi, ¿puede aparecer de nuevo?

**Tomy:** Puede ser, Don. Depende de lo que pase después.

**Negro:** Bueno, cuando lo encontremos de vuelta lo cagamos a palos.

**Tomy:** Bueno, aunque escapó, todavía pueden revisar los objetos que quedaron en la sala.

**Jhony:** ¿Y el bastón?

**Tomy:** Se lo llevó.

**Jhony:** ¡LA CONCHA DE TU MADRE!

**Negro:** JAJAJA, te cagó el botín.

**SISTEMA:** `glasstaff_fuga_confirmada=true`; `glasstaff_baston_obtenido=false`; `glasstaff_reaparicion_posible=true`.

## CONTINUACIÓN COMÚN — REGRESO A PHANDALIN

**Tomy:** Bueno, después de todo lo que pasó, regresan a Phandalin. La gente empieza a enterarse de que los Redbrands fueron derrotados.

**Negro:** Bueno, salvamos el pueblo.

**Jhony:** ¿Y nos van a pagar algo?

**Maxi Blanco:** JAJAJA, no terminamos de salir y ya querés cobrar.

**Jhony:** ¡Y BUENO, NOS COSTÓ UNA BANDA!

**[CONDICIÓN: mirna_rescatada = true]**

**Mirna Dendrar:** ¡Son ustedes! Gracias por sacarnos de ese lugar. Pudimos regresar sanos y salvos.

**Tomy:** Bueno, Mirna les agradece nuevamente. Su familia está a salvo.

**Negro:** Bueno, por lo menos terminó bien.

## REACCIÓN DE SILDAR

**[CONDICIÓN: sildar_estado = rescatado Y glasstaff_resultado = capturado]**

**Sildar:** ¿Iarno...? ¿Vos eras Glasstaff?

**Glasstaff:** Sildar...

**Sildar:** Te estábamos buscando. Y resulta que estabas dirigiendo a esos criminales.

**Jhony:** Bueno, bastante hijo de puta tu amigo.

**Sildar:** Tendrá que responder por lo que hizo.

**[CONDICIÓN: sildar_estado = rescatado Y glasstaff_resultado = muerto]**

**Sildar:** ¿Iarno era Glasstaff? No puedo creerlo.

**Tomy:** Bueno, Sildar recibe la noticia de que Iarno murió durante el enfrentamiento.

**Sildar:** Es una desgracia, pero sus crímenes no podían continuar.

**[CONDICIÓN: sildar_estado = rescatado Y glasstaff_resultado = escapado]**

**Sildar:** ¿Iarno era Glasstaff y consiguió escapar?

**Jhony:** Y... sí.

**Sildar:** Tendré que informar a la Alianza de los Lores. No podemos permitir que continúe operando.

**[CONDICIÓN: sildar_estado != rescatado]** *Se omite Sildar.*

## FINAL

**Tomy:** Bueno, con Glasstaff fuera del control de Phandalin, los Redbrands ya no representan la misma amenaza para el pueblo.

**Negro:** Bueno, ¿y ahora qué?

**Papafrita:** Todavía tenemos que encontrar a Gundren y averiguar qué está haciendo la Araña Negra.

**Jhony:** Bueno, vamos a buscarlo.

**Maxi Blanco:** Che, Tomi, ¿ahora sí termina el capítulo?

**Tomy:** Todavía falta cerrar un par de cosas.

**Negro:** ¡LA CONCHA DE TU MADRE, NO TERMINA MÁS!

**Tomy:** ¡SON CUATRO CAPÍTULOS, YA SE LOS DIJE!

**SISTEMA:** Step 5 completado. `phandalin_redbrands_derrotados=true`. Siguiente: Step 6 — El cierre de Phandalin.

**NOTAS:** Conservar resultados de Sildar y Mirna, cartas, pistas y bajas. La confesión no es obligatoria para continuar.
