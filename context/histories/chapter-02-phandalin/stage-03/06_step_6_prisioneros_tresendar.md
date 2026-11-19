# STEP 6 — LOS PRISIONEROS DE TRESENDAR

## ANTES DEL EVENTO

*El jugador selecciona el siguiente nodo.*

*Después de derrotar al carcelero, el grupo se acerca a las celdas. Detrás de los barrotes hay una mujer y dos niños.*

**Tomy:** Bueno, encuentran a una mujer con sus dos hijos. Están asustados, pero cuando los ven acercarse, la mujer se levanta.

**Mirna Dendrar:** ¡Por favor! ¿Vienen a sacarnos de acá?

**Negro:** Sí, ya matamos a los guardias.

**Jhony:** Bueno, tampoco hacía falta decirlo así.

**Mirna Dendrar:** Gracias a los dioses...

**Papafrita:** ¿Hace cuánto están encerrados?

**Mirna Dendrar:** Los Redbrands nos trajeron hace varios días. Mi esposo intentó enfrentarlos cuando vinieron a nuestra casa.

*Mirna baja la mirada.*

**Mirna Dendrar:** Lo mataron.

**Jhony:** Uh, qué hijos de puta.

**Tomy:** Bueno, Mirna les cuenta que su marido era un carpintero del pueblo. Los Redbrands lo asesinaron por oponerse a ellos y después encerraron a su familia.

**Negro:** Bueno, más razón para hacerlos mierda.

---

## ABRIR LAS CELDAS

### SI CONSERVAN LA LLAVE DEL STEP 2

**[CONDICIÓN: inventario contiene llave_redbrands]**

*El grupo utiliza la llave encontrada anteriormente para abrir la cerradura.*

**Tomy:** Bueno, la llave encaja. Consiguen abrir la puerta.

**Jhony:** ¡VISTE QUE SERVÍA!

**Negro:** ¡BUENO, SÍ, YA ENTENDIMOS!

### SI NO CONSERVAN LA LLAVE

**[CONDICIÓN: inventario no contiene llave_redbrands]**

*El grupo utiliza las llaves recuperadas del carcelero.*

**Tomy:** Bueno, con las llaves del carcelero pueden abrir la celda sin problemas.

**Jhony:** Menos mal que lo revisé.

**Negro:** Sí, Jhony, sos un héroe.

**Jhony:** ¡Y BUENO, DE NADA!

---

## LOS PRISIONEROS SON LIBERADOS

*Mirna sale de la celda y abraza a sus hijos.*

**[OPCIONAL: Papasito vivo y presente en el rescate]**

**Papasito:** ¿Los chicos pueden caminar?

**Mirna Dendrar:** Sí. Quiero sacarlos de acá cuanto antes.

*No se resuelve todavía la salida: conservar la decisión posterior de escoltarlos o indicarles el camino.*

**[CONTINUACIÓN COMÚN]**

**Mirna Dendrar:** Muchas gracias. No sabemos cómo agradecerles.

**Papasito:** ¿Tienen oro?

**Negro:** ¡PAPASITO, BOLUDO!

**Papasito:** ¿Qué?

**Jhony:** JAJAJA, no perdió el tiempo.

**Tomy:** Papasito, acabás de rescatar a una familia que perdió todo.

**Papasito:** Ah, bueno.

**Maxi Blanco:** JAJAJA, vio la oportunidad de negocio.

**Mirna Dendrar:** No tenemos dinero, pero quizá pueda contarles algo que les sirva.

**Papafrita:** Bueno, eso sí.

---

## INFORMACIÓN SOBRE GLASSTAFF

**Mirna Dendrar:** Los Redbrands hablaban de un hombre al que llaman Glasstaff. Es quien dirige todo esto.

**Jhony:** Sí, ya nos habían dicho.

**Mirna Dendrar:** También escuché que utiliza magia. Siempre lleva un bastón de cristal.

**Tomy:** Bueno, con eso confirman que Glasstaff es un usuario de magia y no solamente otro bandido.

**Negro:** O sea que encima tenemos un maguito.

**Maxi Blanco:** Che, ¿y si le robamos el bastón?

**Tomy:** Primero tienen que encontrarlo.

**Maxi Blanco:** Bueno, era una pregunta.

---

## LA PISTA DE THUNDERTREE

*Antes de marcharse, Mirna se detiene.*

**Mirna Dendrar:** Hay otra cosa. Antes de que pasara todo esto, mi familia tenía una vieja tienda de hierbas y alquimia en Thundertree.

**Papafrita:** ¿Thundertree?

**Tomy:** Es un pueblo abandonado al norte de Phandalin.

**Mirna Dendrar:** Cuando tuvimos que irnos, dejamos algunas pertenencias escondidas. Entre ellas había un collar de esmeraldas que pertenecía a mi familia.

**Jhony:** ¿Un collar?

**Mirna Dendrar:** Sí. Está escondido bajo unos estantes, en el viejo local.

**Jhony:** Ah, mirá.

**Negro:** Ya está pensando en ir a buscarlo.

**Jhony:** ¡Y BUENO, SI NOS LO ESTÁ DICIENDO!

**Mirna Dendrar:** Si alguna vez pasan por Thundertree, pueden quedárselo. Considérenlo una recompensa por habernos salvado.

**Papasito:** ¿Cuánto vale?

**Negro:** ¡NO PUEDE SER, BOLUDO!

**Maxi Blanco:** JAJAJA, Papasito ya lo puso a la venta.

**Tomy:** ¡BUENO, NI SIQUIERA LO ENCONTRARON TODAVÍA!

---

## DECISIÓN — QUÉ HACER CON LOS PRISIONEROS

**Tomy:** Bueno, ahora tienen que decidir cómo van a sacar a la familia del escondite.

### OPCIÓN A — ACOMPAÑARLOS HASTA LA SALIDA

*El grupo escolta a Mirna y sus hijos por los pasillos que ya despejó.*

**Tomy:** Bueno, los acompañan hasta la salida de las ruinas. Como ya derrotaron a los guardias de esta zona, consiguen salir sin problemas.

**Mirna Dendrar:** Gracias. Vamos a regresar al pueblo.

**Jhony:** Bueno, suerte.

**Negro:** Y no vuelvan a meterse acá.

**Mirna Dendrar:** No pensábamos hacerlo.

**SISTEMA:**
- `mirna_rescatada = true`
- `mirna_escoltada = true`
- `mirna_destino = phandalin`
- El grupo vuelve al punto de avance del escondite.

### OPCIÓN B — INDICARLES EL CAMINO DESPEJADO

*El grupo explica a Mirna cómo salir utilizando los corredores que ya recorrieron.*

**Tomy:** Bueno, les indican el camino. Como los guardias fueron derrotados, Mirna y sus hijos pueden salir por esa ruta.

**Mirna Dendrar:** Entendido. Muchas gracias.

**Negro:** Bueno, nosotros seguimos.

**SISTEMA:**
- `mirna_rescatada = true`
- `mirna_escoltada = false`
- `mirna_destino = phandalin`

---

## DIÁLOGO CONDICIONAL — BAJAS DEL GRUPO

**[CONDICIÓN: Murió al menos un personaje de D&D antes de este evento]**

**Tomy:** Bueno, por lo menos consiguieron sacar a los prisioneros sin perder a nadie más.

**Maxi Blanco:** No digas eso, Tomi. Que todavía falta el jefe.

**Tomy:** ¡MAXI, NO ME LA MUFES!

**[CONDICIÓN: Todos los personajes de D&D siguen vivos]**

*Se omite el diálogo anterior.*

---

## FINAL DEL EVENTO

*Después de despedirse de la familia, el grupo regresa a los pasillos del escondite.*

**Tomy:** Bueno, ya rescataron a los prisioneros. Ahora pueden seguir buscando a Glasstaff.

**Negro:** Bueno, dale.

**Jhony:** ¿Falta mucho?

**Tomy:** Están bastante cerca.

**Maxi Blanco:** Eso dijiste hace como cinco peleas.

**Tomy:** ¡MAXI!

*La pantalla vuelve al mapa de nodos.*

---

## SISTEMA

> Step 6 completado.
>
> Mirna Dendrar y sus hijos rescatados.
>
> Información obtenida: Glasstaff utiliza un bastón de cristal.
>
> Nueva pista: Collar de esmeraldas en Thundertree.
>
> Siguiente nodo: **Step 7 — Descanso antes de Glasstaff.**

### FLAGS

- `mirna_rescatada = true`
- `mirna_escoltada = true | false`
- `mirna_destino = phandalin`
- `glasstaff_baston_conocido = true`
- `thundertree_collar_pista = true`

### CONTINUIDAD FUTURA

- En Phandalin, Mirna puede reconocer al grupo y agradecerles.
- En Thundertree, el collar solo estará disponible si los jugadores investigan el lugar correcto.
- La decisión de escoltar a la familia queda registrada para posibles diálogos futuros.
- Los personajes cuyos aventureros murieron pueden intervenir como jugadores en las conversaciones, pero no participar físicamente en el rescate dentro del mundo D&D.
