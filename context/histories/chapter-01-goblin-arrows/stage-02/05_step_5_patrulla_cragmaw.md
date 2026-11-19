# CAPÍTULO 1 — GOBLIN ARROWS
## STAGE 2 — EL SENDERO DE LOS GOBLINS
### STEP 5 — PATRULLA CRAGMAW

*Resolver el encuentro una sola vez. Al primer ingreso, si todavía no existe, inicializar `cragmaw_alarma_activada = false`; no reiniciar una alarma existente ni repetir recompensas al cargar. Sin aventureros vivos, resolver derrota, no esta escena.*

*El camino se ensancha. Una patrulla de goblins avanza con un pequeño cuerno colgado del cinturón de su jefe.*

**Tomy:** Bueno, encuentran otra patrulla. Uno parece estar a cargo y lleva un cuerno de señalización.

**Negro:** Ese va a avisar a los otros, ¿no?

**Papafrita:** Si lo dejamos tocar el cuerno, probablemente sí.

**Jhony:** Bueno, vamos a bajarlo primero.

### DECISIÓN — ENFRENTAR O DEJAR PASAR

**OPCIÓN A: ATACAR**

*Continuar por la ruta de combate original de abajo. El cuerno y la alarma se resuelven durante esa pelea, no al elegir la opción.*

**OPCIÓN B: OCULTARSE Y DEJAR PASAR LA PATRULLA**

**Negro:** O nos quedamos quietos y pasan de largo. Yo puedo hacer esa parte.

**Jhony:** Pero nos quedamos sin lo que llevan.

**Papafrita:** Sí. Y ellos sin saber que estamos acá.

*Disponible si la alarma no está activada. Una única prueba de Sigilo del grupo, con un aventurero vivo elegido como guía y considerando a todos los aventureros vivos presentes; usar la dificultad de encuentro del sistema, sin que una ficha muerta actúe o tire. Los jugadores de fichas muertas pueden comentar por Discord.*

**[ÉXITO]**

*El grupo espera cubierto hasta que la patrulla se aleja. No registra enemigos muertos ni obtiene su equipo.*

**Tomy:** Pasaron de largo. Pueden seguir hacia la cueva, pero el del cuerno se lo llevó puesto.

**SISTEMA:** `cragmaw_patrulla_resultado = eludida`; `cragmaw_horn_obtained = false`; conservar `cragmaw_alarma_activada = false`. Step 5 completado sin combate, sin botín ni recompensas por derrotar enemigos. Continuar al **Step 6 — Guardias de la cueva** y omitir el resto de este archivo.

**[FALLO]**

*Un goblin detecta al grupo. Continuar por la ruta de combate original, sin sorpresa aliada. El fallo no hace sonar automáticamente el cuerno: su portador todavía debe disponer de una acción válida para utilizarlo.*

### RUTA DE COMBATE ORIGINAL

**[CONDICIÓN: eligieron atacar o falló el intento de ocultarse. Todos los bloques restantes pertenecen exclusivamente a esta ruta.]**

*Comienza el combate.*

### MECÁNICA — SEÑAL DE ALARMA

*El portador del cuerno intentará utilizarlo si dispone de una acción válida. Los personajes vivos pueden impedirlo con las mecánicas de ataque/control aplicables.*

**[SI EL GOBLIN INTENTA TOCAR EL CUERNO]**

**Tomy:** El goblin levanta el cuerno para dar la alarma.

**Negro:** ¡NO LO DEJEN SOPLAR ESA MIERDA!

**[SI EL CUERNO SUENA]**

**Jhony:** Uh. ¿Escucharon eso?

**Tomy:** Sí. También lo escucharon los que están más adelante.

**SISTEMA:** `cragmaw_alarma_activada = true`

**[SI IMPIDEN LA SEÑAL]**

**Tomy:** Consiguieron evitar que diera la alarma.

**Negro:** Bueno, una bien.

**SISTEMA:** `cragmaw_alarma_activada = false`

### DESPUÉS DEL COMBATE

**Jhony:** Bueno, ¿qué tenía el jefe?

**Tomy:** Entre sus cosas encuentran el cuerno de señalización.

**Papafrita:** Guardémoslo. Capaz sirve más adelante.

**Negro:** Bueno, pero no lo toques ahora, boludo.

**SISTEMA:**
> Step 5 completado.
> Patrulla Cragmaw derrotada.
> Objeto obtenido: Cuerno Cragmaw.
> Siguiente nodo: **Step 6 — Guardias de la cueva.**

**FLAGS:** `cragmaw_horn_obtained = true`; conservar `cragmaw_alarma_activada`.

**REGISTRO ADICIONAL:** al ganar esta ruta, `cragmaw_patrulla_resultado = derrotada`. En derrota no completar el nodo ni entregar el cuerno. Una alarma activada se conserva aunque después muera su portador.
