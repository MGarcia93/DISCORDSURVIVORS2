# STEP 2 — LOS ÚLTIMOS REDBRANDS

## ANTES DEL COMBATE

*En un túnel estrecho, se escuchan pasos y una puerta que se cierra.*

### SI PERSIGUIERON INMEDIATAMENTE
**[CONDICIÓN: glasstaff_persecucion = inmediata]**

*Los Redbrands apenas están cargando cajas para una barricada.*

**Tomy:** Bueno, como salieron detrás de Glasstaff enseguida, encuentran a sus hombres todavía organizando la defensa.

**Redbrand:** ¡APÚRENSE, QUE EL JEFE DIJO QUE...!

**Redbrand:** ¡LA PUTA MADRE!

**Negro:** JAJAJA, llegamos temprano.

**Jhony:** Bueno, los agarramos en bolas.

**Redbrand:** ¡¿CÓMO LLEGARON TAN RÁPIDO?!

**Maxi Blanco:** Che, Tomi, ¿tenían tiempo para armar todo esto?

**Tomy:** Sí. Pero ustedes no les dieron tiempo.

*Ventaja táctica de defensa incompleta, según sistema.*

### SI SE DEMORARON
**[CONDICIÓN: glasstaff_persecucion = demorada]**

*Los Redbrands los esperan con ballestas tras una barricada.*

**Tomy:** Bueno, como se quedaron revisando el despacho, los Redbrands tuvieron tiempo de preparar una defensa.

**Redbrand:** ¡AHÍ ESTÁN! ¡NO LOS DEJEN PASAR!

**Jhony:** ¡LA CONCHA DE TU MADRE!

**Negro:** ¡VISTE! ¡POR QUEDARNOS REVISANDO TODO!

**Jhony:** ¡PERO SI YO QUERÍA SEGUIR!

**Maxi Blanco:** Bueno, por lo menos nos llevamos cosas.

**Negro:** ¡Y AHORA NOS VAN A LLENAR DE FLECHAS, BOLUDO!

*Los guardias aprovechan cobertura.*

## COMBATE

**Enemigos:** Redbrands con espadas y ballestas; veterano Redbrand. Cantidades ajustadas a combatientes disponibles.

*Los personajes muertos no ejecutan acciones físicas.*

**[SI EL VETERANO ORDENA DEFENDER LA SALIDA]**

**Veterano Redbrand:** ¡PROTEJAN LA SALIDA! ¡EL JEFE NECESITA TIEMPO!

**Jhony:** ¡DALE, QUE SE NOS ESCAPA!

**Negro:** ¡Y BUENO, PEGÁ EN VEZ DE GRITAR!

**[SI NEGRO ELIMINA A UN ENEMIGO CON EL ARCO]**

**Negro:** ¡TOMÁ, HIJO DE PUTA!

**Jhony:** Bueno, uno menos.

**[SI JHONY GOLPEA AL VETERANO]**

**Veterano Redbrand:** ¡MALDITO MONJE!

**Jhony:** ¡VENÍ, QUE TODAVÍA ME QUEDAN DOS MANOS!

**[SI PAPAFRITA ROMPE LA BARRICADA]**

**Tomy:** Papafrita rompe parte de la defensa enemiga.

**Negro:** Bueno, por lo menos sirve para demoler.

**Papafrita:** ¡Y BUENO, ESTOY ABRIENDO CAMINO!

**[SI SOLAGO PROTEGE A UN ALIADO]**

**Solago:** ¡YO LOS CUBRO!

**Jhony:** Bueno, dale, aguantá que tenemos que pasar.

**[SI PAPASITO USA APOYO]**

**Tomy:** Papasito refuerza a sus compañeros.

**Maxi Blanco:** Mirá, al final el bardo está haciendo algo.

**Papasito:** ¡CALLATE LA BOCA!

**[SI WARRIOR CONTROLA CON ESPORAS]**

**Veterano Redbrand:** ¡NO PUEDO VER NADA!

**Warrior:** Y bueno, ura.

**Jhony:** JAJAJA, los dejó a todos perdidos.

## DESPUÉS DEL COMBATE

*El último Redbrand cae. Hay una puerta reforzada al final del túnel. Un Redbrand herido sigue consciente.*

**Tomy:** Bueno, derrotaron a los últimos guardias. Más adelante escuchan pasos que se alejan.

**Jhony:** ¡ES EL MAGO, DALE!

**Negro:** ¡VAMOS, BOLUDO!

**Redbrand herido:** No... no lo van a alcanzar...

**Papafrita:** ¿Por dónde se fue?

**Redbrand herido:** Tiene... otra salida...

**Jhony:** ¡LA CONCHA DE TU MADRE!

### DIÁLOGO APROBADO — ANÉCDOTA DEL ESCRITORIO DE TOMY

**Maxi Blanco:** Che, Tomi, ¿cuántas salidas tiene este tipo?

**Tomy:** Es el jefe de una organización que opera desde un escondite secreto.

**Maxi Blanco:** Bueno, pero parece una estación de Tokio.

**Tomy:** Dale, tampoco es para tanto.

**Negro:** ¡Y VOS QUÉ VAS A SABER, SI NO VINISTE CON NOSOTROS PORQUE TE CAGARON CON UN ESCRITORIO!

**Tomy:** ¡NO ME CAGARON CON NADA, BOLUDO!

**Maxi Blanco:** JAJAJA, dos millones de pesos por un escritorio.

**Tomy:** ¡ES UN BUEN ESCRITORIO!

**Negro:** ¡DOS MILLONES Y ENCIMA TARDÓ UN AÑO EN LLEGAR!

**Maxi Blanco:** JAJAJA, te podrías haber venido a Japón.

**Tomy:** ¡QUE NO FUE POR EL ESCRITORIO, LA CONCHA DE SU MADRE!

**Negro:** Bueno, pero está bueno el escritorio, ¿no?

**Tomy:** ¡SÍ, ESTÁ BUENO, PELOTUDO!

**Maxi Blanco:** Bueno, cuando encontremos a Glasstaff le preguntamos dónde compró el suyo.

**Tomy:** ¡MAXI, SE LES ESTÁ ESCAPANDO EL JEFE! ¡DEJEN DE HABLAR DE MI ESCRITORIO!

**Jhony:** No, pará, ¿seguimos persiguiendo al mago o nos vamos a comprar muebles?

**Negro:** JAJAJA, dale, vamos que se escapa.

**Tomy:** ¡POR FIN, LA CONCHA DE SUS MADRES!

## CONSECUENCIA DE LA PERSECUCIÓN

**[CONDICIÓN: glasstaff_persecucion = inmediata]**

**Tomy:** Bueno, por haber salido enseguida, todavía están bastante cerca de Glasstaff.

**Negro:** ¡DALE, QUE LO AGARRAMOS!

**SISTEMA:** `glasstaff_ventaja_persecucion=true`.

**[CONDICIÓN: glasstaff_persecucion = demorada]**

**Tomy:** Bueno, Glasstaff les lleva bastante ventaja.

**Negro:** ¡Y BUENO, AHORA CORRAMOS!

**Jhony:** ¡DALE!

**SISTEMA:** `glasstaff_ventaja_persecucion=false`.

## FINAL

*Una bifurcación conecta las ruinas superiores y una puerta de hierro.*

**Tomy:** Bueno, llegan a un cruce. Escuchan movimiento, pero no alcanzan a distinguir por cuál de los dos caminos fue Glasstaff.

**Jhony:** ¿Y ahora?

**Tomy:** Van a tener que seguirle el rastro.

**Negro:** Bueno, vamos a buscarlo.

**SISTEMA:** Step 2 completado. `glasstaff_guardias_derrotados=true`. Siguiente: Step 3 — La persecución de Glasstaff.
