# CAPÍTULO 3 — LA TELARAÑA DE LA ARAÑA NEGRA

## STAGE 3A — THUNDERTREE

### STEP 2 — LAS RUINAS INFESTADAS

---

### EVENTO — LOS MUERTOS DE THUNDERTREE

*El jugador selecciona el siguiente nodo.*

*Después de derrotar a las ramas vivientes, el grupo avanza hacia el centro del pueblo. Algunas casas todavía conservan sus paredes, pero están cubiertas de ceniza y vegetación.*

**Tomy:** Bueno, mientras avanzan encuentran varias casas destruidas. Hay una especie de ceniza gris cubriendo las paredes y el suelo.

**Negro:** Che, ¿qué pasó acá? ¿Se prendió fuego todo?

**Tomy:** Hace muchos años hubo una catástrofe en esta región. Thundertree quedó abandonado y la naturaleza empezó a recuperar el lugar.

**Solago:** ¿Y no limpiaron nunca?

**Jhony:** ¿Quién mierda va a limpiar un pueblo abandonado?

**Solago:** No sé, por eso pregunto.

**Negro:** Bueno, si querés quedate a barrer.

**Tomy:** Mientras están hablando, escuchan un golpe desde una de las casas.

*Varias figuras humanas salen de una vivienda derrumbada. Tienen la piel gris, cubierta de ceniza, y partes del cuerpo podridas.*

**Tomy:** Ven tres zombis cubiertos de ceniza que empiezan a acercarse.

**Negro:** Uh, la concha de la madre. Otra vez zombis.

**Jhony:** JAJAJA, volvimos al Project Zomboid.

**Papafrita:** Bueno, ahora no te podés quejar. Este juego ya lo conocés.

**Negro:** Sí, lástima que acá no puedo encerrarme en una casa y esperar a que pase todo.

**Maxi Blanco:** ¿Cómo que no? Eso ya lo hacés en todos los juegos.

**Tomy:** Bueno, los zombis ya los vieron. Prepárense.

*Comienza el combate.*

---

### COMBATE 2 — ZOMBIS DE CENIZA

**Enemigos:**
- 3 Ash Zombies.

**Sistema:**
- Combate normal por turnos, estilo Darkest Dungeon.
- Los zombis pueden aplicar el efecto de ceniza si está contemplado entre los estados implementados.
- Se conserva el desgaste acumulado desde el Step 1.
- Sin descanso previo.

---

### DURANTE EL COMBATE — DIÁLOGOS OPCIONALES

*Solo participan en estos diálogos los héroes vivos y presentes en el combate. Los jugadores cuyos héroes murieron pueden seguir hablando en conversaciones fuera de combate.*

**Si un zombi golpea a Jhony:**

**Jhony:** ¡LA CONCHA DE TU MADRE, ME PEGÓ EL MUERTO ESTE!

**Negro:** ¿No que sabías cómo matarlos?

**Jhony:** ¡Y SÍ, PERO ME PEGÓ IGUAL, PELOTUDO!

**Si Warrior utiliza una habilidad de curación:**

**Warrior:** Ahí te curo, ura.

**Papafrita:** Mirá, por fin hace algo útil con las plantas.

**Warrior:** Son hongos, ura.

**Negro:** Bueno, mientras cure que cultive lo que quiera.

**Si Papafrita entra en furia:**

**Papafrita:** ¡VENGAN, HIJOS DE PUTA!

**Jhony:** ¡DALE, BOSTERO, HACÉLOS MIERDA!

**Si Papasito utiliza Inspiración Bárdica:**

**Tomy:** Papasito inspira a sus compañeros.

**Maxi Blanco:** Che, ¿no era más fácil pegarle al zombi?

**Papasito:** ¡Callate la boca!

---

### DESPUÉS DEL COMBATE

*El último zombi cae y levanta una pequeña nube de ceniza.*

**Tomy:** Bueno, derrotaron a los zombis. Entre las casas encuentran algunas pertenencias abandonadas.

**Jhony:** ¿Hay plata?

**Tomy:** Podés revisar los restos.

**Negro:** Mirá que estás desesperado por robarle a un muerto, eh.

**Jhony:** ¡YA ESTABA MUERTO CUANDO LLEGUÉ!

*Se entrega el botín correspondiente al encuentro.*

---

### EVENTO OPCIONAL — LA TIENDA DE MIRNA

*Después del combate contra los zombis, antes de continuar hacia las telarañas. Solo se ofrece si el grupo conoce la pista de Mirna (`thundertree_collar_pista = true`) y todavía no recogió el collar. No forma parte del botín automático del combate.*

**Tomy:** Entre los locales ven los restos de una tienda de hierbas y alquimia. Coincide con la descripción de Mirna.

**Jhony:** Pará. El collar estaba acá.

**Negro:** Mirá cómo reconoce el local cuando hay algo para llevarse.

**Jhony:** ¡NOS DIJO QUE NOS LO PODÍAMOS QUEDAR!

**OPCIÓN A — INVESTIGAR LA VIEJA TIENDA.**

*Un aventurero vivo y presente examina debajo de los estantes, en el lugar que indicó Mirna. Los jugadores de fichas muertas pueden recordar la pista, pero no realizan la búsqueda física.*

**Tomy:** Debajo de los estantes encuentran las pertenencias escondidas. El collar de esmeraldas sigue ahí.

**Papasito:** Guardémoslo. Después vemos cuánto vale.

**SISTEMA:** registrar `thundertree_collar_recogido = true` y entregar el collar una sola vez al inventario del grupo. No agregar monedas, un precio de venta ni propiedades mágicas no definidas. No hace falta volver a entregárselo a Mirna para completar la recompensa.

**OPCIÓN B — SEGUIR SIN BUSCARLO.**

*El grupo deja la tienda sin examinar el escondite. No obtiene el collar y `thundertree_collar_recogido` permanece en `false`. Esta pista no bloquea la ruta ni se cuenta como recompensa cobrada.*

*Ambas opciones continúan hacia las telarañas. No se agrega combate, descanso ni una nueva misión obligatoria. Si se elige otra ruta en lugar de Thundertree, el collar tampoco se concede.*

---

### EVENTO — LAS TELARAÑAS

*El grupo continúa por una calle estrecha. Los edificios están cada vez más cubiertos de vegetación.*

**Tomy:** Más adelante encuentran dos casas cubiertas por telarañas enormes. Algunas llegan de una pared a la otra.

**Solago:** Che, ¿y qué araña hace una telaraña tan grande?

**Negro:** Una araña grande, boludo.

**Solago:** Ah, bueno, claro.

**Papafrita:** Impresionante. Entre los dos tienen medio cerebro y lo están compartiendo.

**Negro:** Bueno, vos que sabés tanto, explicanos.

**Papafrita:** Y... evidentemente hay arañas gigantes por acá.

**Maxi Blanco:** Mirá, al final necesitábamos un experto.

**Tomy:** Mientras están mirando las telarañas, ven que algo se mueve por encima de ustedes.

*Dos arañas gigantes salen de entre los restos de las viviendas.*

**Negro:** ¡AH, NO! ¡MIRÁ EL TAMAÑO DE ESAS HIJAS DE PUTA!

**Solago:** ¡AHÍ ESTÁN LAS ARAÑAS GRANDES!

**Jhony:** ¡SÍ, YA LAS ESTAMOS VIENDO!

**Tomy:** Bueno, se les vienen encima. Prepárense.

*Comienza el segundo combate.*

---

### COMBATE 3 — ARAÑAS GIGANTES

**Enemigos:**
- 2 Giant Spiders.

**Sistema:**
- Combate normal por turnos.
- Ataques venenosos y telarañas.
- Posible inmovilización utilizando los estados existentes del sistema.
- No hay recuperación automática entre combates.

---

### DURANTE EL COMBATE — DIÁLOGOS OPCIONALES

**Si una araña inmoviliza a Negro:**

**Negro:** ¡LA CONCHA DE TU MADRE, NO ME PUEDO MOVER!

**Jhony:** JAJAJA, ¡AHORA SÍ TENÉS EXCUSA PARA NO HACER NADA!

**Negro:** ¡SACAME ESTA MIERDA, PELOTUDO!

**Si Solago recibe un ataque venenoso:**

**Solago:** ¡ME ENVENENÓ LA ARAÑA!

**Papafrita:** ¿Y qué esperabas, que te diera un beso?

**Solago:** ¡Y BUENO, AVISEN QUE SON VENENOSAS!

**Maxi Blanco:** Sí, la próxima les pedimos que traigan el prospecto.

**Si Warrior utiliza esporas:**

**Negro:** Che, Warrior, ¿a las arañas también las podés drogar?

**Warrior:** Son esporas, ura.

**Jhony:** ¡PERO CONTESTÁ, ¿LAS DROGÁS O NO?!

**Si Papasito derrota a una araña:**

**Papasito:** ¡UUUUYYYY, HIJO DE PUTA!

**Negro:** JAJAJA, se calentó el paraguayo.

**Si Jhony falla un ataque:**

**Negro:** ¡PERO PEGÁLE, JHONY!

**Jhony:** ¡VENÍ VOS A PEGARLE, HIJO DE PUTA!

---

### DESPUÉS DEL COMBATE

*Las arañas caen derrotadas. Las telarañas dejan de moverse y el camino queda despejado.*

**Tomy:** Bueno, lograron eliminar a las arañas. Más adelante distinguen una casa que parece estar bastante mejor conservada que las demás.

**Negro:** Che, ¿y el druida? ¿No lo habrán comido estos bichos?

**Solago:** Capaz vive con las arañas.

**Maxi Blanco:** Bueno, andá a tocarle timbre.

**Solago:** ¿Y si vive ahí?

**Negro:** Y si no vive, por lo menos averiguamos.

**Papafrita:** Qué hijo de puta... Después se pregunta por qué es cornudo. Mirá las preguntas que hace. Y todavía se cree que la jermu se va a alinear los chakras.

**Solago:** ¿Qué tiene que ver mi señora ahora?

**Negro:** JAJAJAJA, ¡SE FUE A ALINEAR LOS CHAKRAS!

**Solago:** ¡Y BUENO, VUELVE MÁS CONTENTA Y NO ME ROMPE LAS BOLAS!

**Maxi Blanco:** Y sí, boludo. Mirá si no va a volver contenta después de que le acomoden los chakras.

**Negro:** JAJAJA, le alinean hasta los que no tiene.

**Solago:** ¡PERO QUÉ MIERDA DICEN! ¡SOLO LE ALINEAN LOS CHAKRAS!

**Papafrita:** Sí, sí. Vos seguí creyendo eso.

**Tomy:** Bueno, ¿podemos seguir con la aventura?

**Tomy:** Bueno, pueden acercarse a investigar esa casa.

---

### FINAL DEL STEP

*El grupo avanza hacia la vivienda que se encuentra mejor conservada.*

**SISTEMA:**

> Step 2 completado.
>
> Combate 2: Zombis de ceniza derrotados.
>
> Combate 3: Arañas gigantes derrotadas.
>
> Botín obtenido según los encuentros.
>
> Collar de Mirna: obtenido únicamente si se investigó su tienda; de lo contrario, no recogido. Conservar `thundertree_collar_recogido` para el cierre de la campaña.
>
> Se conserva el desgaste de vida, habilidades, estados persistentes y consumibles.
>
> Sin descanso entre steps.
>
> Siguiente nodo: **Step 3 — Reidoth y los cultistas.**
