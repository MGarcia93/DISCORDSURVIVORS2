# CAPÍTULO 1 — GOBLIN ARROWS
## STAGE 2 — EL SENDERO DE LOS GOBLINS
### STEP 6 — GUARDIAS DE LA CUEVA

*Resolver una sola vez y únicamente con aventureros vivos disponibles. La alarma conserva el resultado del Step 5; no se reinicia para habilitar una ruta.*

*El bosque se abre frente a una pared rocosa. Detrás de unos arbustos se distingue la entrada de una cueva; un arroyo sale del interior.*

**[CONDICIÓN: cragmaw_alarma_activada = false]**

**Tomy:** Bueno, llegaron sin que sonara ninguna alarma. Los guardias están hablando entre ellos.

**Negro:** Bien, los agarramos desprevenidos.

**[CONDICIÓN: cragmaw_alarma_activada = true]**

**Tomy:** Bueno, parece que el cuerno avisó a estos guardias. Ya están mirando hacia el sendero con las armas listas.

**Negro:** ¡Y BUENO, AHORA A PEGAR!

### DECISIÓN — CRUZAR SIN SER VISTOS O COMBATIR

**OPCIÓN A: COMBATIR**

*Disponible con o sin alarma. Continuar por el combate original de abajo.*

**OPCIÓN B: BUSCAR UN PASO FUERA DE SU VISTA**

*Disponible solamente con `cragmaw_alarma_activada = false`. Una única prueba de Sigilo del grupo, guiada por un aventurero vivo elegido por el jugador y considerando a todos los aventureros vivos presentes. No requiere tener el cuerno ni lo consume.*

**[ÉXITO]**

*El grupo aprovecha los arbustos para alcanzar la zona protegida del descanso sin pasar frente a los guardias. Desde allí puede acceder al escondite sin cruzar su línea de visión; no despeja la entrada principal.*

**Tomy:** Consiguieron pasar sin que los vieran. Los guardias siguen ahí; no los derrotaron.

**SISTEMA:** `cragmaw_guardias_resultado = eludidos`; `cragmaw_cueva_acceso_despejado = false`. Step 6 completado sin combate ni botín. Continuar al **Step 7 — Descanso frente al escondite** y omitir el resto del archivo. No elimina ni altera los encuentros interiores del Stage 3.

**[FALLO]**

*Los guardias descubren el intento. Continuar al combate original sin sorpresa aliada; no entregar recompensas antes de ganarlo. La alarma del cuerno no cambia por esta prueba.*

### RUTA DE COMBATE ORIGINAL

**[CONDICIÓN: eligieron combatir o falló el intento de pasar. Todos los bloques restantes pertenecen exclusivamente a esta ruta.]**

*Comienza el combate contra los guardias goblin de la entrada.*

### DIÁLOGOS REACTIVOS

**[SI JHONY ATACA CUERPO A CUERPO; requiere vivo y activo]**

**Jhony:** ¡TOMÁ!

**Negro:** ¡DALE, TERMINEMOS Y ENTRAMOS!

**[SI PAPAFRITA USA FURIA; requiere vivo y activo]**

**Papafrita:** ¡VENGAN, HIJOS DE PUTA!

**Jhony:** Bueno, ya se calentó.

**[SI SOLAGO CUBRE A UN ALIADO; requiere vivo y activo]**

**Solago:** ¡YO LO CUBRO!

**Negro:** ¡BUENO, NO TE MUERAS!

### DESPUÉS DEL COMBATE

*Los últimos guardianes caen. El grupo se asoma hacia la entrada de la cueva.*

**Tomy:** Bueno, despejaron los accesos. Desde adentro escuchan goblins, lobos y agua corriendo.

**Jhony:** ¿Entramos?

**Papafrita:** Primero descansemos si podemos.

**Negro:** Por favor.

**SISTEMA:**
> Step 6 completado.
> Guardias de la cueva derrotados.
> Siguiente nodo: **Step 7 — Descanso frente al escondite.**

**FLAGS:** `cragmaw_cueva_acceso_despejado = true`

**REGISTRO ADICIONAL:** al ganar esta ruta, `cragmaw_guardias_resultado = derrotados`. En derrota no completar el nodo ni habilitar el descanso siguiente.
