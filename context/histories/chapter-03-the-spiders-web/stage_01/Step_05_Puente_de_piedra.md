# STEP 5 — EL PUENTE DE PIEDRA

**Capítulo 3 — La telaraña de la Araña Negra**  
**Stage 1 — Tras el rastro de Gundren**

## ANTES DEL EVENTO

*El camino antiguo termina en un puente de piedra sobre un barranco. Partes del puente están derrumbadas. Del otro lado, una barricada de madera y restos de carretas.*

**Tomy:** Siguiendo las indicaciones del cazador encuentran el viejo puente. Parece antiguo, pero todavía se puede cruzar.

**Negro:** Bueno, por fin encontramos algo.

**Papafrita:** Pará, miren del otro lado.

*Un goblin con lanza está sentado sobre una caja. Otros revisan una carreta.*

**Jhony:** Ah, mirá. Más goblins.

**Tomy:** Los Cragmaw controlan el paso y cobran por cruzar.

**Maxi Blanco:** ¿Un peaje en medio del bosque?

**Tomy:** Un puesto de control de bandidos.

**Jhony:** Bueno, preguntémosles cuánto sale.

## EVENTO — EL PEAJE CRAGMAW

*El goblin de la lanza se levanta.*

**Goblin del peaje:** ¡ALTO! ¡NADIE CRUZA SIN PAGAR!

**Negro:** ¿Y estos qué son? ¿Trapitos?

**Maxi Blanco:** JAJAJA, no, boludo. Son piqueteros, te están cortando la ruta.

**Papafrita:** Encima te cobran para dejarte pasar.

**Negro:** ¡KUKAS DE MIERDA! ¡VAYAN A LABURAR!

**Tomy:** ¡NO SON PIQUETEROS! ¡SON GOBLINS QUE CONTROLAN UN PUENTE!

**Maxi Blanco:** Bueno, Tomi, técnicamente están cortando la ruta y pidiendo plata.

**Tomy:** ¡PORQUE SON BANDIDOS!

**Negro:** Y bueno, peor me lo ponés.

**Jhony:** Che, ¿cuánto quieren para dejarnos cruzar?

**Goblin del peaje:** ¡DIEZ MONEDAS DE ORO POR CABEZA!

**Negro:** ¡¿DIEZ MONEDAS POR PERSONA?!

**Maxi Blanco:** Che, Negro, diez monedas por tu cabeza. ¿No te trae nostalgia de tus viejos tiempos?

**Negro:** ¡LA CONCHA DE TU MADRE, MAXI!

**Papafrita:** JAJAJA, ¡NI EN LA ÉPOCA DE LOS ESCLAVOS PAGABAN TANTO POR VOS!

**Negro:** ¡PERO QUÉ HIJOS DE PUTA QUE SON!

**Maxi Blanco:** JAJAJA, al fin cotizás bien, Negro.

**Tomy:** ¡BUENO, BASTA! ¡EL GOBLIN LES ESTÁ COBRANDO UN PEAJE!

**Negro:** ¡PERO SI ESTÁ TODO ROTO!

**Maxi Blanco:** JAJAJA, igual que las rutas de Argentina. Te cobran peaje y tienen agujeros más grandes que los de tu hermana.

**Negro:** ¡LA CONCHA DE TU MADRE!

**Goblin del peaje:** ¡ES UN PUENTE HISTÓRICO!

**Papafrita:** Bueno, eso técnicamente podría ser verdad.

**Negro:** ¡NO LO DEFIENDAS, PELOTUDO!

**Tomy:** ¡BUENO! ¡¿VAN A PAGAR O VAN A INTENTAR CRUZAR?!

## DECISIÓN — CÓMO CRUZAR

### A — NEGOCIAR Y PAGAR

**Tomy:** Pueden intentar negociar el precio con una prueba de Persuasión.

**Maxi Blanco:** Somos aventureros buscando a un prisionero. No venimos a robarles.

**Goblin:** ¡TODOS DICEN ESO!

#### INTERVENCIÓN ADICIONAL — PAPASITO COMERCIANTE

**Papasito:** ¿Y quién decidió ese precio?

**Goblin del peaje:** ¡YO!

**Papasito:** ¿Y cuánta gente cruzó hoy?

**Goblin del peaje:** Ninguna.

**Papasito:** Ahí está tu problema.

**Jhony:** ¿Qué problema?

**Papasito:** Que está cobrando demasiado. Si baja el precio, por lo menos gana algo.

**Maxi Blanco:** JAJAJA, le está dando una clase de ventas.

**Goblin del peaje:** ¡NO NECESITO CLASES!

**Papasito:** Bueno, seguí sin vender nada.

*El goblin contempla el puente vacío.*

**Goblin del peaje:** ... ¿Cuánto ofrecen?

**Tomy:** Papasito puede ayudar con la negociación si está vivo y disponible. La prueba social resuelve el precio.

**[ÉXITO]**

**Goblin del peaje:** Está bien. Cinco monedas por todo el grupo.

**Jhony:** Bueno, eso sí.

**Negro:** ¡PERO NO LES TENEMOS QUE PAGAR NADA!

**Goblin:** ¡Y SÍ, SOMOS GOBLINS!

**Tomy:** Pueden pagar cinco monedas y cruzar sin combatir.

- Si hay oro y aceptan pagar: `puente_cruce = negociacion`; `puente_pago_realizado = true`; `puente_guardias_derrotados = false`.
- Si no hay oro o rechazan pagar, pueden elegir B o C; nunca hay bloqueo.

**[FALLO]**

**Goblin:** ¡DIEZ MONEDAS POR CABEZA!

*La negociación falló. Pueden cambiar a B o C. No hay combate automático por fallar la charla.*

### B — PASO ALTERNATIVO Y SIGILO

**Tomy:** Hay rocas que permiten bajar al arroyo y cruzar sin pasar por la barricada. Prueba grupal de Sigilo.

**Papafrita:** Podemos cruzar por ahí.

**Negro:** ¿Y no podíamos hacerlo desde el principio?

**Jhony:** No sabíamos.

**[CONDICIÓN: pista_paso_lateral_puente = true]**

**Tomy:** Recuerdan las tres piedras blancas que indicó Darío. El sendero les proporciona una ventaja a la prueba.

**[ÉXITO]**

*Cruzan el arroyo sin alertar a los guardias.*

**Negro:** JAJAJA, qué peaje ni peaje.

**Jhony:** Bueno, nos ahorramos las monedas.

- `puente_cruce = sigilo`
- `puente_guardias_derrotados = false`
- Sin combate; pista ambiental al otro lado del arroyo.

**[FALLO]**

*Se desprende una piedra y cae al agua.*

**Goblin:** ¡EH! ¡HAY ALGUIEN ABAJO!

**Tomy:** Los descubrieron. Se inicia combate en el barranco.

- `puente_cruce = sigilo_fallido`

### C — FUERZA

**Negro:** Bueno, listo. Los cagamos a palos.

**Papafrita:** El puente es angosto. Podrían frenarnos.

**Maxi Blanco:** Podemos atacar de lejos primero.

**Goblin:** ¡NO PASAN!

**Negro:** ¡VENÍ A COBRARME!

- `puente_cruce = fuerza`
- Combate sobre el puente.

## COMBATE CONDICIONAL — GUARDIAS DEL PUENTE

**[CONDICIÓN: puente_cruce = fuerza | sigilo_fallido]**

**Tipo:** Combate normal evitable.  
**Enemigos:** Goblins guardianes, arqueros Cragmaw, cobrador con escudo.

**Terreno:** estrechamientos, cobertura y posiciones elevadas; en Sigilo fallido se pelea en el barranco.

**Si ataca el cobrador:**

**Cobrador:** ¡EL QUE NO PAGA, NO PASA!

**Negro:** ¡TOMÁ, HIJO DE PUTA!

**Si Jhony golpea al cobrador:**

**Jhony:** ¡AHÍ TENÉS TU PEAJE!

**Maxi Blanco:** JAJAJA, pagó con intereses.

**Si Papafrita empuja:**

**Papafrita:** ¡CORRETE DEL MEDIO!

**Si Solago bloquea:**

**Solago:** ¡POR ACÁ NO PASÁS!

**Negro:** Ahora el que cobra peaje es Solago.

**Si Warrior controla:**

**Goblin:** ¡NO PUEDO MOVERME!

**Warrior:** Quedate ahí, ura.

**Si Papasito apoya:**

**Tomy:** Papasito inspira al grupo.

**Si Maxi Blanco conjura:**

**Goblin:** ¡ESO NO VALE!

**Maxi Blanco:** No veo ningún cartel que lo prohíba.

**Tomy:** ¡NO HAY REGLAMENTO DE PEAJE, MAXI!

### DESPUÉS DEL COMBATE

*El grupo revisa la barricada y encuentra provisiones, monedas, insignias y un registro de caravanas.*

**Jhony:** Bueno, ¿qué tenían?

**Tomy:** Objetos robados y un registro con dibujos de un prisionero llevado al norte.

**Papafrita:** Podría ser Gundren.

- `puente_guardias_derrotados = true`
- `pista_enano_puente = true`

## INFORMACIÓN SI PAGARON

**[CONDICIÓN: puente_cruce = negociacion]**

**Goblin del peaje:** ¡LISTO! ¡PUEDEN CRUZAR!

**Maxi Blanco:** ¿No vieron pasar a goblins con un enano prisionero?

**Goblin:** Yo no sé nada.

**Papafrita:** Llevan registros de los viajeros.

**Goblin:** ¡ESO ES INFORMACIÓN PRIVADA!

**Negro:** JAJAJA, ahora tienen protección de datos.

*Con una prueba social exitosa o una moneda adicional, el guardia menciona una patrulla con un enano atado que fue hacia las ruinas. Si falla, las huellas del camino igualmente permiten avanzar.*

## PISTA SI EVITARON A LOS GUARDIAS

**[CONDICIÓN: puente_cruce = sigilo]**

*Tras cruzar, descubren un sendero con huellas de carretas que lleva al norte.*

**Papafrita:** Podría ser el camino Cragmaw.

**Jhony:** Bueno, sigámoslo.

**Negro:** Antes de que vengan a cobrarnos por caminar.

## FINAL

**Tomy:** Ya saben que los Cragmaw utilizan un camino antiguo hacia unas ruinas al norte. El sendero se divide entre los árboles.

**Papafrita:** Ahora tenemos una dirección concreta.

**Jhony:** Avancemos entonces.

*El grupo se adentra en un sendero entre viejos muros.*

## SISTEMA

- `puente_cruzado = true`
- `puente_cruce = fuerza | sigilo | sigilo_fallido | negociacion`
- `puente_negociacion_exitosa = true | false`
- `puente_pago_realizado = true | false`
- `puente_guardias_derrotados = true | false`
- `pista_camino_ruinas = true`
- `pista_enano_puente = true | false`
- Siguiente nodo: **Step 6 — El sendero de las ruinas**.

**Regla:** Pagar o superar Sigilo EVITA de verdad la pelea. Fallar la negociación no obliga a combatir. Pruebas y movimiento físico solo con personajes vivos.
