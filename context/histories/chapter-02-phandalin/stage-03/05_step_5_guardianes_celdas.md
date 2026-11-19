# STEP 5 — GUARDIANES DE LAS CELDAS

## ANTES DEL COMBATE

*El jugador selecciona el siguiente nodo.*

*El grupo avanza por un corredor subterráneo hasta llegar a una sala con varias puertas de hierro. Detrás de una de ellas se escuchan voces.*

**Tomy:** Bueno, llegan a una zona que parece funcionar como prisión. Hay varios Redbrands vigilando las celdas.

**Jhony:** ¿Y quién está encerrado?

**Tomy:** No alcanzan a ver desde donde están.

**Negro:** Bueno, primero matamos a los guardias y después vemos.

**Papafrita:** Pará, capaz podemos hablar con ellos.

*Uno de los Redbrands los descubre.*

**Redbrand:** ¡EH! ¡¿QUÉ HACEN ACÁ?!

**Negro:** Bueno, se terminó la charla.

**Tomy:** Los guardias sacan sus armas.

*Comienza el combate.*

---

## COMBATE — GUARDIANES DE LAS CELDAS

**Enemigos:**
- Redbrands con espadas.
- Redbrands con ballestas.
- Un carcelero Redbrand con mayor resistencia.

### DIÁLOGOS REACTIVOS

*Solo los personajes vivos y participantes realizan acciones físicas. Los jugadores de personajes muertos pueden intervenir mediante comentarios meta.*

**Si el carcelero da una orden:**

**Carcelero:** ¡NO DEJEN QUE LLEGUEN A LAS CELDAS!

**Jhony:** Bueno, ahora quiero saber qué tienen ahí.

**Negro:** ¡Y BUENO, PRIMERO MATALOS!

**Si Jhony golpea al carcelero:**

**Jhony:** ¡TOMÁ, HIJO DE PUTA!

**Carcelero:** ¡MALDITO MONJE!

**Jhony:** ¡Y TODAVÍA FALTA!

**Si Negro utiliza su daga:**

**Negro:** ¡TOMÁ, PELOTUDO!

**Jhony:** Mirá, el pájaro se animó a acercarse.

**Negro:** ¡Y SÍ, BOLUDO, TENGO UNA DAGA!

**Si Papafrita elimina a un enemigo:**

**Papafrita:** ¡UNO MENOS!

**Jhony:** Bueno, ahora revisale los bolsillos.

**Papafrita:** Pará, todavía estamos peleando.

**Si Solago protege a un compañero:**

**Solago:** ¡YO LO CUBRO!

**Maxi Blanco:** Mirá, aprendió a usar el paladín.

**Solago:** ¡PERO SI SÉ JUGAR, PELOTUDO!

**Si Papasito falla un ataque:**

**Negro:** ¡PAPASITO, PEGÁ UNA!

**Papasito:** ¡CALLATE LA BOCA!

**Si Warrior cura a un compañero:**

**Tomy:** Warrior utiliza sus esporas para curar.

**Jhony:** Qué raro, esta vez los hongos sirven para algo.

**Warrior:** Y sí, ura.

---

## DESPUÉS DEL COMBATE

*El carcelero cae derrotado. Los demás guardias quedan fuera de combate.*

**Tomy:** Bueno, derrotaron a los guardias. Ahora pueden revisar la sala.

**Jhony:** ¡BUENO, AHORA SÍ! ¿Qué tienen encima?

**Negro:** JAJAJA, estaba esperando.

**Tomy:** Encuentran algunas monedas, provisiones y un manojo de llaves.

**Jhony:** Bien.

**Maxi Blanco:** ¿Y las personas que estaban encerradas?

**Tomy:** Desde una de las celdas escuchan a una mujer pedir ayuda.

**Prisionera:** ¡Por favor! ¡Sáquennos de acá!

**Papafrita:** Bueno, hay que abrirles.

**Negro:** ¿Y la llave que encontramos antes?

### CONDICIÓN — LLAVE DEL STEP 2

**[CONDICIÓN: inventario contiene llave_redbrands]**

**Tomy:** Sí, la llave que encontraron antes sirve para abrir una de las cerraduras.

**Jhony:** ¡VISTE QUE SERVÍA GUARDARLA!

**Negro:** ¡BUENO, NADIE DIJO QUE LA TIRARAS!

*La llave permite abrir la celda sin una prueba adicional.*

**[CONDICIÓN: inventario no contiene llave_redbrands]**

**Tomy:** También pueden probar con las llaves del carcelero.

**Jhony:** Bueno, menos mal que lo revisamos.

*El grupo dispone de las llaves del carcelero para abrir las celdas.*

---

## TRANSICIÓN

*Las cerraduras están listas para abrirse. Detrás de los barrotes esperan una mujer y sus hijos.*

**Tomy:** Bueno, ahora pueden hablar con los prisioneros y averiguar qué pasó.

**Negro:** Dale, abramos.

*La pantalla vuelve al mapa.*

---

## FINAL DEL STEP

**SISTEMA:**

> Step 5 completado.
>
> Guardianes de las celdas derrotados.
>
> Llaves del carcelero obtenidas.
>
> Prisioneros encontrados.
>
> Siguiente nodo: **Step 6 — Los prisioneros de Tresendar.**

### FLAGS

- `tresendar_carcelero_derrotado = true`
- `tresendar_prisioneros_encontrados = true`
- `tresendar_llaves_carcelero = true`
- `tresendar_prisioneros_rescatados` permanece sin establecer hasta el Step 6.
