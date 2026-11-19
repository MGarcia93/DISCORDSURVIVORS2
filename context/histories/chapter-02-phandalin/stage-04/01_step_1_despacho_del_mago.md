# STEP 1 — EL DESPACHO DEL MAGO

## ANTES DEL EVENTO

*Después del descanso, el grupo avanza hacia una zona más cuidada del escondite. Las paredes están revestidas de madera y hay alfombras sobre el suelo de piedra.*

**Tomy:** Bueno, llegan a un pasillo que parece diferente al resto del escondite. Hay una puerta de madera bastante elegante al fondo.

**Negro:** Bueno, acá vive el jefe.

**Jhony:** ¿La tiramos abajo?

**Papafrita:** Pará, capaz podemos escuchar primero.

**Negro:** Uh, ya empezamos.

*Del otro lado se escucha una voz masculina.*

**Voz desconocida:** ¡¿CÓMO QUE NO QUEDAN GUARDIAS?!

**Redbrand:** Señor, los aventureros entraron al escondite. Derrotaron a los hombres de la prisión y a los refuerzos.

**Voz desconocida:** ¡INÚTILES! ¡PREPAREN LA SALIDA!

**Jhony:** Bueno, se quiere tomar el palo.

**Maxi Blanco:** Che, Tomi, ¿este es el jefe?

**Tomy:** Todavía no abrieron la puerta.

**Negro:** Bueno, abramos.

## ENTRADA AL DESPACHO

*El grupo abre la puerta y encuentra una habitación con una cama, un escritorio lleno de documentos y un pequeño laboratorio de alquimia. Un Redbrand armado está junto al escritorio.*

**Redbrand:** ¡USTEDES!

**Jhony:** Hola.

**Redbrand:** ¡NO VAN A PASAR DE ACÁ!

**Negro:** Pero si ya pasamos, boludo.

**Tomy:** Bueno, el guardia saca su espada.

### COMBATE BREVE — GUARDIA DEL DESPACHO

*Comienza el combate contra el Redbrand y los refuerzos que todavía custodian el despacho. Las intervenciones físicas requieren personajes vivos y activos.*

**[SI JHONY ELIMINA AL GUARDIA]**

**Jhony:** Bueno, listo.

**Negro:** El discurso le duró poco.

**[SI PAPAFRITA REALIZA UN ATAQUE FUERTE]**

**Redbrand:** ¡¿QUÉ MIERDA LE PASA A ESE ENANO?!

**Papafrita:** ¡VENÍ QUE TE EXPLICO!

**Negro:** No, no le preguntes que arranca.

## DESPUÉS DEL COMBATE

**Tomy:** Bueno, derrotaron al guardia, pero Glasstaff ya no está en la habitación.

**Jhony:** ¡LA CONCHA DE TU MADRE! ¿Se escapó?

**Tomy:** Todavía no saben.

**Negro:** Bueno, revisemos.

**Jhony:** ¡ESO VENÍA DICIENDO YO DESDE QUE ENTRAMOS!

**Papafrita:** A ver qué dicen esos papeles.

**Tomy:** Hay una carta firmada por la Araña Negra. Dice que Glasstaff debe mantener ocupados a los aventureros que puedan interferir con sus planes.

**Maxi Blanco:** Otra vez ese.

**Negro:** O sea que ya nos estaban esperando.

**Jhony:** Bueno, medio tarde para avisarles.

## LA IDENTIDAD DE GLASSTAFF

**Tomy:** También encuentran correspondencia dirigida a Iarno Albrek.

**[CONDICIÓN: sildar_estado = rescatado]**

**Tomy:** Ese nombre les resulta familiar. Sildar les había hablado de Iarno, un miembro de la Alianza de los Lores desaparecido en Phandalin.

**Papafrita:** Pará, ¿entonces Glasstaff es el tipo que estaban buscando?

**Tomy:** Es lo que sugieren los documentos.

**Jhony:** Ah, mirá qué hijo de puta.

**[CONDICIÓN: sildar_estado != rescatado]**

**Papafrita:** ¿Y quién es Iarno Albrek?

**Tomy:** Por los documentos, parece que era representante de la Alianza de los Lores.

**Negro:** ¿Y terminó manejando una banda de chorros?

**Tomy:** Eso parece.

**Jhony:** Buen cambio de laburo.

## EL PASADIZO

*Detrás de una estantería hay una puerta entreabierta.*

**Tomy:** Bueno, parece que Glasstaff utilizó una salida secreta.

**Negro:** ¡Y BUENO, VAMOS A BUSCARLO!

**Jhony:** ¡DALE, ANTES DE QUE SE ESCAPE!

**Papafrita:** Pará, primero tendríamos que asegurarnos de que no haya trampas.

**Negro:** ¡PERO SE NOS VA EL TIPO, BOLUDO!

## DECISIÓN

### A — PERSEGUIRLO INMEDIATAMENTE

**Tomy:** Bueno, deciden perseguirlo sin perder tiempo.

**Jhony:** ¡VAMOS!

**SISTEMA:** `glasstaff_persecucion = inmediata`; posibilidad de alcanzarlo antes de que prepare su huida; sin investigación adicional.

### B — REVISAR EL DESPACHO PRIMERO

**Tomy:** Bueno, revisan el despacho con más cuidado.

**Jhony:** ¿Y hay algo para llevarnos?

**Negro:** ¡LA CONCHA DE TU MADRE, JHONY!

**Tomy:** Encuentran materiales de alquimia y documentación adicional sobre los Redbrands.

**Papafrita:** Bueno, por lo menos conseguimos información.

**Negro:** Sí, pero capaz ahora el mago está en la loma del orto.

**SISTEMA:** `glasstaff_persecucion = demorada`; información/botín adicional; Glasstaff dispone de más tiempo.

## FINAL

*Se oyen pasos que se alejan por el túnel.*

**Tomy:** Bueno, escuchan movimiento más adelante.

**Jhony:** ¡DALE, SIGAMOS!

**Negro:** ¡VAMOS A AGARRAR A ESE HIJO DE PUTA!

**SISTEMA:** Step 1 completado. Identidad revelada: Iarno Albrek. Carta de la Araña Negra encontrada. Siguiente: Step 2 — Los últimos Redbrands.

**FLAGS:** `glasstaff_identidad_descubierta=true`; `glasstaff_carta_arana_negra=true`; `glasstaff_persecucion=inmediata|demorada`; `glasstaff_despacho_investigado=true|false`.
