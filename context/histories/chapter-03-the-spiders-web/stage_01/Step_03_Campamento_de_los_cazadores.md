# STEP 3 — EL CAMPAMENTO DE LOS CAZADORES

**Capítulo 3 — La telaraña de la Araña Negra**  
**Stage 1 — Tras el rastro de Gundren**

## ANTES DEL EVENTO

*Tras abandonar el camino de los bandidos, el grupo llega a un claro con tiendas, fogatas y una plataforma de vigilancia. Dos cazadores revisan sus arcos.*

**Tomy:** Encuentran un campamento de cazadores y leñadores. Parece que llevan varios días acá.

**Jhony:** ¿Y tienen algo para vender?

**Negro:** ¡PERO SI RECIÉN SALIMOS DEL PUEBLO, BOLUDO!

**Jhony:** ¡Y BUENO, CAPAZ TIENEN ALGO!

**Papafrita:** Pará, primero preguntémosles por los goblins.

**Cazador:** Buenas. No solemos recibir viajeros por este camino.

**Maxi Blanco:** Buscamos información sobre unos goblins.

**Cazador:** ¿Los Cragmaw?

**Papafrita:** Sí, esos mismos.

**Cazador:** Entonces tienen problemas.

**Jhony:** Y... sí. Secuestraron a un enano y lo estamos buscando.

**Negro:** Ah, cierto, el enano.

**Tomy:** ¡NEGRO, ES LITERALMENTE EL OBJETIVO DE LA CAMPAÑA!

**Negro:** ¡BUENO, YA ME ACORDÉ!

## EL MAPA DE LOS BANDIDOS

*El grupo muestra el mapa de las rutas saqueadas.*

**Cazador:** Reconozco las marcas. Son caminos donde desaparecieron caravanas.

**Papafrita:** ¿Sabés para dónde llevan las cosas?

**Cazador:** Hemos visto patrullas moviéndose hacia el norte, pero no su escondite exacto. Antes robaban provisiones; ahora parecen buscar personas.

**Maxi Blanco:** ¿Personas?

**Cazador:** Hace unos días vimos a varios goblins llevando un prisionero encapuchado.

**Jhony:** ¿Un enano?

**Cazador:** No pudimos verlo bien.

**Tomy:** Podría estar relacionado con Gundren, pero todavía no hay confirmación.

## EL PROBLEMA DEL CAMPAMENTO

**Vigía:** ¡Héctor! Encontré más huellas cerca del arroyo.

**Héctor:** ¿Otra vez?

**Vigía:** Sí. Estuvieron acá anoche.

**Héctor:** Los goblins nos roban provisiones. Hace dos noches desaparecieron herramientas y ayer mataron un caballo.

**Jhony:** Uh, qué hijos de puta.

**Negro:** Bueno, los cagamos a palos.

**Héctor:** Preferiríamos evitar una pelea. Somos cazadores, no soldados.

**Negro:** Nosotros ya venimos peleando con estos desde el primer capítulo.

**Maxi Blanco:** JAJAJA, tenemos experiencia laboral.

### AÑADIDO APROBADO — WARRIOR ENCUENTRA EL RASTRO

*Mientras conversan, Warrior se aparta hacia unos arbustos.*

**Warrior:** Che, ura. Vengan a ver esto.

**Negro:** ¿Qué encontraste?

**Warrior:** Pisadas. Y ramas cortadas.

**Tomy:** Warrior reconoce que alguien atraviesa esta parte del bosque frecuentemente.

**Jhony:** ¿Los goblins?

**Warrior:** Seguramente. Mirá cómo están pisadas las plantas.

**Solago:** Pará, pero las plantas se pisan solas también.

**Warrior:** ¿Cómo se van a pisar solas, ura?

**Solago:** Y... cuando crecen para abajo.

**Maxi Blanco:** ¿Cómo que crecen para abajo?

**Solago:** Las raíces, Maxi. ¿Nunca viste una planta?

**Negro:** JAJAJA, pará, tiene un punto.

**Papafrita:** No, no tiene un punto. Las raíces no tienen nada que ver con las pisadas.

**Tomy:** Mientras discuten botánica, Warrior identifica un camino utilizado por goblins.

**Warrior:** Lleva al arroyo. Si seguimos por acá, los encontramos.

*Si Warrior vive, aporta ventaja al rastreo. Si murió, otro personaje puede encontrar las huellas con una prueba; el jugador de Warrior solo puede comentar.*

## DECISIÓN — QUÉ HACER

**Tomy:** Pueden ayudar a preparar una defensa o seguir inmediatamente las huellas.

### OPCIÓN A — AYUDAR AL CAMPAMENTO

**Héctor:** ¿De verdad van a ayudarnos?

**Jhony:** Sí, mientras podamos pegarles a los goblins.

**Papafrita:** Podemos organizar una defensa y preparar trampas.

**Negro:** Uh, otra vez trampas.

**Maxi Blanco:** ¿Y si hacemos que entren por un solo lado?

**Tomy:** Prueba grupal de Supervivencia o Investigación, solo con personajes vivos.

**[ÉXITO]**

*El grupo coloca obstáculos y posiciones de cobertura.*

**Héctor:** Bien pensado. Si vienen esta noche, tendrán una sorpresa.

- `cazadores_decision = ayudar`
- `cazadores_defensa_preparada = true`
- Ventaja táctica en el Step 4.

**[FALLO]**

*Logran reforzar posiciones, pero las trampas no funcionan como esperaban.*

**Jhony:** Bueno, por lo menos hicimos algo.

**Negro:** Sí, perder tiempo.

- `cazadores_decision = ayudar`
- `cazadores_defensa_preparada = false`

### OPCIÓN B — SEGUIR LAS HUELLAS

**Jhony:** Para mí vamos directamente a buscarlos.

**Negro:** Sí, así no esperamos hasta la noche.

**Papafrita:** Con una defensa tendríamos mejor posición.

**Héctor:** Si van a seguirlos, tengan cuidado. Los vimos cruzar el arroyo.

- `cazadores_decision = perseguir`
- `cazadores_defensa_preparada = false`
- Encuentro fuera del campamento.

## UNA INSIGNIA CRAGMAW

*Héctor muestra una pieza de hierro con una cabeza de goblin.*

**Héctor:** Encontramos esto cerca del arroyo.

**Papafrita:** Es el símbolo de los Cragmaw.

**[CONDICIÓN: cragmaw_horn_obtained = true]**

**Tomy:** Comparan la insignia con el cuerno del primer capítulo. Las marcas pertenecen a la misma tribu.

**[CONDICIÓN: cragmaw_horn_obtained != true]**

**Tomy:** La insignia tiene el mismo símbolo que aparece en el mapa recuperado de los bandidos.

## EL CAZADOR DESAPARECIDO

**Héctor:** Uno de nuestros compañeros intentó seguir a los goblins hace unos días. Todavía no volvió.

**Papafrita:** ¿Desapareció?

**Héctor:** Encontramos parte de sus cosas cerca del arroyo.

**Jhony:** Capaz sigue vivo.

**Héctor:** Eso esperamos.

**Maxi Blanco:** Che, Tomi, ¿y si lo encontramos muerto?

**Tomy:** Entonces descubrirán qué le pasó.

**Maxi Blanco:** Mirá qué alentador.

**Tomy:** ¡MAXI, NO PUEDO GARANTIZAR QUE TODOS LOS NPC ESTÉN VIVOS!

**Maxi Blanco:** Bueno, preguntaba.

**[CONDICIÓN: personajes_muertos >= 1]**

**Tomy:** Tengan cuidado con el siguiente encuentro. No pueden recuperar a los personajes perdidos.

**Maxi Blanco:** Sí, ya sabemos. No hace falta que nos lo recuerdes cada cinco minutos.

## FINAL

**Héctor:** Si encuentran a nuestro compañero, por favor tráiganlo de vuelta.

**Jhony:** Vamos a ver qué encontramos.

**Papafrita:** Acordate de que buscamos información sobre Gundren, no solo goblins para matar.

**Jhony:** Podemos hacer las dos cosas.

**Tomy:** La siguiente zona es el arroyo.

## SISTEMA

- `cazadores_campamento_descubierto = true`
- `cazadores_decision = ayudar | perseguir`
- `cazadores_defensa_preparada = true | false`
- `cazadores_insignia_cragmaw = true`
- `cazador_desaparecido_pista = true`
- Conservar `mapa_rutas_saqueadas`, `cragmaw_horn_obtained`.
- Siguiente nodo: **Step 4 — La patrulla del arroyo**.
