# STEP 7 — DESCANSO ANTES DE GLASSTAFF

## ANTES DEL DESCANSO

*El jugador selecciona el último nodo del stage.*

*El grupo llega a una habitación abandonada del escondite. Hay una mesa, algunas sillas y varios barriles vacíos.*

**Tomy:** Bueno, encuentran una habitación que parece haber sido utilizada como depósito. Pueden descansar acá antes de continuar.

**Negro:** Por fin.

**Jhony:** ¿Pero falta mucho para el jefe?

**Tomy:** Están cerca. Les conviene recuperar recursos.

**Papafrita:** Sí, porque si Glasstaff es un mago, seguramente tiene conjuros que pueden complicarnos bastante.

**Negro:** Ahí está, arrancó la guía.

**Papafrita:** ¡Y BUENO, TE ESTOY AVISANDO!

*Maxi Blanco observa una silla vieja junto a la mesa.*

**Maxi Blanco:** Che, ¿esa silla se puede usar?

**Tomy:** Sí, Don. Es una silla.

**Maxi Blanco:** ¿Pero está en buen estado?

**Tomy:** ¿Qué?

**Maxi Blanco:** Porque la anterior estaba medio rota.

**Jhony:** JAJAJA, ¿otra vez con las sillas?

**Tomy:** ¡MAXI, SENTATE DE UNA VEZ!

**Maxi Blanco:** Bueno, quería saber.

---

## DESCANSO

*Se abre la interfaz de descanso.*

**SISTEMA:**

> Descanso disponible.
>
> Recuperación de recursos según las reglas del juego.
>
> Al confirmar el descanso, restablecer los usos limitados de las habilidades de los personajes vivos hasta sus máximos configurados.
>
> Gestión de equipo, objetos y habilidades.
>
> Los personajes muertos no pueden recuperarse ni volver al combate.

*Los jugadores preparan sus personajes para el siguiente enfrentamiento.*

---

## DIÁLOGOS OPCIONALES DURANTE EL DESCANSO

**[CONDICIÓN: Papasito está vivo y disponible]**

**Papasito:** Che, ¿alguien quiere comprar un monitor?

**Negro:** ¡PAPASITO, ESTAMOS EN UNA MAZMORRA!

**Papasito:** ¿Y?

**Jhony:** JAJAJA, no pierde una oportunidad.

---

**[CONDICIÓN: Solago está vivo y disponible]**

**Solago:** Che, ¿cuánto falta?

**Jhony:** ¿Por?

**Solago:** Nada, quería saber.

**Negro:** JAJAJA, ¿te llamó la jermu?

**Solago:** ¡NO, PELOTUDO!

---

**[CONDICIÓN: Warrior está vivo y disponible]**

**Warrior:** Acá hay hongos, ura.

**Negro:** ¿Y?

**Warrior:** Nada, te decía.

**Jhony:** JAJAJA, este se puso a cosechar.

---

## DIÁLOGO CONDICIONAL — ESTADO DEL GRUPO

### SI NO MURIÓ NINGÚN PERSONAJE

**[CONDICIÓN: personajes_muertos = 0]**

**Tomy:** Bueno, hasta ahora vienen bastante bien. Todavía tienen a todos los personajes.

**Maxi Blanco:** Mirá, parece que el balanceo funcionó.

**Tomy:** Maxi, no empieces.

**Maxi Blanco:** No dije nada.

### SI MURIERON ENTRE 1 Y 3 PERSONAJES

**[CONDICIÓN: personajes_muertos >= 1 y <= 3]**

**Tomy:** Bueno, antes de seguir, acuérdense de que los personajes que murieron no pueden volver al combate.

**Negro:** Sí, ya sabemos.

**Maxi Blanco:** Es que Tomi bloqueó hasta sus propios permisos.

**Tomy:** ¡MAXI, YA SÉ LO QUE HICE!

### SI MURIERON 4 O MÁS PERSONAJES

**[CONDICIÓN: personajes_muertos >= 4]**

**Tomy:** Bueno... con los personajes que les quedan, tengan cuidado con Glasstaff.

**Maxi Blanco:** Che, Tomi, ¿y si le bajás un poquito la dificultad?

**Tomy:** Ya ajusté lo que pude.

**Jhony:** Bueno, peor sería no poder seguir.

**Tomy:** Exactamente.

*Si no queda ningún personaje apto para combatir, no se habilita el enfrentamiento. Se deriva al estado de derrota correspondiente.*

---

## FINAL DEL STAGE

*Después del descanso, el grupo se prepara para continuar.*

**Tomy:** Bueno, están listos. Más adelante se encuentra la zona privada de Glasstaff.

**Jhony:** ¿Y lo podemos matar?

**Tomy:** Pueden intentar capturarlo también.

**Negro:** Bueno, vemos cuando lleguemos.

**Papafrita:** Igual sería mejor interrogarlo. Por los documentos sabemos que tiene relación con la Araña Negra.

**Jhony:** Ah, cierto.

**Maxi Blanco:** Mirá, Jhony se acordó de la historia.

**Jhony:** ¡Y BUENO, TAMPOCO SOY PELOTUDO!

**Negro:** JAJAJA.

**Tomy:** Bueno, sigan.

*La pantalla vuelve al mapa.*

---

## SISTEMA

> Step 7 completado.
>
> Descanso realizado.
>
> **Stage 3 — La mansión Tresendar completado.**
>
> Siguiente stage: **Stage 4 — Glasstaff.**

### FLAGS

- `tresendar_stage_3_completado = true`
- `descanso_pre_glasstaff = true`
- Conservar `tresendar_entrada`, `nothic_resultado`, `mirna_rescatada`, `mirna_escoltada`, `thundertree_collar_pista` y las bajas registradas.
- Los recursos recuperados dependen del sistema de descanso implementado.
