# Plan de combate táctico isométrico

Estado: dirección aprobada por el usuario; prototipo visual implementado; integración al motor pendiente.
Actualizado: 28 de noviembre de 2026.

Alcance: este documento define el nuevo tipo de combate y reemplaza las suposiciones de presentación lateral de `02_GDD_MECANICAS.md` y `09_PLAN_MOTOR_COMBATE.md`. No autoriza por sí solo la integración completa al motor ni el reemplazo de la pantalla de combate actual. La integración técnica se detalla en `14_PLAN_INTEGRACION_TACTICA.md`.

## 1. Precedencia y continuidad

Se conserva sin cambios:

- La campaña, la narrativa, la muerte permanente y las reglas de descanso.
- Los dados y las tiradas visibles para acciones importantes.
- La identidad de los cuatro protagonistas y el pixel art detallado.
- Phaser 4 + TypeScript + Vite como stack del juego.
- El núcleo de dominio ya verificado: línea temporal por velocidad, daño, condiciones, habilidades y usos limitados.

Cambia la capa espacial y su presentación: el combate deja de ser lateral con posiciones fijas y pasa a un tablero isométrico por casillas con alturas.

## 2. Dirección visual

- Tablero isométrico en pixel art, con suelo, escalones, paredes y objetos.
- Sprites de personajes sobre la casilla, con estados de reposo, seleccionado, preparación, ataque, daño y muerte.
- Interfaz de combate con menú lateral de acciones, estado del personaje activo, vida, orden de turnos y daño flotante.
- Referencia de dirección: la lámina táctica provista por el usuario. Los sprites trazados viven en `web/assets/sprites/mage/`.

## 3. Reglas confirmadas

| ID | Regla |
|---|---|
| T1 | El tablero es una cuadrícula de cuatro direcciones. Una casilla diagonal se alcanza con dos pasos ortogonales, nunca en un solo movimiento. |
| T2 | Cada casilla tiene un nivel de altura. Todos los personajes pueden subir o bajar un nivel por paso; algunos pueden superar desniveles mayores. La altura no otorga bonificación de daño. |
| T3 | El movimiento es propio de cada personaje y es independiente de su capacidad de superar desniveles. |
| T4 | Cada turno permite moverse y realizar una acción. El movimiento puede repartirse antes y después de la acción sin superar el total del personaje. |
| T5 | Se puede atravesar casillas ocupadas por aliados y por enemigos, pero no terminar el movimiento en una casilla ocupada. Las fichas muertas no liberan su casilla: también se pueden atravesar, pero no usar como destino. Los obstáculos del escenario y los desniveles no superables bloquean el paso. |
| T6 | El ataque cuerpo a cuerpo admite como máximo un nivel de diferencia, hacia arriba o hacia abajo. Dos niveles o más obligan a reposicionarse. |
| T7 | Los ataques a distancia pueden cruzar alturas. |
| T8 | Solo los obstáculos del escenario bloquean la línea de visión. Las unidades, aliadas o enemigas, no bloquean los ataques a distancia ni reciben daño por estar en la trayectoria. |
| T9 | Cada ataque define su propio alcance, el desnivel que admite, cuántas casillas afecta y a qué facciones afecta (aliados, enemigos o ambos). Para el alcance, las ocho casillas alrededor cuentan como distancia uno, incluidas las diagonales; esto no cambia el movimiento ortogonal de T1. |
| T10 | Al elegir Mover se iluminan las casillas alcanzables con el movimiento restante. No se dibuja la ruta: se elige el destino. |
| T11 | Al elegir Atacar se iluminan las casillas donde el ataque puede apuntar. Al pasar el cursor por una casilla válida se muestra el área que afectaría antes de confirmar. |
| T12 | Las habilidades que no requieren elegir objetivo muestran directamente a quién o qué afectan y esperan confirmación. |
| T13 | Inspeccionar consume la acción del turno. La búsqueda combina una tirada con una estadística del personaje contra la dificultad del lugar; el éxito encuentra una poción y el fallo gasta la acción sin encontrarla. |
| T14 | Los puntos de búsqueda de pociones son visibles en el mapa e indican que pueden inspeccionarse. |
| T15 | Las pociones encontradas se guardan en un inventario compartido del grupo; no curan automáticamente. |
| T16 | Usar un ítem consume la acción del turno y conserva el movimiento restante. |
| T17 | El turno termina con un comando explícito o automáticamente cuando se gastaron la acción y todo el movimiento. |

## 4. Decisiones abiertas

Estas decisiones no están aprobadas y no deben resolverse por inferencia:

- Valores concretos de movimiento, trepar y salto por personaje.
- Si el salto permite cruzar huecos entre plataformas o solo desniveles.
- Qué alturas de obstáculo bloquean la línea de visión. El módulo de targeting recibe por ahora las casillas de escenario que bloquean explícitamente; no deduce esta política de la altura ni del bloqueo de movimiento.
- Formas y tamaños de área por habilidad, y fuego amigo por habilidad.
- Estadística, modificadores y dificultades de las tiradas de inspección.
- Reglas de la inteligencia enemiga: cómo elige movimiento y objetivo.
- Grado de reutilización de la línea temporal por velocidad existente.
- Mapeo definitivo de los sprites a los cuatro protagonistas y arte de enemigos.
- Persistencia del estado del tablero y versión del esquema de guardado.
- Si el combate táctico reemplaza la pantalla actual o convive con ella durante la transición.

## 5. Impacto técnico

- **Dominio:** agregar modelo de tablero (coordenadas, altura, ocupación), movimiento con costo y pathfinding, y objetivos espaciales con alcance, desnivel, línea de visión y área.
- **Esquema:** el campo `position` actual es un slot 0..3 persistido y validado como único por lado. Migrarlo a coordenadas de tablero requiere una versión nueva del esquema y su prueba de compatibilidad.
- **Contenido:** las habilidades necesitan declarar alcance, forma de área, desnivel admitido y facciones afectadas.
- **Presentación:** nuevo render isométrico y nuevo HUD. El prototipo usa Canvas 2D; la integración definitiva mantiene Phaser como stack del juego.
- **Campaña:** el mapa de campaña y la narrativa no cambian; cambia la resolución de cada encuentro.

## 6. Fases

| Fase | Alcance | Estado |
|---|---|---|
| F1 | Prototipo visual jugable: mapa con cuatro alturas, movimiento, ataque y HUD provisional. | Implementado. |
| F2 | Reglas de dominio del tablero con pruebas: movimiento, altura, ocupación, targeting y línea de visión. | Pendiente. |
| F3 | Contenido táctico: alcances, áreas y desniveles por habilidad. | Pendiente. |
| F4 | Inteligencia enemiga de movimiento y ataque. | Pendiente. |
| F5 | Integración con campaña, persistencia y migración de esquema. | Pendiente. |
| F6 | Arte final, animaciones y pulido visual. | Pendiente. |

## 7. Verificación

- Pruebas de dominio para cada regla T1–T17 que sea ejecutable.
- Pruebas de navegador del prototipo: mover, atacar, daño, contraataque y derrota.
- Comparación visual contra la referencia aprobada.
- Prueba diferencial del comportamiento existente que comparta código modificado.
- Las capturas y pruebas no equivalen a aprobación artística: la aceptación visual es del usuario.

## 8. Prototipo actual

- `web/tactical-prototype.html` y `web/tactical-prototype.ts`.
- Ramos `feat/tactical-combat`, commits `954fce9` y `fa72d8d`.
- Sprites: `web/assets/sprites/mage/` con seis estados y lienzo compartido de 135×95.
- Los valores del prototipo son provisionales: vida, daño, movimiento y altura son de demostración.
