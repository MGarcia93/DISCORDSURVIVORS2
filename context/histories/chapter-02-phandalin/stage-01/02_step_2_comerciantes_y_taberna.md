# Capítulo 2 — Phandalin
## Stage 1 — Step 2: Comerciantes y taberna

### EVENTO — LAS PROVISIONES

*El grupo llega al almacén de Barthen para entregar las provisiones que transportaron desde el comienzo de la aventura.*

**Tomy:** Bueno, llegan al almacén de Barthen. El dueño los recibe y les paga por entregar las provisiones.

**Barthen:** Ah, por fin llegaron. Gundren me había avisado que vendrían.

**Jhony:** Bueno, ¿cuánto nos pagás?

**Barthen:** Diez monedas de oro a cada uno, como acordamos.

**Jhony:** Ah, perfecto.

**Negro:** Mirá, ahora sí tenemos plata.

**Papasito:** Che, ¿y no necesita comprar algo?

**Barthen:** ¿Cómo?

**Papasito:** Tengo algunas cosas para venderle.

**Negro:** JAJAJA, ¡RECIÉN LLEGAMOS Y YA ESTÁ VENDIENDO COSAS!

**Maxi Blanco:** Preguntale si quiere una PSP o un monitor.

**Papasito:** ¡Callate la boca!

**Tomy:** Bueno, pueden comprar provisiones y equipamiento antes de seguir.

*Se habilita la tienda del pueblo.*

### DECISIÓN OPCIONAL — COMPRAR EN LOTE

**Papasito:** Preguntale si por llevar varias cosas nos hace precio.

*Es un consejo del jugador al grupo por Discord, no una acción física de su ficha. Para negociar con Barthen, elegir un aventurero vivo y presente. Si Papasito está vivo, también puede ser el negociador.*

**OPCIÓN A: NEGOCIAR UN LOTE DE PROVISIONES**

*Elegir al menos dos provisiones disponibles en la tienda. Antes de tirar, mostrar el contenido y dos cotizaciones: precio normal y precio negociado, positivo y menor al normal. No cobrar, reservar equipo ni alterar inventario al seleccionar esta opción. La oferta no incluye vender objetos que el grupo no posea.*

*Una única prueba de Persuasión del aventurero elegido, con la dificultad social del sistema/Tomy. No repetirla con otro integrante ni al cerrar y abrir la tienda.*

**[ÉXITO]**

**Barthen:** Si se llevan ese lote, les hago el precio que hablamos. Si cambian lo que llevan, tengo que hacer otra cuenta.

**SISTEMA:** `barthen_negociacion = exitosa`; `barthen_oferta_estado = pendiente`. Conservar el lote y ambas cotizaciones mostradas; la oferta corresponde únicamente a ese lote completo, no a toda la tienda.

**[FALLO]**

**Barthen:** No puedo bajar más. Las provisiones también me cuestan a mí.

**SISTEMA:** `barthen_negociacion = fallida`; `barthen_oferta_estado = no_disponible`. Se puede comprar al precio normal o marcharse; no perder oro ni recibir equipo por fallar.

**OPCIÓN B: COMPRAR SIN NEGOCIAR O SEGUIR A LA TABERNA**

*Registrar `barthen_negociacion = omitida` y `barthen_oferta_estado = no_disponible`. Mantener los precios normales; comprar es opcional y no hace falta gastar para avanzar.*

**RESOLUCIÓN DE LA OFERTA EXITOSA**

*Antes de salir de este evento, permitir comprar el lote o rechazarlo. Comprar exige stock y oro suficientes: descontar el precio acordado y entregar el lote una sola vez; registrar `barthen_oferta_estado = usada`. Rechazarlo o salir sin comprar registra `barthen_oferta_estado = rechazada`, sin cobros ni objetos. Con oro insuficiente, permitir gestionar la compra o rechazarla; no bloquear la taberna. Las demás compras conservan sus precios normales.*

*Persistir la negociación y, si se guarda con una oferta pendiente, recuperar exactamente el lote y las cotizaciones sin volver a tirar. No acumular esta rebaja con descuentos futuros de reputación: aplicar solamente la mejor oferta válida. Sin un aventurero vivo disponible no se negocia ni se compra; los comentarios meta siguen permitidos.*

**[CONTINUACIÓN COMÚN: LA TABERNA. No reproducir respuestas de éxito o fallo si se omitió la negociación.]**

---

### EVENTO — LA TABERNA

*Después de terminar las compras, el grupo llega a la posada Stonehill.*

**Tomy:** Bueno, entran a la taberna. Hay varias mesas ocupadas y gente conversando.

**Jhony:** Bueno, una cerveza.

**Negro:** Recién entramos, boludo.

**Jhony:** ¿Y qué querés que haga en una taberna?

**Papafrita:** Igual podríamos aprovechar para hablar con la gente. En este tipo de campañas los NPC suelen darte información importante, misiones secundarias y...

**Negro:** ¡PAPAFRITA, DEJÁ DE EXPLICAR EL JUEGO!

**Jhony:** Che, Tomi, ¿puedo pedir un whisky?

**Tomy:** Sí, Jhony.

**Jhony:** Bueno, dame uno.

**Maxi Blanco:** No le des mucho, que después no para de hablar entre turnos.

**Jhony:** ¡LA CONCHA DE TU MADRE!

**Negro:** JAJAJA, «ok, mala mía».

**Jhony:** ¡CERRÁ EL ORTO!

---

### EVENTO CONDICIONAL — LA RECOMPENSA DE SILDAR

*Solo si `sildar_estado = rescatado` y su recompensa todavía no fue cobrada. Si Sildar murió, se omite la escena y no se concede este pago.*

**Tomy:** Antes de que sigan, Sildar se acerca a la mesa.

**Sildar:** Les debía una recompensa por sacarme de aquella cueva. Aquí tienen.

**Jhony:** Ah, bien. Pensé que te habías olvidado.

**Negro:** Vos no te ibas a olvidar nunca.

*Sildar entrega el pago prometido por su rescate. Es independiente de las diez monedas por aventurero que pagó Barthen por las provisiones.*

**SISTEMA:** registrar `sildar_recompensa_cobrada = true` al entregar el pago una sola vez; volver a la taberna o releer la escena no lo repite. El importe de esta recompensa no está especificado en el guion existente y queda pendiente de definición económica antes de implementarla; no reutilizar el importe de Barthen ni inventar una cifra.

---

### LOS RUMORES DEL PUEBLO

*Mientras el grupo está en la taberna, escucha a varios habitantes hablando en voz baja.*

**Habitante:** Esos tipos de rojo otra vez están molestando a los comerciantes.

**Tomy:** Escuchan que una banda llamada los Redbrands está causando problemas en Phandalin. Amenazan a los comerciantes y nadie parece querer enfrentarlos.

**Negro:** ¿Los mismos de las capas rojas que vimos afuera?

**Tomy:** Sí.

**Jhony:** Bueno, después los cagamos a palos.

**Papafrita:** Pará, primero deberíamos averiguar cuántos son y quién los dirige.

**Negro:** Bueno, preguntá vos, que te gusta hablar.

**Tomy:** De momento pueden descansar en la posada o seguir investigando el pueblo.

---

### FINAL DEL EVENTO

*Se cierra la escena de la taberna y vuelve a aparecer el mapa de nodos.*

**SISTEMA:**

> Provisiones entregadas.
>
> Recompensa: 10 monedas de oro por aventurero elegible.
>
> Recompensa de Sildar por su rescate: cobrada únicamente si llegó rescatado y se resolvió su escena de pago. Es un pago separado del de Barthen.
>
> Tienda de Barthen desbloqueada.
>
> Información descubierta: Los Redbrands.
>
> Step 2 completado.
>
> Siguiente nodo: **Step 3 — Problemas con los Redbrands.**
