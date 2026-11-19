# CAPÍTULO 1 — GOBLIN ARROWS
## STAGE 2 — EL SENDERO DE LOS GOBLINS
### STEP 7 — DESCANSO FRENTE AL ESCONDITE

*El grupo encuentra una zona protegida entre los árboles, fuera de la vista de la cueva.*

**Tomy:** Bueno, pueden hacer una pausa antes de entrar al escondite Cragmaw.

**Negro:** ¡POR FIN!

**Jhony:** ¿Y después entramos a buscar al tipo que se llevaron?

**Tomy:** Sí. Siguen buscando a Gundren, y todavía no saben qué pasó con Sildar.

**Papafrita:** Si los tienen ahí adentro, conviene no gastar todo antes de encontrarlos.

**Negro:** Bueno, recuperemos lo que podamos.

**[CONDICIÓN: cragmaw_horn_obtained = true]**

**Maxi Blanco:** Che, Tomi, ¿y el cuerno que encontramos sirve para algo?

**Tomy:** Si lo guardaron, puede servir. No les voy a decir cómo.

**Jhony:** Bueno, entonces no lo tiremos.

**[CONDICIÓN: cragmaw_horn_obtained = false]**

**Jhony:** Nos quedó pendiente el cuerno.

**Negro:** Lo tiene el dueño. Elegimos no pelearle.

**Tomy:** No lo necesitan para entrar. Pueden seguir por el acceso que consiguieron.

**[CONTINUACIÓN COMÚN]**

*Se abre la interfaz de descanso. Recuperación según las reglas del juego.*

**SISTEMA:**
> Descanso disponible.
> Al confirmar el descanso, restablecer los usos limitados de las habilidades de los personajes vivos hasta sus máximos configurados.
> Los personajes muertos no pueden revivir.
> Stage 2 — El sendero de los goblins: COMPLETADO.
> Siguiente stage: **Stage 3 — El escondite Cragmaw.**

**FLAGS:** `capitulo_1_stage_2_completado = true`; conservar `cragmaw_horn_obtained`, `cragmaw_alarma_activada`, `cragmaw_trampa_resultado` y registro de bajas.

*Conservar también `cragmaw_patrulla_resultado` y `cragmaw_guardias_resultado`. El descanso y el Stage 3 aceptan guardias derrotados o eludidos: no exigir `cragmaw_cueva_acceso_despejado = true` si `cragmaw_guardias_resultado = eludidos`. La pausa no desactiva alarmas ni elimina guardias vivos.*
