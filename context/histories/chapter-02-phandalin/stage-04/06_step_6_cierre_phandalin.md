# STEP 6 — EL CIERRE DE PHANDALIN

## CINEMÁTICA — UNA NOCHE TRANQUILA

*La noche cae sobre Phandalin. La taberna Stonehill recibe al grupo alrededor de una mesa.*

**Tomy:** Bueno, después de todo lo que hicieron, los habitantes de Phandalin pueden volver a vivir sin que los Redbrands los estén amenazando.

**Jhony:** Bueno, ¿y ahora podemos tomar algo?

**Negro:** ¡PERO SI VENÍS TOMANDO DESDE QUE LLEGAMOS!

**Jhony:** ¿Y qué tiene que ver?

**Maxi Blanco:** JAJAJA, tiene razón. Nunca dijo que iba a parar.

**Tomy:** Bueno, aprovechen para descansar. Todavía les queda bastante campaña.

**Negro:** ¿Cuánto bastante?

**Tomy:** Les faltan dos capítulos.

**Negro:** ¡LA CONCHA DE TU MADRE!

**Papafrita:** Pero pará, si todavía ni encontramos a Gundren. Obviamente no terminó.

**Jhony:** Bueno, pero por lo menos matamos a un montón.

**Tomy:** No era el objetivo principal, Jhony.

**Jhony:** Ah, ok, mala mía.

## RECOMPENSA POR LIBERAR PHANDALIN

**Toblen Stonehill:** Escuché lo que hicieron con los Redbrands. Todo el pueblo está agradecido.

**Negro:** Bueno, de nada.

**Toblen Stonehill:** Esta noche la comida y las bebidas corren por cuenta de la casa.

**Jhony:** ¡AH, BUENO! ¡ASÍ SÍ!

**Papasito:** ¿Y plata?

**Negro:** ¡PAPASITO!

**Toblen Stonehill:** Bueno... también pueden hablar con algunos comerciantes. Seguramente estarán dispuestos a ofrecerles mejores precios.

**Papasito:** Ah, bueno.

**Maxi Blanco:** JAJAJA, ya está calculando cuánto puede revender.

**Tomy:** Bueno, desbloquearon mejores condiciones para comerciar en Phandalin.

**SISTEMA:** `phandalin_liberada=true`; `phandalin_reputacion=aliados`. Beneficios comerciales según balance.

## CONSECUENCIAS DE GLASSTAFF

**[CONDICIÓN: glasstaff_resultado = capturado]**

**Tomy:** Bueno, Glasstaff quedó bajo custodia. La Alianza de los Lores tendrá que decidir qué hacer con él.

**Jhony:** Bueno, por lo menos lo agarramos.

**Negro:** Y si no hablaba, le dejábamos a Papafrita otra hora.

**Papafrita:** ¡PERO SI TODAVÍA NO TERMINÉ DE EXPLICARLE TODO LO QUE HIZO MAL!

**Jhony:** JAJAJA, pobre hijo de puta.

**[CONDICIÓN: glasstaff_metodo_interrogatorio = solago]**

**Solago:** Yo tampoco había terminado.

**Negro:** ¡BUENO, YA ESTÁ, CONFESÓ!

**[CONDICIÓN: glasstaff_metodo_interrogatorio = papafrita]**

**Maxi Blanco:** Che, igual le hiciste una auditoría completa al mago.

**Papafrita:** ¡Y BUENO, SI HIZO TODO MAL!

**[CONDICIÓN: glasstaff_resultado = muerto]**

**Tomy:** Bueno, con Glasstaff muerto, la Marca Roja se quedó sin su líder.

**Jhony:** Bueno, problema solucionado.

**Papafrita:** Sí, pero perdimos la oportunidad de sacarle más información.

**Negro:** ¡Y BUENO, LA PRÓXIMA LO DEJAMOS VIVO!

**Jhony:** Bueno, veremos.

**[CONDICIÓN: glasstaff_resultado = escapado]**

**Tomy:** Aunque Glasstaff escapó, ya no tiene una organización controlando Phandalin.

**Jhony:** Igual me rompe las pelotas que se haya escapado.

**Negro:** Bueno, si aparece de nuevo lo agarramos.

**Maxi Blanco:** Che, Tomi, ¿vos lo tenías preparado para que aparezca más adelante?

**Tomy:** No te voy a contar lo que tengo preparado.

**Maxi Blanco:** Bueno, preguntaba.

## LA BÚSQUEDA DE GUNDREN

*Extienden los documentos sobre la mesa.*

**Papafrita:** Bueno, tenemos que ordenar lo que sabemos.

**Negro:** Uh, otra reunión.

**Papafrita:** ¡PARÁ, QUE ESTO ES IMPORTANTE!

**Tomy:** Bueno, lo principal es que Gundren Rockseeker sigue desaparecido.

**Jhony:** ¿El enano que teníamos que encontrar al principio?

**Tomy:** Sí.

**Jhony:** Ah, cierto.

**Negro:** JAJAJA, se había olvidado del tipo.

**Jhony:** ¡Y BUENO, PASARON COMO CINCUENTA PELEAS!

**Papafrita:** También sabemos que la Araña Negra está involucrada y que los Cragmaw tienen relación con todo esto.

**Maxi Blanco:** O sea que todavía tenemos que encontrar al enano, descubrir quién es la Araña Negra y ubicar la mina.

**Tomy:** Exactamente, Don.

**Negro:** Bueno, ¿y a dónde vamos?

## PISTAS PARA EL CAPÍTULO 3

### CASTILLO CRAGMAW

**Tomy:** Bueno, los Cragmaw tienen un escondite más importante. Si encuentran su castillo, podrían descubrir qué pasó con Gundren.

**Jhony:** Bueno, vamos y los cagamos a palos.

**Papafrita:** Pará, primero tenemos que averiguar dónde está.

**Negro:** ¡BUENO, ESO ES LO QUE TE ESTAMOS PREGUNTANDO!

### THUNDERTREE

**[CONDICIÓN: thundertree_collar_pista = true]**

**Tomy:** También tienen pendiente la información que les dio Mirna sobre Thundertree.

**Jhony:** ¡AH, EL COLLAR!

**Negro:** ¡MIRÁ CÓMO SE ACORDÓ DE ESO!

**Jhony:** ¡Y BUENO, ES ALGO QUE PODEMOS ENCONTRAR!

**Tomy:** Pero tengan cuidado. Es un pueblo abandonado y no saben qué puede haber ahí.

### MINA PERDIDA

**[CONDICIÓN: pista_cueva_eco = true]**

**Tomy:** Y por lo que averiguaron, la Araña Negra está buscando la Cueva del Eco de las Olas.

**Papafrita:** Claro, donde estaría la Forja de los Conjuros.

**Negro:** Bueno, entonces tenemos que llegar antes que él.

**Tomy:** Para eso primero necesitan averiguar dónde está.

**[CONDICIÓN: pista_cueva_eco != true]**

**Tomy:** Por ahora saben que la Araña Negra está detrás de algo importante relacionado con Gundren y los Cragmaw.

**Papafrita:** Entonces todavía nos falta información.

**Tomy:** Exactamente.

## EL MAPA DEL SIGUIENTE CAPÍTULO

**Maxi Blanco:** Che, Tomi, ¿y ahora podemos elegir a dónde ir?

**Tomy:** Sí. En el próximo capítulo van a tener varios lugares para investigar.

**Negro:** Bueno, mientras no nos mandes a caminar durante tres horas.

**Tomy:** No, los viajes se van a resolver mediante el mapa.

**Negro:** Ah, bueno, menos mal.

**Jhony:** ¿Y hay peleas?

**Tomy:** Sí, Jhony.

**Jhony:** Bien.

**Papafrita:** Igual estaría bueno investigar primero. Si encontramos información sobre el castillo, podemos evitar dar vueltas al pedo.

**Negro:** Bueno, elegimos cuando lleguemos.

## DIÁLOGO CONDICIONAL — LAS BAJAS

**[CONDICIÓN: personajes_muertos = 0]**

**Tomy:** Bueno, llegaron al final del segundo capítulo con todos sus personajes.

**Maxi Blanco:** Mirá, Tomi. Parece que todavía hay esperanza.

**Tomy:** Maxi, no los mufes.

**[CONDICIÓN: personajes_muertos >= 1]**

**Tomy:** Bueno, antes de continuar, acuérdense de que quienes perdieron a sus personajes no van a poder combatir en los siguientes capítulos.

**Maxi Blanco:** Y tampoco podemos crear reemplazos.

**Tomy:** Sí. Ya sé.

**Negro:** Bueno, por lo menos podemos seguir hablando.

**Tomy:** Exactamente. Quiero que todos puedan terminar la campaña, aunque no puedan seguir peleando.

*Las voces de muertos son del jugador, no presencia física en la taberna.*

## CIERRE DEL CAPÍTULO

*La cámara se aleja lentamente de la mesa.*

**Tomy:** Bueno, con esto terminamos el segundo capítulo.

**Negro:** ¡POR FIN, BOLUDO!

**Jhony:** Bueno, estuvo bueno.

**Papafrita:** Igual todavía nos falta un montón de historia.

**Negro:** ¡PERO NO ARRANQUES A CONTARLA AHORA!

**Maxi Blanco:** Che, Tomi, ¿cuánto nos queda de la campaña?

**Tomy:** Dos capítulos.

**Maxi Blanco:** Ah, bueno. ¿Y cuántas horas?

**Tomy:** Depende de ustedes.

**Negro:** Uh, estamos hasta las pelotas.

**Tomy:** ¡Y BUENO, LA PRÓXIMA NO ME DEJEN LA CAMPAÑA COLGADA!

## DESCANSO — POSADA STONEHILL

*Terminada la conversación, los supervivientes duermen en la posada Stonehill. Se abre la pantalla de descanso y preparación; la noche narrada al comienzo de la escena se resuelve aquí como descanso explícito con sueño.*

**SISTEMA — DESCANSO:**

> Descanso disponible.
>
> Al confirmar el descanso, restablecer los usos limitados de las habilidades de los personajes vivos hasta sus máximos configurados.
>
> Al confirmar este descanso con sueño, los supervivientes recuperan toda su vida; los demás recursos siguen sus reglas y ninguna ficha muerta revive.

*Registrar la confirmación una sola vez antes de cerrar el capítulo y desbloquear el siguiente. Reabrir este cierre o cargarlo después no vuelve a recargar habilidades. Sin aventureros vivos, conservar la derrota y la restricción de nuevas batallas. El próximo capítulo comienza después de este descanso, sin otra recuperación automática.*

*Fundido a negro.*

## SISTEMA — FIN DEL CAPÍTULO 2

> **CAPÍTULO 2 COMPLETADO**
>
> Phandalin liberada. Marca Roja desmantelada. Glasstaff: resultado registrado.
>
> **CAPÍTULO 3 DESBLOQUEADO — La telaraña de la Araña Negra.**

**FLAGS:** `capitulo_2_completado=true`, `stage_4_completado=true`, `phandalin_liberada=true`, `phandalin_reputacion=aliados`. Conservar desenlaces, pistas, Sildar, Mirna y todas las bajas. Sin combatientes, no desbloquear nuevas batallas; derrota correspondiente.
