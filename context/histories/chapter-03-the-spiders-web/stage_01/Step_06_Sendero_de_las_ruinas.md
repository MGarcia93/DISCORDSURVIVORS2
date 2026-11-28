# STEP 6 — EL SENDERO DE LAS RUINAS

**Capítulo 3 — La telaraña de la Araña Negra**  
**Stage 1 — Tras el rastro de Gundren**

## INTRODUCCIÓN

*Tras cruzar el puente, el grupo camina al norte por una calzada antigua entre raíces, maleza y restos de murallas.*

**Tomy:** Encuentran piedras talladas, columnas caídas y parte de una fortificación antigua.

**Papafrita:** Esto antes debía ser un camino importante.

**Tomy:** Exactamente.

**Jhony:** Bueno, revisemos.

**Maxi Blanco:** Estamos siguiendo las huellas desde hace bastante.

**Tomy:** Ahora aparecen marcas más recientes: botas pequeñas, ruedas y señales de alguien que fue arrastrado.

**Papafrita:** Podrían ser los Cragmaw y su prisionero.

## EXPLORACIÓN — TRES PUNTOS OPCIONALES

### A — LA TORRE DERRUMBADA

*Los restos de una torre sobresalen entre los árboles.*

**Papafrita:** Podemos mirar desde ahí arriba.

**Negro:** ¿Subir?

**Jhony:** Y sí, boludo.

**Negro:** Bueno, vayan ustedes.

**Jhony:** ¡PERO SI VOS SOS EL PÍCARO! ¡TENÉS ACROBACIAS, GORDO DE MIERDA!

**Negro:** ¡¿Y QUÉ TIENE QUE VER?!

**Jhony:** ¡QUE SOS EL QUE TIENE QUE TREPAR!

**Negro:** ¡BUENO, PERO NO TENGO GANAS!

**Maxi Blanco:** JAJAJA, se hizo pícaro para robar y ahora que tiene que hacer algo de pícaro no quiere.

**Papafrita:** Igual, técnicamente, tener competencia en Acrobacias no significa que seas bueno escalando. Para eso sería Atletismo.

**Negro:** ¡AHÍ ESTÁ! ¡ESCUCHALO A PAPAFRITA!

**Jhony:** ¡BUENO, ENTONCES TIRÁ ATLETISMO, PERO SUBÍ, GORDO!

**Negro:** ¡LA CONCHA DE TU MADRE!

**Tomy:** ¿Quién va a intentar subir?

**Negro:** ¡QUE SUBA JHONY, QUE ES MONJE!

**Jhony:** ¡¿Y QUÉ TIENE QUE VER QUE SEA MONJE?!

**Negro:** ¡Y NO SÉ! ¡HACÉ PARKOUR O ALGO!

**Maxi Blanco:** JAJAJAJA.

**Tomy:** ¡BUENO, ELIJAN A ALGUIEN DE UNA VEZ!

*Seleccionar personaje vivo para Atletismo o Acrobacias según la aproximación.*

**[ÉXITO]**

*Desde lo alto observan un camino en dirección noreste y humo lejano.*

**Tomy:** Desde acá ven una columna de humo al noreste.

**Papafrita:** Puede ser un campamento.

`ruinas_humo_detectado = true`

**[FALLO]**

*Se desprenden piedras y el escalador regresa sin alcanzar una vista segura.*

**Negro:** Bueno, por algo estaba derrumbada.

`ruinas_humo_detectado = false`

*Sin muerte automática por fallo.*

### B — LA CARRETA ABANDONADA

*Una carreta rota yace detrás de una pared. Debajo de una lona hay sogas, cajas y herramientas.*

**Jhony:** Acá tiene que haber algo.

**Tomy:** Encuentran un trozo de tela azul bordada.

**Papafrita:** Es el símbolo de la compañía de Gundren.

**Negro:** ¡AL FIN ALGO DEL ENANO!

**Tomy:** Indica que sus pertenencias pasaron por esta ruta.

`ruinas_tela_gundren = true`

*Si se omite este punto, se puede avanzar igualmente.*

### C — EL ALTAR ANTIGUO

*Un altar cubierto de musgo tiene inscripciones casi borradas.*

**Tomy:** Pueden intentar identificar su origen con Religión o Historia.

**[ÉXITO]**

*Reconocen una oración de protección a los viajeros y hallan una pequeña ofrenda.*

**Papafrita:** Tenía sentido rezar antes de atravesar este bosque.

- Recompensa opcional: **Amuleto del Viajero**, efecto defensivo pendiente de balance.
- `ruinas_amuleto_obtenido = true`

**[FALLO]**

**Tomy:** No consiguen identificar las inscripciones.

- `ruinas_amuleto_obtenido = false`

## NUEVA INTERVENCIÓN — SOLAGO RECONOCE LAS MARCAS

*Entre las piedras aparece un árbol con marcas en la corteza.*

**Solago:** Pará, yo conozco a estos.

**Jhony:** ¿A quiénes?

**Solago:** A los goblins.

**Negro:** ¿A estos en particular?

**Solago:** No, a los goblins en general.

**Maxi Blanco:** Ah, pensé que tenías conocidos acá.

**Solago:** No, pero me doy cuenta de cómo se organizan. Si mirás ese árbol y después aquella piedra, te indican para dónde seguir.

**Tomy:** En este caso Solago tiene razón. Reconoce marcas usadas por algunas tribus para señalar rutas.

**Negro:** Mirá vos. Una que dijo bien.

**Solago:** ¿Cómo una? ¡Si yo siempre digo las cosas bien!

**Maxi Blanco:** Eso es discutible.

*Si Solago vive, puede ayudar a identificar el sendero y dar ventaja a su búsqueda. Si murió, el descubrimiento requiere una prueba de Supervivencia de otro personaje vivo; su jugador puede comentar, pero no identificar físicamente marcas.*

## EVENTO — DISCUSIÓN DETRÁS DE LA MURALLA

*Dos goblins hablan al otro lado de una pared derrumbada.*

**Goblin 1:** ¡TE DIJE QUE TENÍAMOS QUE DEJARLO ALLÁ!

**Goblin 2:** ¡EL JEFE DIJO QUE LO LLEVÁRAMOS!

**Goblin 1:** ¡PERO AHORA HAY QUE CUIDAR TODAS SUS COSAS!

**Jhony:** ¿Están hablando del prisionero?

**Papafrita:** Puede ser. Escuchemos.

**Negro:** Yo podría acercarme sin que me vean.

**Jhony:** Bueno, para algo sos pícaro.

**Tomy:** Pueden escuchar escondidos o atacarlos directamente.

## DECISIÓN — ESCUCHAR O ATACAR

### OPCIÓN A — ESCUCHAR ESCONDIDOS

*Prueba de Sigilo grupal, solo de los personajes vivos participantes.*

**[ÉXITO]**

**Goblin 1:** ¡EL JEFE DIJO QUE LLEVÁRAMOS TODO AL CASTILLO!

**Goblin 2:** ¡Y EL ENANO NO PARABA DE PREGUNTAR POR SU MAPA!

**Goblin 1:** ¡EL PRISIONERO SE QUEDA CON EL REY GROL HASTA QUE VENGAN A BUSCARLO!

**Goblin 2:** ¡ENTONCES LLEVEMOS LAS COSAS Y VOLVAMOS!

*Los goblins recogen las bolsas y se alejan por un sendero oculto.*

**Jhony:** ¿Escucharon? Dijeron rey Grol.

**Papafrita:** Debe ser alguien importante entre los Cragmaw.

**Maxi Blanco:** Y tienen a un enano prisionero.

**Negro:** Entonces no los sigamos muy cerca.

**Tomy:** Esperan a que se alejen y descubren el camino que estaban utilizando.

- `ruinas_conversacion_escuchada = true`
- `ruinas_exploradores_derrotados = false`
- `ruinas_combate_evitado = true`
- `pista_rey_grol = true`
- `sendero_oculto_descubierto = true`
- **No hay combate.** Sin botín ni orden escrita. El puesto siguiente no recibe aviso de esta patrulla.

**[FALLO]**

*Una piedra cae al suelo.*

**Goblin:** ¡¿QUIÉN ESTÁ AHÍ?!

**Negro:** Bueno, nos encontraron.

*Inicia el combate de exploradores.*

`ruinas_conversacion_escuchada = false`

### OPCIÓN B — ATACAR

**Negro:** Podemos agarrarlos antes de que se vayan.

**Papafrita:** Quizá tengan información.

**Tomy:** Bueno, se inicia el combate.

`ruinas_conversacion_escuchada = false`

## COMBATE CONDICIONAL — EXPLORADORES DE LAS RUINAS

**Solo en Sigilo fallido o ataque directo.**  
**Enemigos:** Goblins exploradores, arqueros y un rastreador Cragmaw.  
**Terreno:** columnas, muros y senderos angostos.

**Rastreador:** ¡NO DEJEN QUE SE ACERQUEN AL CAMINO!

**Jhony:** ¡Y BUENO, SALÍ DEL MEDIO!

**Si Negro usa la daga:**

**Goblin:** ¡AAAAH!

**Negro:** ¡TE DIJE QUE TE CORRIERAS!

**Si Papafrita derrota a uno:**

**Papafrita:** ¡LISTO, UNO MENOS!

**Si Solago defiende:**

**Goblin:** ¡SAQUEN AL GOBLIN ESE!

**Solago:** ¡NO SOY DE TU EQUIPO!

**Si Papasito inspira:**

**Papasito:** ¡UUUUYYYY, HIJO DE PUTA!

**Si Warrior controla:**

**Warrior:** De acá no salís, ura.

**Si Maxi Blanco conjura:**

**Goblin:** ¡BRUJERÍA!

**Maxi Blanco:** Sí. Literalmente.

### BOTÍN Y PISTA DEL COMBATE

*Los exploradores dejan un saco con provisiones y una orden escrita.*

**Tomy:** Encuentran una orden de traslado en lengua común.

> «Las pertenencias del enano deben entregarse en Cragmaw. El prisionero queda bajo custodia del rey Grol».

**Jhony:** Bueno, ya sabemos quién lo tiene.

**Papafrita:** Y ahora tenemos una confirmación escrita.

**Tomy:** También descubren el sendero que utilizaban.

- `ruinas_exploradores_derrotados = true`
- `ruinas_combate_evitado = false`
- `orden_traslado_cragmaw = true`
- `pista_rey_grol = true`
- `sendero_oculto_descubierto = true`

## FINAL COMÚN

*El sendero oculto sube hacia una zona elevada del bosque.*

**Tomy:** Ahora saben que un enano prisionero está bajo custodia de alguien llamado rey Grol y conocen la ruta que utilizan sus exploradores.

**Maxi Blanco:** Entonces estamos cerca.

**Tomy:** Eso parece.

**Jhony:** Avancemos con cuidado.

## SISTEMA

- `ruinas_exploradas = true`
- `ruinas_humo_detectado = true | false`
- `ruinas_tela_gundren = true | false`
- `ruinas_amuleto_obtenido = true | false`
- `ruinas_conversacion_escuchada = true | false`
- `ruinas_exploradores_derrotados = true | false`
- `ruinas_combate_evitado = true | false`
- `orden_traslado_cragmaw = true | false`
- `pista_rey_grol = true`
- `sendero_oculto_descubierto = true`
- Siguiente nodo: **Step 7 — El puesto de vigilancia Cragmaw**.

**Regla:** Con Sigilo exitoso se evita efectivamente la pelea; ambas rutas dan pista suficiente para seguir la historia.
