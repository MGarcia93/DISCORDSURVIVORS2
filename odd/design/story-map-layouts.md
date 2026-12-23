# Fichas de diseño de los 50 escenarios de campaña

Documento de continuidad: describe qué construir, qué conservar y cómo reconocer cada escenario sin recuperar la conversación.
Estado: propuesta espacial detallada; no acredita implementación, balance ni aprobación visual de los mapas 2–50. El mapa 11 tiene una referencia Dev aprobada, no una integración de campaña terminada.

Actualización de ejecución 2026-12-11: M02–M10 están implementados y comprobados funcionalmente en `1b645ad`, con aprobación visual pendiente. Ver el registro de ejecución al final. Las demás fichas conservan su estado de propuesta, salvo la referencia Dev M11 ya aceptada.
Relacionado: [especificación y progreso](../tasks/story-map-redesign.md). Fecha: 2026-12-08. Las fichas usan español por ser la ampliación del diseño solicitado en español.

Revisión 2026-12-10: cada ficha añade **Silueta jugable**, **Volumen y altura ambiental** y **Escala frente a personajes**. Son objetivos de diseño que requieren comprobación visual, no mediciones ya realizadas. No se afirma que todos los assets actuales sean pequeños.

## Cómo retomar este trabajo

1. Leer las reglas comunes y la ficha `MNN` solicitada; no reconstruir el diseño desde el nombre del encuentro.
2. Buscar su `Encuentro` en `src/story/storyIndex.ts`: `binding.key` identifica el encuentro y `source` identifica el guion. Leer ese guion antes de implementar. El índice se genera desde `src/story/chapters/**`; no editarlo a mano.
3. Consultar `data/encounters/*.json`, el mapa enlazado y los cofres en `web/app/storyLoot.ts`. Conservar identidad, composición y efectos; los nombres históricos pueden describir mal el lugar.
4. Revisar el estado real en `odd/tasks/story-map-redesign.md` y el diff: hay trabajo previo del capítulo 1 sin confirmar. No sobrescribirlo suponiendo un árbol limpio.
5. Dibujar primero la distribución de casillas y los volúmenes. Después colocar decoración. Probar con los personajes existentes y con el tamaño real de los enemigos.
   Consultar los tres campos de forma/volumen/escala antes de fijar el ancho y alto del archivo: el contenedor rectangular no debe decidir la forma del escenario.
6. Registrar coordenadas finales, assets exactos y prueba visual siguiendo la ficha de cierre. Solo entonces marcar el mapa implementado. Modificar esta descripción si el diseño cambia, indicando por qué.

## Alcance autorizado y estado

- La entrega actual es documentación. La secuencia solicitada es describir primero y construir después; no ejecutar una migración de campaña solo por encontrar este archivo.
- M01 queda completamente intacto. M02–M50 se describen individualmente, pero no exigen 49 archivos de mapa distintos.
- M11 y M01 son referencias de composición y reconocimiento del lugar, no plantillas que deban copiarse en todos los biomas.
- Los 50 números identifican encuentros autorados. Las ramas de Thundertree y Wyvern Tor son alternativas, no una obligación de recorrer ambas en una partida.
- M11 ya está en `/dev/phandalin.html`; sus cuatro caminantes no prueban por sí solos compatibilidad con combate, objetivos o despliegues de campaña.
- No alterar diálogos, kits, cantidad o identidad de combatientes, alarmas, decisiones, inventario, recompensas ni guardados para acomodar una escena.
- El problema preexistente de preparación con aliados muertos sigue pendiente; no declarar recorrida toda la campaña a partir de las capturas Dev.

## Convenciones espaciales

### Pantalla, mundo y altura

- Arriba/abajo/izquierda/derecha son direcciones **en pantalla**. No equivalen automáticamente a los ejes x/y isométricos ni a norte/sur del guion.
- La cámara isométrica permanece coherente. Cambiar la aproximación no implica girar los sprites ni reflejar textos y puertas.
- La orientación describe dónde comienza el grupo y dónde está el foco del encuentro. No obliga a que todos los enemigos miren o se alineen igual.
- `h0`, `h1`, etc. son cotas relativas propuestas. No son coordenadas finales ni requisitos narrativos. Cada paso debe cumplir la movilidad real; no inventar saltos, escaleras-teletransporte o bonificaciones de altura.
- Las cotas de M11/M12 son las de su fuente aprobada: no normalizarlas a las cotas ilustrativas de otras fichas.

### Zonas que debe ubicar quien implementa

Cada ficha identifica: **A** acceso del grupo; **B** espacio de encuentro; **C** foco narrativo; **D** continuidad visual hacia el siguiente lugar, cuando corresponda. A/B/C no son rectángulos rígidos ni coordenadas de motor.

- El núcleo A–B–C debe quedar visible a escala normal. D puede continuar fuera del encuadre, pero no puede ocultar una unidad, un objetivo o un cofre necesario.
- Un umbral del borde pertenece a un muro, montaña o edificio que continúa más allá. No dejar una cueva o portón como objeto aislado en mitad del suelo.
- Una puerta dibujada no crea una interacción. Un camino que sale de pantalla no autoriza una ruta nueva de progresión.
- Un edificio exterior puede estar en medio de un pueblo si la geografía lo justifica; la regla del borde afecta al límite del lugar al que se está entrando, no a toda construcción.
- Muros cercanos a cámara deben dejar leer las casillas. Si el arte tapa unidades, ajustar encuadre, colocación o pieza; no sustituirlo silenciosamente por transparencia o mecánicas nuevas.

### Transitabilidad y despliegue

- Suelo dibujado, colisión, bloqueo visual y altura se comprueban por separado. Una copa no necesariamente bloquea todo su rectángulo; una pared sí necesita una huella coherente.
- A y B deben admitir todos los combatientes actuales en casillas libres y distintas. Los rangos de anchura aquí propuestos se ajustan al roster real, no al revés.
- Los recorridos secundarios no son obligatorios: un puente puede tener uno; una plaza puede ofrecer varios. Nunca agregar un rodeo que anule la situación del guion.
- Enemigos a distancia permanecen en casillas legales y alcanzables según las reglas actuales. No colocarlos en ventanas o techos solo porque visualmente parecen posiciones cómodas.
- Una azotea transitable exige suelo real y accesos conectados. Tejados inclinados y decorativos no se convierten en plataformas por esta propuesta.
- No crear interior y azotea simultáneos en la misma coordenada mediante este rediseño. Un motor de capas superpuestas sería otro alcance.

### Silueta jugable: el mapa no es un cuadrado que haya que rellenar

- Separar **lienzo**, **contenedor de datos**, **contorno de suelo visible** y **conjunto de casillas transitables**. Un contenedor rectangular puede contener una L, una S, un puente, varias cámaras o una huella irregular; no autoriza rellenar los huecos con suelo transitable.
- Primero trazar A–B–C, las masas de montaña/edificio y los límites; después calcular el contenedor necesario. No diseñar un cuadrado y poner árboles en las esquinas para disimularlo.
- El suelo se corta donde lo explica la escena: roca, vacío, agua, paredes o continuidad fuera del encuadre. No toda forma irregular necesita un precipicio flotante alrededor.
- Una habitación rectangular puede ser correcta. La variedad depende de la geografía, no de prohibir rectángulos o convertir todos los mapas en una L.
- En las fichas nuevas, las letras L/T/S describen la silueta proyectada en pantalla, no una obligación de rotar la cámara o usar movimientos diagonales que el motor no soporte.
- Los huecos no transitables se verifican tanto en movimiento como en selección, alcance y presentación. No introducir un formato nuevo para formas irregulares sin comprobar primero la representación ya disponible.

### Volumen y altura ambiental: construir el lugar, no subir sus bordes

- Distinguir **altura visual del objeto**, **cota del suelo transitable** y **acceso entre cotas**. Una casa de gran volumen puede tener techo bloqueado; una terraza de poca altura puede ser un segundo espacio jugable real.
- En ciudad y castillo usar fachadas, basamentos, escaleras, terrazas, plataformas y, donde la ficha lo proponga, azoteas planas. En mina usar plataformas de trabajo y frentes de extracción; en bosque/cueva usar pendientes y repisas naturales. No sustituir todos esos elementos por montículos de tierra.
- Una altura útil necesita superficie donde quepan unidades y desplazamientos. Un escalón perimetral de una casilla sin propósito no satisface este criterio.
- Una azotea jugable tiene huella de varias casillas, coronación/fachada debajo, superficie plana y escalera conectada. Reservar esa huella como volumen sólido en planta: no habilitar al mismo tiempo una habitación bajo ella.
- La fachada debe corresponder a la altura del techo; no dibujar una casa alta bajo un techo cuya cota solo representa un escalón. Elegir cotas y piezas juntas según la proyección real.
- No forzar altura jugable en todas las habitaciones. Allí la escala de paredes, columnas y puertas puede dar volumen mientras el suelo permanece plano.
- M11/M12 conservan su escena aprobada: sus terrazas ya aportan elevación; esta revisión no habilita sus tejados inclinados ni obliga a rehacer sus casas.

### Escala: la medida es el personaje visible, no el tamaño del PNG

1. Usar los sprites aprobados a su escala de presentación real en combate. Medir cuerpo visible desde pies hasta cabeza y ancho corporal; ignorar márgenes transparentes, arma extendida y tamaño del frame como sustitutos de esas medidas. Probar también al enemigo de mayor huella que participe.
2. Colocar referencias lado a lado: personaje/puerta, personaje/fachada, personaje/escalera, personaje/mobiliario y personaje/umbral de cueva. Comparar con los pies apoyados en la misma cota y con una cámara conocida. La escala usada por el Dev de Phandalin no define automáticamente el estándar de toda la campaña.
3. Dimensionar edificios como volúmenes de varias casillas, con entrada, muro y profundidad creíbles. No comprimir una vivienda completa en un prop de una casilla porque el atlas incluya una casa entera.
4. Puertas y pasos destinados al grupo deben tener hueco visible y base de colisión compatibles con quienes pasan. Muebles y barandas deben leerse con relación al cuerpo; árboles, casas y torres deben diferenciarse de arbustos, cofres y postes por su volumen, no solo por su nombre.
5. Si una pieza es demasiado pequeña, elegir entre composición modular, más superficie ocupada o una variante nueva. Escalar una imagen también obliga a revisar ancla, huella, bloqueo y profundidad de dibujo; no basta agrandar el sprite encima de las mismas colisiones.
6. No reducir héroes ni ampliar el zoom global para ocultar una desproporción: el zoom cambia a todos por igual. Tampoco agrandar todo el mapa de forma automática, porque aumenta distancias, turnos y riesgo de romper alarmas.
7. Primero ajustar el volumen escénico; después revisar casillas y distancias de combate. Si un edificio necesita más huella, no añadir relleno jugable alrededor para conservar una cuadrícula cuadrada. Registrar cualquier conflicto de balance, no modificar reglas silenciosamente.
8. Registrar tamaño visible medido, huella en casillas, altura de contacto, ancla y capturas antes/después. Hasta esa prueba no fijar multiplicadores universales como «todos los props al doble» ni declarar defectuosos todos los packs.

Los tres campos nuevos concretan estas reglas por mapa. Si requieren más volumen que una cota tentativa antigua, ajustar esa cota con evidencia y anotarlo; nunca ignorar el volumen para conservar un `h1` ilustrativo.

## Recursos y reutilización

| Familia | Recursos que se revisan primero | Uso |
| --- | --- | --- |
| Bosque | `web/assets/tilesets/forest/` | Senderos, árboles, raíces, rocas y claros |
| Cueva | `web/assets/tilesets/cave/` | Galerías naturales, pilares, roca, restos |
| Dungeon | `web/assets/tilesets/dungeon/` | Muros, puertas, columnas, rejas y estancias |
| Mina | `web/assets/tilesets/mine/` | Suelo, soportes, carros, estructuras y elementos de forja |
| Ruinas | `web/assets/tilesets/ruins/` | Fachadas rotas, casas, torre y derrumbes |
| Pueblo | `web/assets/tilesets/village/` | Casas, mercado, pozo y objetos urbanos |
| Arquitectura | `web/assets/tilesets/architecture/` | Torres, portones, muros, bocas de cueva, esquinas, escaleras y otras estructuras |
| V4 | `web/assets/tilesets/building-kit-v4/` | Piezas del prototipo de edificio; no cambiar sus anclajes sin prueba |
| V7 aprobado | `web/dev/phandalin/` | Fuente exacta del escenario 11, reutilizable en 12 |
| V8 externo | `ds2_v8_urban` del paquete entregado | Variantes urbanas, ruinas y fortificación; todavía requieren integración |

El paquete externo está en `/home/max/ds2_50_mapas_v3/`. No modificar sus originales. Si no está disponible en otra máquina, solicitar su ubicación, no asumir que está importado.

**Advertencias de correspondencia:** los nombres de referencia no mandan sobre el guion. V8-13 puede aportar piezas para M16, no convertir M13 en Tresendar. V8-29 no reemplaza dependencias interiores por una plaza. V8-36 no reemplaza la casa de Reidoth por una plaza. M28 ocurre después de escoger el acceso al castillo.

**Reuso directo:** M11/M12 comparten el pueblo; M31/M32 comparten salón. **Reuso de familia:** no implica copiar geometría ni compartir estado de cofres, enemigos o interacciones. Compartir arte no autoriza compartir identificadores de progreso.

## Fichas — Capítulo 1

### M01 — Emboscada inicial
- **Silueta jugable:** conservar exactamente el contorno y las casillas actuales, aunque sean rectangulares. La nueva regla no modifica esta referencia protegida.
- **Volumen y altura ambiental:** conservar los existentes; no añadir azoteas, pendientes ni elevaciones por uniformidad con los demás mapas.
- **Escala frente a personajes:** observarla como referencia, no usar este trabajo para reescalar sus props o personajes. Cualquier hallazgo se comunica sin aplicarlo a M01.
- **Encuentro:** `c1-s1-ambush` · **Guion:** `c1.s1.step2`.
- **Estado:** protegido. Conservar `data/maps/c1/road-ambush.json`, despliegue y cofre; no reinterpretar sus alturas, obstáculos ni orientación.
- **Referencia:** sirve para evaluar legibilidad del camino y relación entre entorno y pelea, no para repetir su carreta en todas las emboscadas.
- **Comprobación:** comparar mapa, encuentro y composición del cofre con el baseline protegido, no solo con un HEAD que pudiera contener cambios. Hash observado del mapa: `436ab5102d4995eeb5c98a03230dc37fef6d7da36dbdaeb1b3135af22d5c3518`.

### M02 — Patrulla en el camino
- **Silueta jugable:** cinta horizontal curvada con un ensanchamiento y dos apartaderos; excluir las esquinas de bosque de la huella transitable, sin hacer una isla flotante.
- **Volumen y altura ambiental:** talud localizado sobre un lado, troncos y árboles de cuerpo completo; el margen elevado es parte de la ladera, no un marco continuo.
- **Escala frente a personajes:** árboles mayores que los personajes y rocas con tamaños diferenciados; comprobar paso de grupo y distancia entre troncos, no agrandar copas para simular un bosque sin corregir sus bases.
- **Encuentro:** `c1-s1-patrol` · **Guion:** `c1.s1.step3`.
- **Lectura:** otro tramo del camino tras la emboscada, no una repetición de M01. Orientación izquierda → derecha, aproximadamente horizontal.
- **Bordes y zonas:** A entra por la izquierda; B es una curva suave central; C es el tramo ocupado por la patrulla a la derecha; D continúa por ese borde. Árboles entran desde arriba y abajo, con copas retiradas del núcleo jugable.
- **Suelo y rutas:** camino principal de unas 3 casillas de ancho y pequeños apartaderos. Un margen permite rodear una roca; no abrir una segunda carretera paralela.
- **Altura:** camino h0; un pequeño margen h1 conectado donde tenga sentido. No elevar los cuatro bordes.
- **Despliegue:** grupo antes de la curva y patrulla después. No usar la misma fila de spawns de M01 ni cambiar el roster para llenar el mapa.
- **Arte/reuso:** bosque y camino existentes; evitar otra carreta como foco. Pendiente únicamente comprobar juntas de pendiente si se emplea h1.
- **Prueba específica:** se entiende por dónde sigue el camino y ninguna copa oculta a un combatiente o el paso corto lateral.
- **Estado T23:** implementado y verificado funcionalmente: 15×14, 38 casillas transitables, margen h1 de 4 casillas con el arquero original, rodeo corto de roca y cofre conservado en (4,5). Corrección acotada: patrulla desplazada una casilla hacia el interior; ambos enemigos quedan visibles sin intervención de cámara en el combate inicial de 1440×1000. Capturas reales de combate y vista general inspeccionadas; aprobación visual de M02 pendiente. La cámara existente recorta los extremos en 900×800, sin cambios globales. Evidencia y límites: [ficha M02](m02-patrol-road-visual.md).

### M03 — Refuerzos de Cragmaw
- **Estado:** implementado con dos bolsas conectadas por recodo en S, margen h1 ocupado por los refuerzos y rodeo corto de la roca. Cinco pruebas enfocadas y lectura visual de escritorio completadas; suites, compilación y revisión automática del navegador omitidas por S21. Aceptación visual del usuario pendiente.
- **Silueta jugable:** corredor vertical en S que une dos bolsas de suelo; los laterales restantes son roca/bosque, no un rectángulo completo caminable.
- **Volumen y altura ambiental:** sendero que asciende por la ladera hacia la bolsa superior, con pared de roca lateral suficientemente alta para explicar el giro.
- **Escala frente a personajes:** la pared debe parecer relieve de una ladera y no una fila de piedras a la rodilla; las bolsas se dimensionan con todos los sprites desplegados, manteniendo acotada la separación entre grupos.
- **Encuentro:** `c1-s1-reinforcements` · **Guion:** `c1.s1.step4`.
- **Lectura:** sendero más cerrado, avance abajo → arriba con giro. La montaña empieza a insinuarse, sin mostrar prematuramente la entrada de M07.
- **Bordes y zonas:** A abajo; B en el recodo central; C arriba, por donde llegan los refuerzos; bosque y roca cierran los laterales. D prolonga la senda en el borde superior.
- **Suelo y rutas:** dos ensanchamientos unidos por curva de 2–3 casillas. Una roca central desplaza el eje; un paso corto a su lado evita un tapón accidental.
- **Altura:** h0 en A y h1 hacia C mediante transición accesible. El desnivel acompaña el sendero, no forma una bandeja perimetral.
- **Despliegue:** grupo en el ensanchamiento inferior; enemigos en el superior. C debe permitir todo el despliegue actual sin poner unidades fuera del encuadre.
- **Arte/reuso:** familia de M02 con mayor presencia de roca. Sin boca de cueva, portón o nuevas oleadas por decoración.
- **Prueba específica:** el avance se lee vertical y todos los spawns conectan por el recodo sin exigir salto de altura.

### M04 — Centinelas de la curva
- **Estado T25:** implementado y observado en escritorio; aprobación del usuario pendiente. Tres casos enfocados pasaron y el restante pasó en reintento dirigido tras retirar una exigencia no solicitada de recorridos casi iguales: el margen corto funciona como atajo y la carretera exterior puede ser más larga. Evidencia en [la ficha M04](m04-trail-bend-visual.md).
- **Silueta jugable:** codo diagonal alrededor de un macizo con un pequeño apartadero, no cuadrado recortado simétricamente.
- **Volumen y altura ambiental:** repisa de vigilancia sobre el macizo, conectada por pendiente; ramas y árboles la enmarcan sin sustituir su suelo de apoyo.
- **Escala frente a personajes:** la repisa debe admitir al vigía y al menos movimiento real dentro de ella; no dibujar un personaje gigante encima de una roca menor que sus pies.
- **Encuentro:** `c1-s2-sentinels` · **Guion:** `c1.s2.step2`.
- **Lectura:** vigilancia de un sendero; diagonal abajo-izquierda → arriba-derecha.
- **Bordes y zonas:** A en esquina inferior izquierda; B rodea un afloramiento central; C es el puesto informal de vigilancia superior derecho. Ramas y bosque continúan fuera de los bordes opuestos.
- **Suelo y rutas:** recorrido principal por delante del afloramiento y corto margen exterior; el bloque de roca no divide el mapa en componentes aislados.
- **Altura:** base h0 y pequeña zona de vigilancia h1, con acceso por un lateral. Las ramas son marco visual, no plataformas.
- **Despliegue:** centinelas asociados al recodo y visibles entre vegetación; grupo antes de alcanzarlo. No inventar sigilo automático ni enemigos nuevos.
- **Arte/reuso:** bosque, rocas y raíces existentes; no necesita una torre construida.
- **Prueba específica:** capturar la diagonal completa, mover una unidad hasta la posición elevada y comprobar que no atraviesa roca sólida.

### M05 — Claro de raíces y lobos
- **Estado T26:** implementado y observado en escritorio; aprobación visual del usuario pendiente. Claro lobulado de 42 casillas transitables, banco lateral de cinco casillas h1 y dos pasos alrededor de madera enraizada. Roster original 4 contra 4 y ausencia de búsquedas conservados. Dos pruebas enfocadas pasaron inicialmente; la tercera detectó que los lobos ocupados cerraban el acceso al banco, corregido moviendo un tronco y comprobado solo ese caso. Evidencia y limitación gráfica previa de los lobos en [la ficha M05](m05-root-clearing-visual.md).
- **Silueta jugable:** claro lobulado, con entrantes de raíces y dos bocas de acceso desalineadas. Los espacios entre raíces deben formar recorridos, no pequeños huecos decorativos.
- **Volumen y altura ambiental:** raíces grandes unidas a troncos y un banco natural lateral; centro bajo y abierto, sin perímetro elevado uniforme.
- **Escala frente a personajes:** distinguir raíces que pueden ser detalle de suelo de raíces que obstruyen el paso; usar pies y cuerpo de lobos/personajes para comprobar huecos, no solo casillas abstractas.
- **Encuentro:** `c1-s2-wolves` · **Guion:** `c1.s2.step3`.
- **Lectura:** claro irregular donde salen al paso goblins y lobos; diagonal abajo-derecha → arriba-izquierda.
- **Bordes y zonas:** A abajo a la derecha; B centro abierto; C entre raíces superiores izquierdas. Troncos gruesos recortan los extremos, sin dibujar un muro vegetal rectangular.
- **Suelo y rutas:** dos grupos de raíces separan pasos que se reúnen en el claro. El centro admite rodear a los obstáculos; no construir un laberinto de pasillos de una casilla.
- **Altura:** centro h0; algún banco lateral h1 accesible. Raíces pequeñas pueden ser decoración sin crear escalones falsos.
- **Despliegue:** enemigos repartidos en el borde del claro según el roster existente; no todos apilados detrás de un árbol. A permite organizar el grupo.
- **Arte/reuso:** bosque; compartir materiales con M04, no su afloramiento ni el sentido de avance.
- **Prueba específica:** ambos pasos alcanzan B; revisar siluetas de lobos y pies de personajes entre las raíces.

### M06 — Camino ancho y patrulla con cuerno
- **Silueta jugable:** franja horizontal ensanchada en el control; extremo de llegada y salida de anchuras distintas, con bosque recortando los márgenes.
- **Volumen y altura ambiental:** camino relativamente llano y un borde de terreno localizado; obstáculos bajos de control no son una muralla ni una plataforma para tiradores.
- **Escala frente a personajes:** cajas/troncos deben tener tamaño creíble sin ocultar al portador del cuerno. Si se amplían huellas, conservar una aproximación compatible con el plazo de alarma, no alargar el tablero para compensar.
- **Encuentro:** `c1-s2-patrol` · **Guion:** `c1.s2.step5`.
- **Lectura:** punto de control en un ensanchamiento; derecha → izquierda.
- **Bordes y zonas:** A por el borde derecho; B ensanchamiento central; C patrulla a la izquierda; D continúa por el borde izquierdo. Bosque arriba y abajo, sin cerrar ambas salidas.
- **Suelo y rutas:** eje principal de varias casillas y obstáculos bajos que dejan un rodeo local. No levantar una fortaleza que el guion no describe.
- **Altura:** mayormente h0; zona lateral h1 opcional si no alarga artificialmente el encuentro con alarma.
- **Despliegue:** ubicar al portador del cuerno dentro del sector enemigo, visible y accesible. Conservar la alarma y su temporización existentes; el mapa no debe volverla imposible por distancia.
- **Arte/reuso:** camino, troncos y cajas disponibles. Una barricada es propuesta de composición, no un requisito narrativo confirmado.
- **Prueba específica:** además de conectividad, ejecutar la conducta de alarma existente y comparar su viabilidad; no cambiar turnos para compensar un mapa excesivo.
- **Estado T27:** implementado: contenedor 17×16, 44 casillas transitables y margen lateral h1 de seis casillas, con el arquero original. Tronco/caja bajos separan el paso directo del rodeo local; rutas probadas sin atravesar enemigos. Grupo en las mismas casillas; patrulla acercada al ancla (6,9), con el jefe visible y atacable por Negro antes de la alarma real de tres turnos individuales. Cuatro casos con evidencia de pase entre la ejecución focal y el recheck del único caso corregido; sin otra barrida. Combate inicial y Map de escritorio abiertos e inspeccionados; aprobación visual pendiente. Evidencia y límites: [ficha M06](m06-wide-patrol-visual.md).

### M07 — Guardias de la boca de Cragmaw
- **Silueta jugable aprobada:** contenedor de 14×17 con entrada prolongada tres filas, explanada y dos aproximaciones inferiores que conectan con una cornisa lateral. No recuperar el fondo montañoso sobrante.
- **Volumen y altura ambiental:** cresta compacta h3–h5 detrás de la boca, construida con terreno físico y módulos del mismo material. Conservar altura sin extender innecesariamente el fondo ni modificar el zoom global.
- **Escala frente a personajes:** el hueco de la cueva y la explanada deben admitir a los actores sin que sus cabezas atraviesen el arco. Ampliar o componer la pared con módulos antes de reducir personajes.
- **Encuentro:** `c1-s2-guards` · **Guion:** `c1.s2.step6`.
- **Lectura:** aproximación exterior diagonal ascendente hacia la derecha; debe reconocerse la cueva antes de leer su nombre. La entrada más larga sitúa al grupo más atrás que en el primer prototipo.
- **Bordes y zonas:** montaña ocupa el borde superior y conecta con roca lateral; C es la boca incrustada en esa masa. A abajo; B explanada frente al umbral; D es oscuridad interior más allá, no otro pasillo jugable obligatorio.
- **Suelo y rutas:** acceso central y rodeo lateral alrededor de la roca, ambos conectados a la subida de la cornisa. No abrir un túnel secreto nuevo ni colocar al arquero en un decorado inalcanzable.
- **Altura:** entrada h0, aproximación h1 y explanada h2; subida lateral h2→h3→h4→h5. El umbral y los pies de los actores deben coincidir con el terreno.
- **Despliegue aprobado:** grupo en (10,14), (10,13), (9,14), (11,14); guardia (7,6) h2; goblin (9,7) h1; arquero (3,5) h5. Misma composición y kits, sin añadir enemigos.
- **Arte/reuso:** lámina modular de cueva suministrada, normalizada a 128×64/32 de altura, sin tinte de piedra. Mantener el material de paredes, superficies y entrada coherente; originales y personajes protegidos.
- **Prueba específica:** movimiento real y ataque cuerpo a cuerpo al arquero desde la subida, conectividad de ambos recorridos inferiores, rechazo de la roca bloqueada y apoyo de los pies durante subida/retorno. La aprobación visual del usuario es explícita en S20 del registro de tareas.

### M08 — Galería y arroyo interior
- **Silueta jugable:** franja quebrada paralela al arroyo, con bolsa central y ramal corto; roca y cauce recortan una huella no rectangular.
- **Volumen y altura ambiental:** paredes cavernosas y banco natural sobre la orilla; distinguir la altura de la pared del pequeño desnivel del suelo.
- **Escala frente a personajes:** pilares y paredes deben parecer una galería excavada, no piedras de jardín. Verificar ancho útil entre roca y agua con los sprites y sus huellas reales.
- **Encuentro:** `c1-s3-interior-guards` · **Guion:** `c1.s3.step2`.
- **Lectura:** dentro de Cragmaw; diagonal abajo-izquierda → arriba-derecha, ya sin cielo ni árboles.
- **Bordes y zonas:** A túnel inferior izquierdo; B ensanchamiento junto al arroyo; C salida superior derecha. Paredes irregulares llenan los otros bordes; el agua continúa fuera del recorte.
- **Suelo y rutas:** orilla transitable principal y bifurcación corta alrededor de roca. No obligar a cruzar agua si no hay soporte de movimiento para ello.
- **Altura:** orilla h0 y banco rocoso h1 conectado; el lecho del agua puede ser no transitable. No simular un puente con suelo invisible.
- **Despliegue:** grupo en túnel ancho suficiente; goblins y lobos en B/C según datos existentes, sin modificar tipos ni cantidades.
- **Arte/reuso:** cueva y agua disponible; cualquier borde de agua nuevo debe justificarse por un hueco visible concreto.
- **Prueba específica:** distinguir agua y suelo a escala normal; todas las unidades llegan a B sin entrar en casillas visualmente sumergidas por error.

### M09 — Cámara de Sildar
- **Silueta jugable:** cámara irregular unida a un cuello lateral, aproximadamente una bolsa con entrada; no llenar alrededor del túnel con suelo extra.
- **Volumen y altura ambiental:** cámara de roca con foco del cautivo sobre el suelo o repisa coherente con la escena; su profundidad visual no exige un segundo piso.
- **Escala frente a personajes:** reservar espacio corporal visible para Sildar y guardias, y una boca de túnel que no parezca una puerta de muñecos. No corregir escala inventando una jaula mayor.
- **Encuentro:** `c1-s3-sildar-guards` · **Guion:** `c1.s3.step4`.
- **Lectura:** acceso lateral a una cámara con un cautivo; izquierda → derecha.
- **Bordes y zonas:** A túnel izquierdo; B cámara central; C posición de Sildar al fondo, dentro del encuadre. Roca delimita arriba/derecha/abajo; no agregar puerta o jaula sin respaldo narrativo.
- **Suelo y rutas:** espacio central para aproximación y negociación; obstáculos laterales sin separar al cautivo de la zona de encuentro.
- **Altura:** suelo principal h0; cualquier repisa de C, si se usa, debe ser h1 accesible y no cambiar el riesgo o resolución del evento.
- **Despliegue:** guardias entre A y C; no crear a Sildar como nuevo combatiente para representar su presencia. Respetar cómo lo presenta la escena actual.
- **Arte/reuso:** cueva, provisiones y restos. La identidad la aportan la cámara y el foco visible, no una prisión inventada.
- **Prueba específica:** revisar resolución negociada y combate sin cambio de efectos; ninguna decoración oculta a Sildar o la posición de la escena.

### M10 — Cámara de Klarg
- **Silueta jugable:** cámara alargada diagonal, más estrecha en el acceso y ancha delante de la plataforma del jefe; roca elimina las esquinas sobrantes.
- **Volumen y altura ambiental:** plataforma de roca de varias casillas, con frente visible y subida real; el jefe se sitúa sobre una zona transitable, no sobre un peñasco decorativo.
- **Escala frente a personajes:** dimensionar plataforma y techo visual con el mayor sprite del encuentro. Debe quedar margen alrededor del jefe para ver suelo y circular, sin exagerar la distancia desde A.
- **Encuentro:** `c1-s3-klarg` · **Guion:** `c1.s3.step5`.
- **Lectura:** cámara final más amplia; abajo-izquierda → arriba-derecha.
- **Bordes y zonas:** A entrada inferior izquierda; B suelo amplio de combate; C fondo rocoso superior derecho con plataforma. Pared posterior continua, no islote de suelo separado.
- **Suelo y rutas:** acceso frontal a C y circulación por B alrededor de provisiones laterales. Si hay dos accesos a la plataforma, ambos deben ser reales y visibles.
- **Altura:** B h0; C h2 como propuesta, unido mediante h1. Reducir altura antes que introducir saltos incompatibles.
- **Despliegue:** Klarg visible sobre C; acompañantes delante o al costado, conservando composición. Espacio de A suficiente para que el grupo no nazca en fila forzada.
- **Arte/reuso:** cueva, roca y objetos disponibles; sin trono construido salvo evidencia del guion.
- **Prueba específica:** recorrer ascenso y descenso; comprobar que el jefe sigue siendo alcanzable y que el borde de plataforma no corta sus pies.

> **Actualización de generación S22:** los pendientes M08–M50 ya tienen una versión local, y M02–M06 tienen corregido el bloqueo excesivo de suelo. Véase [el manifiesto de archivos y despliegues](story-map-rollout.md). No se ejecutaron tests, builds ni typechecks; las comprobaciones históricas de abajo no validan esta versión nueva. Aprobación visual pendiente. M01 y M07 se conservan.

## Fichas — Capítulo 2

### Ejecución sobre fondos pintados — M11/M12, M13 y M15

Esta revisión de campaña reemplaza las cotas propuestas más abajo para estas tres imágenes. No modifica la escena modular de referencia de Dev. Se conservan los WebP de `web/assets/image-maps/`, la escala de los personajes y las identidades de los cuatro encuentros. La altura corresponde al suelo de apoyo, no a la altura de los edificios.

| Fondo / encuentro | Recorrido y límites | Paneles transitables | Cotas |
| --- | --- | ---: | --- |
| `M11-village-street.webp` · `c2-s1-redbrands` / `c2-s1-street` | Entrada inferior izquierda o ramal derecho, cruce escalonado y terraza posterior. La escalera junto a la casa izquierda sube por x=12; el cruce da acceso al nivel superior sin atravesar la casa. | 95 | 0–4 |
| `M13-street-crossing.webp` · `c2-s2-entry` | Calzada diagonal hacia el comercio. Desde la entrada, el desvío de y=22 alcanza la escalera lateral de y=20 y el rellano detrás del edificio, no la cubierta con cajas. | 81 | 0–5 |
| `M15-captains-alley.webp` · `c2-s2-cells` | Acceso inferior, patio frente al portón y dos pasos laterales. El paso de y=8 lleva al bancal izquierdo y el de x=16 al derecho, junto al arquero. | 134 | 0–3 |

Comprobación: `tests/chapter2CityMaps.test.ts` recorre cada red ortogonal con paso máximo uno, contrasta las posiciones y cotas iniciales y comprueba los límites y la separación de los rombos. Vista de edición: `/dev/map-editor.html?world=c2.village-street&heights=1` (también `c2.street-crossing` y `c2.captains-alley`). La inspección del editor no equivale a aprobación visual ni a una medición de escala en combate.

### M11 — Phandalin, Sindicalistas
- **Silueta jugable:** preservar la red irregular de calles, plazas y accesos existente; no rellenar toda la cuadrícula 12×17 como suelo jugable ni confundir el lienzo con el pueblo transitable.
- **Volumen y altura ambiental:** casas, escaleras y terrazas conservan su volumen aprobado. Las elevaciones jugables son las superficies de la fuente, no nuevas colinas ni tejados inclinados habilitados.
- **Escala frente a personajes:** usarlo como comparación visual de personaje/puerta/fachada, pero medir en combate antes de declarar equivalencia con Dev. Si aparece un conflicto, documentarlo sin reescalar silenciosamente la escena aprobada.
- **Encuentro:** `c2-s1-redbrands` · **Guion:** `c2.s1.step3`.
- **Lectura:** conservar el pueblo aprobado, aproximándose desde su entrada baja hacia calles y terrazas. No reconstruirlo como tablero plano.
- **Bordes y zonas:** A entrada existente; B plaza/calle principal; C sector del bloqueo Redbrand seleccionado dentro de la escena; D continuidad urbana. Conservar los edificios y límites de la fuente.
- **Suelo y rutas:** usar las 126 casillas transitables y enlaces de la fuente aprobada; 478 colocaciones y 44 piezas describen el arte. Verificar compatibilidad de combate por separado, sin reducir caminos para copiar el mapa antiguo.
- **Altura:** preservar cotas transitables 0–6, escaleras y terrazas. Los tejados inclinados bloqueados no se habilitan.
- **Despliegue:** adaptar posiciones del encuentro a áreas libres visibles; no cambiar cuatro personajes aprobados, enemigos o kits. Elegir el encuadre para mostrar aproximación y oposición.
- **Arte/reuso:** `web/dev/phandalin/`, exacto. Importación aprobada visualmente; falta validar su uso en campaña, no volver a diseñar su arquitectura.
- **Prueba específica:** comparar escena sin actores con la fuente; probar todos los desniveles usados por el encuentro y cofre, además de una captura de combate real.

### M12 — Refuerzos en el mismo Phandalin
- **Silueta jugable:** exactamente la de M11; un despliegue transversal no transforma el pueblo en una franja rectangular ni obliga a girar sus edificios.
- **Volumen y altura ambiental:** mismas fachadas, terrazas, escaleras y cotas que M11. La nueva perspectiva del enfrentamiento debe aprovechar ese relieve construido.
- **Escala frente a personajes:** idéntica relación entre cuerpos, puertas y casas que M11; no usar un factor distinto por encuentro para hacer entrar al grupo. Resolver encuadre y spawns sobre la misma geometría.
- **Encuentro:** `c2-s1-street` · **Guion:** `c2.s1.step4`.
- **Lectura:** mismo pueblo que M11; enfrentamiento transversal, izquierda → derecha dentro de un cruce existente.
- **Bordes y zonas:** A y C cambian dentro de la geografía de M11. B es el cruce; no mover fachadas, pozo o escaleras para fabricar otra ciudad.
- **Suelo y rutas:** mismo grafo y mismas huellas que M11. Aprovechar una calle lateral para presentar otra dirección de oposición.
- **Altura:** idéntica a M11. No girar el atlas ni reflejar edificios para obtener otra orientación.
- **Despliegue:** elegir casillas que sostengan la continuidad narrativa y el nuevo grupo enemigo; un inicio distinto no autoriza teletransporte dentro de una cinemática.
- **Arte/reuso:** literal de M11; pueden variar encuadre y posiciones. Mantener separados los efectos de los encuentros aunque compartan mapa.
- **Prueba específica:** demostrar igualdad de geometría y arte M11/M12, diferencia de despliegue y ausencia de duplicación o reinicio involuntario de cofres.

### M13 — Intercepción en otra calle
- **Silueta jugable:** calle diagonal que desemboca en cruce asimétrico, con patio lateral y una huella de edificio sólido; no una plaza cuadrada cercada de fachadas.
- **Volumen y altura ambiental:** proponer un edificio bajo de cubierta plana accesible por escalera exterior desde el patio; su azotea constituye una superficie jugable real. Planta sólida sin interior simultáneo; el cruce sigue conectado a nivel de calle.
- **Escala frente a personajes:** vivienda de varias casillas, puerta proporcionada al cuerpo y azotea con espacio para moverse, no solo pararse. Medir fachada y altura del techo juntas; si la casa completa del atlas es pequeña, componerla con módulos.
- **Encuentro:** `c2-s2-entry` · **Guion:** `c2.s2.step2`.
- **Lectura:** calle de Phandalin, no entrada de Tresendar. Diagonal abajo-izquierda → arriba-derecha.
- **Bordes y zonas:** A calle inferior izquierda; B estrechamiento por un puesto o carro lateral; C cruce superior derecho ocupado. Fachadas arriba-izquierda y abajo-derecha, sin tapar el centro.
- **Suelo y rutas:** eje de 3–4 casillas y paso corto alrededor del obstáculo. El cruce ofrece espacio al despliegue, no una nueva salida narrativa.
- **Altura:** calzada h0; azotea plana a la cota que corresponda con su fachada y escalera exterior con pasos intermedios legales. No reducir una casa a h1 para evitar construir la subida; no usar el toldo como suelo.
- **Despliegue:** grupo antes del estrechamiento; Redbrands en el cruce, sin cambiar la composición del encuentro.
- **Arte/reuso:** piezas de pueblo/V8; otro sector de la misma localidad. V8-13, rotulado Tresendar, no se importa aquí por su número.
- **Prueba específica:** la captura se reconoce como calle urbana y las coordenadas actuales no conservan por accidente un salón interior incompatible.

### M14 — Patrulla de la calle estrecha
- **Silueta jugable:** corredor horizontal con dos retranqueos de puertas y ensanchamiento en un extremo; edificios ocupan las masas no transitables.
- **Volumen y altura ambiental:** fachadas altas y un acceso lateral escalonado hacia un pequeño rellano de servicio, no montículos de tierra urbana. El enfrentamiento principal permanece a nivel de calle.
- **Escala frente a personajes:** callejón estrecho pero no más angosto que la presencia física de sus unidades; fachadas mayores que ellas, huecos de puertas legibles. El ballestero sigue en una casilla accesible, no se compensa escala colocándolo en una ventana.
- **Encuentro:** `c2-s2-hall` · **Guion:** `c2.s2.step3`.
- **Lectura:** el ID histórico no manda: es calle con espadas y ballesta. Derecha → izquierda.
- **Bordes y zonas:** fachadas arriba y abajo; A boca derecha; B tramo estrecho; C ensanchamiento izquierdo. Puertas retranqueadas dan profundidad, no habitaciones nuevas.
- **Suelo y rutas:** corredor de unas 3 casillas con un apartadero. No agregar calle paralela que elimine la estrechez; tampoco un embudo de una casilla durante todo el recorrido.
- **Altura:** calzada h0 y rellano de servicio a una cota corta accesible; el volumen principal está en las fachadas. Umbrales meramente decorativos no cambian altura ni alteran el rol del ballestero.
- **Despliegue:** enemigos de cuerpo a cuerpo delante del tirador; tirador sobre suelo legal, no dentro de una ventana inaccesible.
- **Arte/reuso:** calle de Phandalin, con menos objetos que M13. No usar dungeon por el sufijo `hall`.
- **Prueba específica:** verificar trayectorias y accesibilidad del tirador con reglas existentes; ninguna fachada tapa a las unidades del borde cercano.

### M15 — Callejón del capitán
- **Silueta jugable:** cuello inferior que gira y se abre en patio terminal, semejante a una L ensanchada; tapias y traseras definen el recorte.
- **Volumen y altura ambiental:** patio con terraza de servicio adosada a un edificio y escalera visible; distinguir terraza plana accesible de tejado inclinado bloqueado. El capitán no necesita nacer sobre ella para justificarla.
- **Escala frente a personajes:** tapias con altura coherente frente al cuerpo y terraza capaz de albergar maniobra real. Los fondos de casas ocupan varias casillas, no una hilera de iconos de vivienda.
- **Encuentro:** `c2-s2-cells` · **Guion:** `c2.s2.step4`.
- **Lectura:** callejón cerca de las afueras, no celdas. Abajo → arriba.
- **Bordes y zonas:** A cuello inferior; B ensanchamiento; C reunión del capitán arriba. Tapias y traseras de casas a los lados; vegetación visible más allá del límite urbano.
- **Suelo y rutas:** acceso estrecho que desemboca en área amplia. Mantener circulación alrededor de un grupo de cajas, sin salida secreta por un jardín.
- **Altura:** patio h0 y terraza de servicio elevada con escalera; fijar cota según fachada y superficie útil, no por un h1 automático. La capa del capitán no depende de crear un sprite nuevo.
- **Despliegue:** capitán como foco de C, acompañantes alrededor; grupo en A sin ocupar obstáculos. Conservar sprites y datos aprobados.
- **Arte/reuso:** piezas de pueblo y tapias; menos comercio y más fondos de edificios que M13/M14.
- **Prueba específica:** distinguir callejón de prisión; comprobar que C admite el roster y que el capitán no queda tapado por una pared.

### M16 — Puerta oculta en la ladera
- **Silueta jugable:** sendero diagonal en codo que desemboca en explanada angosta contra la ladera; el espacio sobre la montaña no es suelo jugable de relleno.
- **Volumen y altura ambiental:** combinar muro de contención y puerta empotrada con pendiente natural; volumen de construcción parcialmente enterrada, no casita aislada sobre el terreno.
- **Escala frente a personajes:** puerta de piedra suficientemente alta y ancha para el grupo, integrada en una ladera claramente mayor. La ocultación proviene de vegetación y posición, no de reducir la puerta a miniatura.
- **Encuentro:** `c2-s2-passage` · **Guion:** `c2.s2.step6`.
- **Lectura:** llegada al acceso oculto de Tresendar; abajo-izquierda → arriba-derecha.
- **Bordes y zonas:** A sendero entre árboles; B pequeña explanada; C puerta de piedra en la masa de ladera del borde superior derecho. D interior oscuro más allá del umbral.
- **Suelo y rutas:** sendero principal y espacio lateral de aproximación dentro de la vegetación. No mostrar una plaza monumental o fachada completa que contradiga el acceso escondido.
- **Altura:** A h0, B/C h1 o h2 mediante tramos intermedios claros. Puerta asentada sobre suelo, integrada con roca y muro.
- **Despliegue:** guardias cerca de C; grupo antes de la explanada. Respetar las condiciones narrativas de la aproximación; no inventar una regla de sorpresa.
- **Arte/reuso:** bosque, dungeon y arquitectura; tomar piezas pertinentes de V8-13, no necesariamente su composición completa.
- **Prueba específica:** la puerta toca la ladera, se lee oculta y puede alcanzarse; ningún personaje camina por encima de la fachada.

### M17 — Pasillo del escondite
- **Silueta jugable:** corredor largo que termina en antesala más ancha, aproximadamente una T corta; una habitación construida puede conservar lados rectos sin rellenar el contenedor exterior.
- **Volumen y altura ambiental:** muros y puerta reforzada de altura arquitectónica; suelo continuo y plano. No hace falta una plataforma jugable donde la función del lugar no la justifica.
- **Escala frente a personajes:** vano y anchura útil medidos con grupo y guardias; grosor de muro creíble y cabeza libre bajo la puerta. No reducir paredes a pequeños bloques para ver mejor: resolver su colocación y encuadre.
- **Encuentro:** `c2-s3-upper` · **Guion:** `c2.s3.step2`.
- **Lectura:** interior construido después del acceso; abajo → arriba.
- **Bordes y zonas:** A umbral inferior; B corredor; C puerta reforzada en pared superior. Muros longitudinales continúan fuera del recorte.
- **Suelo y rutas:** corredor de 3–4 casillas y ensanchamiento ante C. Evitar bifurcaciones que prometan habitaciones inexistentes.
- **Altura:** h0 común; umbral alineado. No añadir escaleras solo para cumplir una cuota de elevación.
- **Despliegue:** grupo en A, guardias frente a C; separación suficiente para la composición actual, sin alterar alcance de habilidades.
- **Arte/reuso:** dungeon con puerta reforzada existente. La puerta puede seguir siendo escenografía.
- **Prueba específica:** comprobar lectura interior, colisión de ambos muros y visibilidad de la fila más cercana a cámara.

### M18 — Refuerzos en la habitación
- **Silueta jugable:** estancia rectangular con acceso lateral y nicho de almacenamiento; válida como habitación, pero la mesa y muebles recortan su suelo útil.
- **Volumen y altura ambiental:** paredes y armarios dan volumen mientras el suelo permanece plano; muebles no son mini edificios ni plataformas escalables.
- **Escala frente a personajes:** mesa a altura corporal coherente y pasos laterales suficientes para las figuras mayores del encuentro. Ampliar la habitación si hace falta, sin encoger bugbears o héroes para encajarlos.
- **Encuentro:** `c2-s3-nothic` · **Guion:** `c2.s3.step3`.
- **Lectura:** habitación ocupada por Redbrands y bugbears; el ID engañoso no convierte esta escena en la caverna del Nothic. Izquierda → derecha.
- **Bordes y zonas:** A puerta izquierda; B habitación central con mesa; C fondo derecho con pertrechos. Muros cierran arriba/abajo y fondo.
- **Suelo y rutas:** dos pasos alrededor de la mesa, conectados al fondo. Reservar espacio suficiente para las huellas reales de las unidades.
- **Altura:** h0; mesa bloquea por su huella, no es plataforma escalable. Nada de grietas ni agua.
- **Despliegue:** enemigos distribuidos entre B y C; grupo entrando por A. Conservar tipos y cantidades, sin añadir ocupantes decorativos que parezcan combatientes.
- **Arte/reuso:** dungeon, mobiliario y provisiones. No necesita recursos de cueva.
- **Prueba específica:** capturar ambos pasos y confirmar que el encuentro usa esta habitación aunque conserve `nothic` en su ID.

### M19 — Caverna de la grieta y el Nothic
- **Silueta jugable:** dos lóbulos de suelo separados por una fisura diagonal y conectados por el recorrido que permita el guion; no pintar un rectángulo de suelo debajo del vacío.
- **Volumen y altura ambiental:** paredes y bordes de roca forman el relieve; la grieta tiene profundidad visual pero no un piso inferior jugable. El rodeo debe ser roca transitable, no una escalera decorativa sobre vacío.
- **Escala frente a personajes:** abertura de fisura suficientemente visible al lado del cuerpo y orillas capaces de soportar maniobra. No confundir una grieta de textura fina con el accidente geográfico central de la escena.
- **Encuentro:** `c2-s3-cellar` · **Guion:** `c2.s3.step4`.
- **Lectura:** caverna bajo la mansión; abajo → arriba con grieta central diagonal. No es una bodega aunque el ID diga `cellar`.
- **Bordes y zonas:** A entrada inferior; B orilla próxima; C orilla opuesta visible con la criatura; roca limita los bordes y huesos acompañan la grieta.
- **Suelo y rutas:** grieta no transitable. Diseñar un rodeo por un extremo o paso de roca coherente que conecte zonas necesarias sin salto nuevo; comprobar antes si el guion limita esa conexión.
- **Altura:** orillas jugables a cotas compatibles h0/h1. El vacío se expresa como ausencia de suelo, no como casillas a gran profundidad transitables.
- **Despliegue:** grupo y criatura separados visualmente por la fisura, sin romper decisiones o resoluciones no violentas del evento.
- **Arte/reuso:** cueva y restos; cualquier borde de fisura nuevo se solicita solo tras probar los cortes existentes.
- **Prueba específica:** no caminar sobre el vacío; verificar acceso legal a los objetivos necesarios y conservar las opciones narrativas sin obligar combate.

### M20 — Pasillo de la prisión
- **Silueta jugable:** eje largo con retranqueos de puertas, forma de peine solo en las áreas que realmente sean transitables; las celdas cerradas no rellenan el suelo jugable.
- **Volumen y altura ambiental:** muros y barrotes de altura humana apropiada, nichos de celdas y puerta de guardia; no se necesita desnivel de suelo.
- **Escala frente a personajes:** barrotes y puertas deben parecer una prisión donde cabe una persona. Las celdas visibles ocupan profundidad de habitación, no el tamaño de un cofre; comprobar grosor/ocultación de rejas con sprites detrás.
- **Encuentro:** `c2-s3-guards` · **Guion:** `c2.s3.step5`.
- **Lectura:** corredor con puertas de hierro y celdas; izquierda → derecha.
- **Bordes y zonas:** A izquierda; B corredor central; C puesto de guardia a la derecha. Celdas empotradas en paredes superiores e inferiores, no jaulas sueltas en suelo abierto.
- **Suelo y rutas:** corredor suficientemente ancho; pequeños retranqueos ante puertas. Solo incluir interiores transitables si ya corresponden al alcance del encuentro.
- **Altura:** h0. Rejas, barrotes y puertas tienen huellas coherentes y no crean escalones.
- **Despliegue:** guardias en B/C; grupo desde A. Los prisioneros de narrativa no se añaden al roster por decoración.
- **Arte/reuso:** dungeon y prisión de arquitectura. No habilitar abrir celdas como mecánica nueva.
- **Prueba específica:** distinguir interior de celda y pasillo; no atravesar barrotes, ni quedar atrapado detrás de una puerta dibujada.

### M21 — Antesala del despacho
- **Silueta jugable:** corredor vertical que se abre ante la puerta, con hombros laterales desiguales; no una sala cuadrada genérica con puerta pegada encima.
- **Volumen y altura ambiental:** fachada interior del despacho, jambas y puerta destacada; suelo plano o umbral real corto, no tierra elevada dentro del edificio.
- **Escala frente a personajes:** la puerta debe leerse como acceso de personas y los muebles laterales como objetos menores. Dar dimensión al muro que contiene el vano, no agrandar solo la hoja de puerta.
- **Encuentro:** `c2-s4-clerk` · **Guion:** `c2.s4.step1`.
- **Lectura:** aproximación a una puerta de madera más cuidada; abajo → arriba.
- **Bordes y zonas:** A corredor inferior; B antesala; C puerta destacada en muro superior. Decoración lateral moderada para no competir con el umbral.
- **Suelo y rutas:** aproximación central amplia con espacio alrededor de los guardias, sin ruta por detrás de C.
- **Altura:** h0, o umbral h1 solo si se construye un acceso claro y necesario. No convertir la puerta en una plataforma del jefe.
- **Despliegue:** grupo A; oposición B antes de C. No poner enemigos dentro de una habitación oculta tras la puerta.
- **Arte/reuso:** base de pasillo M17 y otro acabado de puerta; misma familia, no necesariamente mismo mapa.
- **Prueba específica:** se reconoce como antesala, la puerta permanece visible y ninguna interacción nueva se activa por el dibujo.

### M22 — Últimos Redbrands y barricada
- **Silueta jugable:** franja horizontal quebrada, con dos bolsas de despliegue separadas por el estrechamiento de la barricada.
- **Volumen y altura ambiental:** túnel y cajas dan profundidad; barricada apoyada en suelo, sin convertirla en puente, azotea o plataforma elevada.
- **Escala frente a personajes:** cajas de distintos tamaños permiten ver qué bloquea y qué es detalle; el hueco transitable debe existir visualmente a escala corporal. No caminar por debajo de una imagen de caja sobredimensionada.
- **Encuentro:** `c2-s4-tunnel` · **Guion:** `c2.s4.step2`.
- **Lectura:** túnel estrecho con cajas; derecha → izquierda.
- **Bordes y zonas:** A derecha; B barricada central; C defensores a la izquierda; túnel continúa por ambos extremos. Muros limitan arriba y abajo.
- **Suelo y rutas:** el bloqueo deja un acceso legible o distribución compatible con el combate actual. No requerir destruir cajas si esa mecánica no existe.
- **Altura:** suelo h0; cajas son obstáculos, no una escalera implícita. No crear un túnel superior para esquivarlo todo.
- **Despliegue:** grupo antes de B, enemigos detrás; suficiente suelo en cada lado para desplegar sin solapamientos.
- **Arte/reuso:** dungeon, roca y cajas. No reclamar un tile de barricada nuevo si las piezas actuales componen bien.
- **Prueba específica:** movimiento y ataques siguen siendo posibles bajo reglas actuales; ninguna unidad queda encerrada por props.

### M23 — Galería de Glasstaff
- **Silueta jugable:** galería diagonal alargada con ensanchamiento final y entrantes de columnas/mobiliario, no cuadrado de columnas equidistantes.
- **Volumen y altura ambiental:** columnas altas, estanterías y sector de trabajo de fondo; si hay tarima, debe parecer construcción con frente y acceso, no una lomada de piedra bajo el mago.
- **Escala frente a personajes:** columnas de edificio y estanterías de tamaño corporal, con holgura para circular. No escalar el conjunto a miniatura para que entre todo en una captura; ajustar cámara sin cambiar proporciones relativas.
- **Encuentro:** `c2-s4-glasstaff` · **Guion:** `c2.s4.step4`.
- **Lectura:** galería subterránea con columnas y mobiliario; abajo-derecha → arriba-izquierda.
- **Bordes y zonas:** A acceso inferior derecho; B eje diagonal entre columnas; C zona de Glasstaff al fondo izquierdo. Estanterías contra paredes, no cruzadas sobre todo el camino.
- **Suelo y rutas:** paso central y rodeos laterales conectados alrededor de dos grupos de muebles. No añadir otra salida para cambiar una huida del guion.
- **Altura:** principal h0; fondo h1 opcional con acceso amplio, no requisito de jefe. Columnas son volúmenes bloqueantes definidos, no árboles recoloreados.
- **Despliegue:** mago visible en C; grupo A y resto de enemigos según datos. Mantener distancia jugable, sin ampliar el mapa solo para alargar el combate.
- **Arte/reuso:** dungeon, columnas, estanterías y muebles existentes. No convertirlo en templo o sala de trono.
- **Prueba específica:** capturar al mago sin ocultación por columnas y recorrer ambos rodeos; conservar el desenlace narrativo.

## Fichas — Capítulo 3

### M24 — Camino norte y carreta saqueada
- **Silueta jugable:** cinta de camino con bolsa lateral ocupada parcialmente por la carreta; terreno inaccesible recorta los lados, no los cuatro bordes por igual.
- **Volumen y altura ambiental:** talud de un lado y volumen de carga/ruedas del otro; no un borde elevado continuo ni otra ciudad en miniatura.
- **Escala frente a personajes:** la carreta debe poder transportar carga reconocible respecto del cuerpo. Medir ruedas, caja y paso restante; si se amplía, actualizar su huella sin duplicar el tamaño de todo el camino.
- **Encuentro:** `c3-s1-road` · **Guion:** `c3.s1.step2`.
- **Lectura:** viaje por otro camino, izquierda → derecha. La carreta cuenta un saqueo, no repite la puesta en escena de M01.
- **Bordes y zonas:** A izquierda; B restos de carreta arrimados al margen inferior; C camino que se abre a la derecha; bosque y talud en el margen superior.
- **Suelo y rutas:** dejar libre el eje del camino y un paso alrededor de los cajones. La carreta no debe bloquear toda la anchura salvo que exista una ruta visible equivalente.
- **Altura:** camino h0; talud lateral h1 accesible si se usa para despliegue. No agregar arqueros al roster para justificar el talud.
- **Despliegue:** grupo antes de B, enemigos alrededor y después de los restos. No colocar unidades sobre la carga por una mera coincidencia visual.
- **Arte/reuso:** bosque, camino, cajas y carreta. Reutilizar objetos del capítulo 1 sin copiar su geometría.
- **Prueba específica:** reconocer camino y saqueo en una captura; comparar M01 para demostrar que no se modificó ni se duplicó su distribución.

### M25 — Campamento junto al arroyo
- **Silueta jugable:** claro en media luna junto al cauce, con entrantes ocupados por tiendas y acceso seco diagonal; el agua recorta un lado real.
- **Volumen y altura ambiental:** banco de ribera natural y tiendas con volumen de alojamiento; plataformas de tierra solo donde las explica la orilla.
- **Escala frente a personajes:** tiendas de tamaño habitable, no pañuelos menores que un torso; fogata baja y cajones claramente menores. Asegurar espacio de paso entre lonas y cauce después de dimensionarlas.
- **Encuentro:** `c3-s1-camp` · **Guion:** `c3.s1.step4`.
- **Lectura:** campamento de cazadores; abajo-derecha → arriba-izquierda.
- **Bordes y zonas:** A acceso seco inferior derecho; B claro central con fogata; C tiendas arriba a la izquierda. Arroyo bordeando un lateral y continuando fuera del mapa, no atravesando obligatoriamente A.
- **Suelo y rutas:** camino central y circulación entre tiendas. Retiros laterales permiten rodear la fogata sin entrar en agua ni pisar lonas.
- **Altura:** claro h0; banco seco de tiendas h1 opcional conectado. No colocar spawns en un cauce decorado como suelo.
- **Despliegue:** grupo en A; enemigos entre B y C conservando negociación/eventos actuales. Tiendas no equivalen a nuevos puntos de aparición.
- **Arte/reuso:** bosque, campamento y agua; combinar el arroyo con márgenes existentes antes de solicitar transiciones.
- **Prueba específica:** todas las posiciones se alcanzan por suelo firme y la escena sigue siendo coherente en resoluciones no violentas.

### M26 — Puente de piedra
- **Silueta jugable:** dos cabeceras anchas unidas por cinta estrecha, forma de reloj de arena alargado; fuera del tablero hay vacío, no suelo invisible.
- **Volumen y altura ambiental:** puente construido con tablero, bordes y apoyos visibles según encuadre. Es la estructura la que da elevación, no un camino sobre tierra pintada como barranco.
- **Escala frente a personajes:** anchura visible del puente coincide con sus casillas; pretiles no parecen cordones de vereda ni tapan cuerpos completos. Cabeceras se dimensionan para desplegar, sin extender la longitud y alterar innecesariamente la pelea.
- **Encuentro:** `c3-s1-negotiated` · **Guion:** `c3.s1.step5`.
- **Lectura:** cruce sobre barranco, abajo → arriba. La estrechez forma parte de la identidad del escenario.
- **Bordes y zonas:** A cabecera inferior amplia; B tablero del puente; C cabecera superior con barricada; vacío a izquierda y derecha. El camino continúa por los bordes inferior/superior.
- **Suelo y rutas:** un cruce principal, con anchura que permita el combate existente; no agregar un rodeo por el fondo del barranco. Ensanchar cabeceras antes que llenar el puente de spawns.
- **Altura:** tablero continuo; diferencia moderada en cabeceras solo con acceso compatible. Sin superficie simultánea debajo del puente.
- **Despliegue:** grupo A, defensores C; nadie nace en vacío o en un pretil. Preservar la condición del encuentro aunque el ID sugiera negociación.
- **Arte/reuso:** verificar primero piezas de puente/arquitectura. Un puente de madera de mina no se acepta automáticamente como puente de piedra: ajustar material o crear una variante solo si el encastre real lo requiere.
- **Prueba específica:** el vacío es infranqueable, el tablero conecta ambas cabeceras y el arte de piedra coincide con la escena narrada.

### M27 — Vigilancia en la colina
- **Silueta jugable:** zigzag de ascenso que termina en plataforma asimétrica de vigilancia; el resto es ladera, no cuadrado caminable.
- **Volumen y altura ambiental:** combinar relieve natural con explanada contenida por empalizada o murete de puesto. El tramo superior debe parecer un lugar construido para vigilar, no tres casillas levantadas al azar.
- **Escala frente a personajes:** empalizada con postes y puerta de tamaño coherente, plataforma con espacio real para vigías. Mantener la longitud de aproximación compatible con la alarma al ajustar volúmenes.
- **Encuentro:** `c3-s1-alert` · **Guion:** `c3.s1.step7`.
- **Lectura:** ascenso en zigzag abajo-izquierda → arriba-derecha hacia un puesto de vigilancia.
- **Bordes y zonas:** A pie de colina; B descanso intermedio; C puesto alto con empalizada parcial. La colina continúa fuera del borde superior, no es una pirámide aislada.
- **Suelo y rutas:** sendero que dobla y llega a C; margen de maniobra en B. No rodear toda la colina con un atajo que anule el control del puesto.
- **Altura:** propuesta h0 → h1 → h2; cada tramo usa pasos legales. Reducir recorrido antes que modificar el plazo de alarma.
- **Despliegue:** grupo A; vigías C y posiciones válidas existentes. Mantener identificadores y temporización de la alarma.
- **Arte/reuso:** bosque, roca y fortificación. El cuerno no exige construir una torre nueva.
- **Prueba específica:** caminar hasta C y verificar la viabilidad del evento de alarma; no declarar correcto solo por conectividad geométrica.

### M28 — Primer sector interior de Cragmaw
- **Silueta jugable:** umbral que desemboca en recinto en L, recortado por muralla y dependencias; la elección de acceso puede cambiar A sin convertir el lugar en otra fortaleza.
- **Volumen y altura ambiental:** muralla gruesa, puerta y tramo de plataforma interior elevado con escalera visible. Si se usa como paso de ronda, su planta inferior es volumen sólido, no corredor simultáneo por debajo.
- **Escala frente a personajes:** puerta de castillo, muros y torre deben superar claramente la escala doméstica del personaje. Componer tramos largos antes de estirar un icono de castillo; reservar huella real de la escalera y plataforma.
- **Encuentro:** `c3-s2-gate` · **Guion:** `c3.s2.step2`.
- **Lectura:** ya se eligió cómo entrar al castillo. Propuesta abajo → arriba dentro del recinto, no otra batalla exterior ante un castillo distante.
- **Bordes y zonas:** A umbral detrás del grupo, cerca del borde inferior; B espacio interior inmediato; C conexión a dependencias del castillo arriba. Muralla continúa por laterales y detrás del umbral.
- **Suelo y rutas:** zona interior con ruina parcial y paso claro hacia C. Ajustar A a la entrada elegida si el estado narrativo lo representa; no forzar a todas las variantes a cruzar un portón principal inexistente.
- **Altura:** suelo interior h0 y plataforma adosada al muro a cota coherente con su construcción, unida por escalera de pasos legales. No subir a otras almenas decorativas ni habilitar un paso simultáneo por debajo.
- **Despliegue:** grupo dentro de A y enemigos en B/C. Mantener los efectos de la elección previa; ningún spawn dentro de la muralla.
- **Arte/reuso:** castillo y V8-28 como piezas/referencia, no importación ciega de su enfoque exterior.
- **Prueba específica:** leer y probar las variantes de acceso antes de fijar coordenadas; la captura debe ubicar al grupo dentro, no antes de entrar.

### M29 — Corredor y dependencias de servicio
- **Silueta jugable:** corredor ramificado en T/peine con bolsas de habitación a los lados, no patio rectangular abierto con muebles dispersos.
- **Volumen y altura ambiental:** paredes gruesas y dinteles delimitan comedor, perrera y guardia. El suelo puede permanecer al mismo nivel: la arquitectura da volumen sin fabricar escalones.
- **Escala frente a personajes:** cada dependencia debe parecer una estancia donde caben sus ocupantes; puertas, mesas y jaulas no pueden tener la misma escala de prop pequeño. Ajustar recortes de pared para leer actores sin miniaturizar habitaciones.
- **Encuentro:** `c3-s2-patrol` · **Guion:** `c3.s2.step3`.
- **Lectura:** interior conectado con comedor, perrera y guardia; abajo → arriba con puertas laterales.
- **Bordes y zonas:** A corredor inferior; B distribuidor central; C tramo superior. Comedor a un lado y perrera/cuarto de guardia al otro, con recortes visibles suficientes para reconocer su función.
- **Suelo y rutas:** eje principal más pequeñas estancias conectadas cuando pertenecen al área jugable. Las habitaciones no necesitan profundidad completa fuera de la escena.
- **Altura:** suelo h0; umbrales alineados. Diferenciar salas con mobiliario, no desniveles arbitrarios.
- **Despliegue:** patrulla en B/C y espacios pertinentes al roster. No sumar lobos vivos a la perrera como enemigos nuevos solo por su nombre.
- **Arte/reuso:** muros, puertas y muebles de dungeon/castillo. No sustituir el corredor por el patio abierto de la referencia V8-29.
- **Prueba específica:** reconocer al menos las entradas y usos de las dependencias; comprobar que ninguna pared separa un spawn de la zona de combate sin puerta real.

### M30 — Ala norte
- **Silueta jugable:** corredor horizontal con pequeño codo o antesala ante la puerta reforzada; líneas rectas justificadas por construcción, sin suelo extra detrás de los muros.
- **Volumen y altura ambiental:** muro de carga, puerta y retranqueos, no terreno ondulado. Un umbral corto no equivale a dar altura útil a toda la sala.
- **Escala frente a personajes:** puerta y corredor dimensionados para personas y guardias reales; espesor de los muros coherente con el resto del castillo. No rebajar toda la arquitectura a la cintura de los héroes.
- **Encuentro:** `c3-s2-hall` · **Guion:** `c3.s2.step4`.
- **Lectura:** corredor más limpio y controlado, izquierda → derecha.
- **Bordes y zonas:** A izquierda; B pasillo con pequeños retranqueos; C puerta reforzada en la pared derecha. Muros largos arriba y abajo; mobiliario escaso.
- **Suelo y rutas:** eje de 3–4 casillas y espacio ante C. No copiar las tres dependencias de M29; aquí debe sentirse avance hacia una zona restringida.
- **Altura:** h0; posible umbral corto, sin estrado que sugiera un salón del jefe.
- **Despliegue:** grupo A, defensores antes de C. Mantener todas las figuras visibles aunque el muro cercano se recorte visualmente.
- **Arte/reuso:** mismas piezas y acabado que M29, distribución nueva. La continuidad del castillo importa más que un pack distinto por pelea.
- **Prueba específica:** C se lee como puerta del fondo, no portón exterior; no hay solapamiento de actores con paredes o mobiliario.

### M31 — Sala de Grol
- **Silueta jugable:** salón amplio con acceso saliente y nichos laterales; puede ser rectangular como edificio, pero muebles y foco narrativo ordenan el espacio.
- **Volumen y altura ambiental:** salón de muros altos y posible tarima construida al fondo, no islote de roca. La tarima solo se adopta si no contradice el guion y debe tener acceso real.
- **Escala frente a personajes:** sala y muebles dimensionados para Grol y el grupo, sin convertir el trono/asiento en taburete ni reducir al jefe. Registrar medidas base porque M32 debe usar exactamente las mismas.
- **Encuentro:** `c3-s2-grol` · **Guion:** `c3.s2.step5`.
- **Lectura:** salón amplio y desordenado; abajo → arriba. Grol y Gundren son los focos narrativos.
- **Bordes y zonas:** A acceso inferior; B centro despejado entre muebles; C zona de Grol al fondo. Ubicación visible del prisionero al costado de C conforme al guion, no escondido detrás de un trono.
- **Suelo y rutas:** pasos por ambos lados de los objetos centrales; ningún mueble cierra el acceso al sector del cautivo.
- **Altura:** salón h0; tarima h1 solo como propuesta compatible con el guion y con acceso. No hacer del estrado una fortaleza separada.
- **Despliegue:** grupo A y enemigos B/C según composición; Gundren conserva su papel narrativo, sin convertirlo en otra unidad del roster.
- **Arte/reuso:** castillo, pieles, trofeos y muebles. La geometría resultante será la base literal de M32.
- **Prueba específica:** captura que muestre ambos focos; comprobar desenlaces existentes y registrar geometría para reutilización exacta.

### M32 — El rey y el prisionero
- **Silueta jugable:** igual a M31, incluidos acceso, nichos y huellas de mobiliario; un cambio narrativo no cambia la forma del salón.
- **Volumen y altura ambiental:** mismos muros y tarima, si esta se validó. No aparece una jaula elevada ni un nuevo piso para distinguir la continuación.
- **Escala frente a personajes:** reutilizar escala y medidas de M31 sin ajustes por encuentro. Comprobar que la nueva disposición deja visible al cautivo; no agrandarlo o encoger muebles para destacarlo.
- **Encuentro:** `c3-s2-gundren` · **Guion:** `c3.s2.step6`.
- **Lectura:** continuación en la misma sala de Grol, no un nuevo calabozo. Misma orientación que M31.
- **Bordes y zonas:** conservar A/B/C, muros, accesos, alturas y muebles del mapa anterior. El cambio de foco hacia el cautivo no mueve las paredes.
- **Suelo y rutas:** idénticos a M31. No añadir salida, puerta o jaula para justificar un nuevo encuentro numerado.
- **Altura:** idéntica a M31; ningún cambio de suelo entre escenas salvo un hecho narrativo explícito y autorizado.
- **Despliegue:** derivar de la situación del guion y los datos existentes; no exigir enemigos muertos ni duplicar personajes por reutilizar el mapa.
- **Arte/reuso:** literal de M31; cambios de estado no equivalen a cambios de arquitectura. Revisar separadamente cualquier estado compartido de búsqueda/cofre.
- **Prueba específica:** comparación de geometría y decoración M31/M32; verificar continuidad de personajes, recompensas y decisiones.

### M33 — Retirada del castillo
- **Silueta jugable:** reutilizar el recorte del sector de salida correspondiente a M28, recorrido en sentido inverso; no rotar o reflejar la huella por cambiar el avance.
- **Volumen y altura ambiental:** muralla, plataforma interior y escalera conservan su continuidad si se comparte el sector. Una ruta alternativa usa arquitectura compatible, no un terreno plano ajeno al castillo.
- **Escala frente a personajes:** mismo estándar de puerta, muro y personajes que al entrar. La salida no reduce la fortaleza a un portón decorativo pequeño para dejar más suelo libre.
- **Encuentro:** `c3-s2-no-alarm` · **Guion:** `c3.s2.step7`.
- **Lectura:** salida, arriba → abajo; el edificio queda detrás del grupo.
- **Bordes y zonas:** A conexión interior superior; B tramo de recinto o paso de salida; C umbral inferior hacia el exterior. Muros reconocibles enlazan con el sector de acceso usado.
- **Suelo y rutas:** recorrido inverso del acceso cuando corresponda a la ruta narrativa. No inventar establos o patio nuevo como obligación si el guion no los respalda.
- **Altura:** reutilizar las cotas del sector compartido; invertir el avance no invierte las alturas ni refleja el mapa.
- **Despliegue:** respetar condición de alarma y roster del encuentro, aunque el ID sugiera lo contrario. Grupo llega desde dentro; guardias ocupan el sector de salida indicado.
- **Arte/reuso:** preferir geometría pertinente de M28; si no corresponde al acceso narrativo, reutilizar familia de piezas y documentar la diferencia.
- **Prueba específica:** orientación de retirada evidente, condiciones de aparición intactas y salida no bloqueada por reutilizar spawns de entrada.

### M34 — Periferia de Thundertree
- **Silueta jugable:** calle quebrada con entrantes de cimientos, jardines invadidos y ruinas; no llenar todos los huecos entre casas con una plaza cuadrada.
- **Volumen y altura ambiental:** fachadas parciales de casas de tamaño completo, cimientos y plataformas de suelo derrumbado accesibles por pasos claros. Tejados caídos no son automáticamente caminos elevados.
- **Escala frente a personajes:** las ruinas deben parecer restos de edificios habitables, no montones de piedras al tobillo. Ajustar ancho de puerta y altura de fachada conservada antes de decidir la huella de cada casa.
- **Encuentro:** `c3-s3a-village` · **Guion:** `c3.s3a.step1`.
- **Lectura:** llegada a pueblo abandonado, abajo → arriba. Es rama alternativa a Wyvern Tor.
- **Bordes y zonas:** A calle de acceso inferior; B primeras casas destruidas; C calle interior superior. Ruinas incompletas y vegetación entran desde los laterales.
- **Suelo y rutas:** calle principal erosionada y pasos junto a fachadas derruidas. No permitir atravesar el centro de una casa cerrada porque falten sus colisiones.
- **Altura:** calle h0; cimientos h1 accesibles por derrumbe transitable cuando se usen. Los tejados caídos grandes siguen siendo obstáculos.
- **Despliegue:** grupo A; enemigos entre B/C, visibles contra muros rotos. Evitar ocultación por arbustos altos.
- **Arte/reuso:** ruinas, vegetación y V8 deteriorado. Conservar identidad de calle de pueblo, no bosque con escombros dispersos.
- **Prueba específica:** leer acceso y continuidad; caminar por los pasos autorizados y comprobar que las ruinas delimitan espacios reconocibles.

### M35 — Centro derrumbado de Thundertree
- **Silueta jugable:** cruce asimétrico con dos ramas entre huellas de edificios, una de ellas atravesando un cimiento abierto; suelo recortado por muros y escombros.
- **Volumen y altura ambiental:** una plataforma de antigua estancia sobre cimientos, con frente construido y acceso por escalinata o derrumbe transitable; aporta recorrido elevado sin inventar un piso superpuesto.
- **Escala frente a personajes:** el cimiento debe soportar varios pasos y leerse como habitación, no pedestal de una unidad. Muros rotos conservan espesor de edificio; revisar la escala del escombro respecto de pies y cuerpos.
- **Encuentro:** `c3-s3a-ruins` · **Guion:** `c3.s3a.step2`.
- **Lectura:** cruce interior entre ruinas, abajo-izquierda → arriba-derecha.
- **Bordes y zonas:** A calle lateral; B cruce con dos grupos de muros incompletos; C calle superior derecha. Ceniza y vegetación diferencian el centro de la periferia.
- **Suelo y rutas:** dos recorridos cortos entre muros que convergen en C. Ninguno termina en un falso hueco visual que no pueda atravesarse.
- **Altura:** h0 en calles y cimiento elevado de una estancia con frente construido y entrada accesible. La cota depende del volumen que conserve la ruina; no convertir toda casa en azotea escalable.
- **Despliegue:** enemigos repartidos entre sectores de B/C; no alinearlos frente a A. Mantener todos los grupos alcanzables.
- **Arte/reuso:** familia de M34, distinta manzana. Es válido compartir fachadas, no copiar todas sus coordenadas.
- **Prueba específica:** distinguir ambos recorridos y sus conexiones; capturar las unidades detrás de muros bajos sin que desaparezcan.

### M36 — Casa de Reidoth
- **Silueta jugable:** sendero unido a patio irregular delantero/lateral; la casa ocupa una huella sólida contra el borde superior, no una casilla con icono.
- **Volumen y altura ambiental:** vivienda habitable con tejado completo y acceso por escalones a porche o rellano. El porche puede ser transitable; el tejado permanece bloqueado y no se añade interior simultáneo.
- **Escala frente a personajes:** puerta, alero y profundidad de vivienda proporcionados al cuerpo; plantas menores que la casa y humo sin tapar actores. Si la casa actual parece miniatura, componer o ampliar coherentemente todo el volumen y su huella.
- **Encuentro:** `c3-s3a-cultists` · **Guion:** `c3.s3a.step3`.
- **Lectura:** vivienda habitada en un pueblo abandonado, abajo → arriba. Techo conservado, plantas y señales de ocupación son claves.
- **Bordes y zonas:** A sendero inferior; B espacio exterior de la casa; C fachada con puerta contra el borde superior. Vegetación y ruinas vecinas en los márgenes, sin convertir B en plaza monumental.
- **Suelo y rutas:** aproximación y circulación ante la vivienda; puerta señala interior, pero no autoriza añadir una habitación transitable nueva.
- **Altura:** patio h0 y umbral h1 solo si existe escalón legal. Techo no transitable; humo es detalle visual si puede representarse con recursos existentes.
- **Despliegue:** preservar el lugar exacto del enfrentamiento y papel de Reidoth que establezca el guion; no convertir al anfitrión en enemigo o aliado controlable por decorar la escena.
- **Arte/reuso:** vivienda urbana existente, vegetación y ruinas alrededor. V8-36 aporta piezas, no obliga a mantener su plaza.
- **Prueba específica:** la casa se reconoce como ocupada, no destruida; todos los participantes necesarios se ven sin atravesar la fachada.

### M37 — Torre de Venomfang
- **Silueta jugable:** explanada irregular alrededor de una base de torre recortada por el borde, con acceso diagonal; no una torre pequeña en el centro de un cuadrado vacío.
- **Volumen y altura ambiental:** base maciza, muro curvo o poligonal y acceso elevado a cimiento; la altura visual de torre continúa fuera del encuadre sin inventar pisos jugables.
- **Escala frente a personajes:** validar contra el dragón además de los héroes: torre y zona de encuentro no pueden parecer una caseta junto al jefe. Si el asset completo no alcanza, usar su base/piezas y documentar la necesidad de módulos mayores.
- **Encuentro:** `c3-s3a-venomfang` · **Guion:** `c3.s3a.step4`.
- **Lectura:** base de torre arruinada y acceso al encuentro del dragón; abajo-derecha → arriba-izquierda.
- **Bordes y zonas:** A aproximación entre escombros; B espacio de encuentro amplio; C torre incrustada en el borde superior izquierdo, con volumen que continúa fuera de cuadro.
- **Suelo y rutas:** escombros limitan laterales sin llenar B. El acceso visible conduce a la zona que realmente ocupa el jefe; no dibujar un combate interior como si ocurriera detrás de una pared opaca.
- **Altura:** base h0 y cimiento h1 conectado si se usa. Torre alta visual no equivale a múltiples pisos jugables.
- **Despliegue:** reservar espacio según la huella y el sprite existentes de Venomfang; no reducir su escala ni inventar arte para que entre en una zona insuficiente.
- **Arte/reuso:** torre existente de ruinas/arquitectura, rocas y escombros. Comprobar perspectiva y unión antes de crear remate o muro curvo nuevo.
- **Prueba específica:** silueta del jefe completa, torre reconocible y rutas legales; sin obligación nueva de subir por pisos o combatir en un tejado.

### M38 — Camino a Wyvern Tor
- **Silueta jugable:** franja sinuosa entre laderas, con una bolsa de restos de carretas; los taludes recortan la huella lateralmente.
- **Volumen y altura ambiental:** paredes rocosas y banco del camino dan relieve natural; no repetir la empalizada del puesto ni construir casas en un paso de colinas.
- **Escala frente a personajes:** distinguir peñascos mayores que un cuerpo de piedras pequeñas; las carretas mantienen escala de transporte. Al ampliar roca, no ocultar la entrada del recodo ni desplazar todos los spawns a una línea.
- **Encuentro:** `c3-s3b-raiders` · **Guion:** `c3.s3b.step1`.
- **Lectura:** camino pedregoso entre colinas, derecha → izquierda. Rama alternativa; no diseñarlo como continuación obligatoria de M37.
- **Bordes y zonas:** A borde derecho; B recodo con restos de carretas y pertenencias; C camino izquierdo. Taludes y roca en el borde superior; vegetación más escasa que en capítulo 1.
- **Suelo y rutas:** vía principal y margen corto junto a los restos. El camino sigue reconocible y no se convierte en una explanada sin dirección.
- **Altura:** h0 en vía; h1 en margen conectado si es útil. Los taludes altos no reciben spawns sin acceso.
- **Despliegue:** grupo A; enemigos alrededor del recodo según datos. No duplicar la emboscada M01 con la misma carreta y posiciones.
- **Arte/reuso:** bosque, roca, camino y objetos existentes; composición de colinas, no de pueblo.
- **Prueba específica:** continuidad de la rama correcta y claridad del recorrido lateral; todos los spawns sobre suelo visible.

### M39 — Paso rocoso y campamento oculto
- **Silueta jugable:** cuello estrecho que desemboca en bolsa ancha irregular; tiendas recortan los lados de la bolsa en vez de formar cuatro esquinas simétricas.
- **Volumen y altura ambiental:** dos masas rocosas altas y explanada natural, con tiendas apoyadas en suelo. La protección viene de la geografía, no de aumentar h en todo el perímetro.
- **Escala frente a personajes:** formaciones realmente mayores que las figuras y tiendas habitables. Debe verse espacio entre campamento y roca para moverse, sin inflar imágenes sobre colisiones pequeñas.
- **Encuentro:** `c3-s3b-camp` · **Guion:** `c3.s3b.step2`.
- **Lectura:** paso entre dos formaciones de roca, abajo → arriba, abriéndose a un campamento.
- **Bordes y zonas:** A paso inferior; B ensanchamiento protegido; C campamento superior. Paredes rocosas conectadas a ambos bordes, no dos piedras pequeñas aisladas.
- **Suelo y rutas:** cuello de acceso legible y zona de maniobra dentro. Tiendas contra roca, dejando espacio central y pasos alrededor de provisiones.
- **Altura:** propuesta A h0, B/C h1 mediante pendiente corta. No encerrar todo el campamento sobre una plataforma inaccesible.
- **Despliegue:** grupo A; enemigos en B/C. La palabra oculto no añade una mecánica de detección o sigilo.
- **Arte/reuso:** roca, campamento y terreno de M38; no levantar empalizada si solo sirve para llenar huecos.
- **Prueba específica:** reconocer paso y ensanchamiento, no un claro de bosque; mover unidades desde A a cada sector enemigo.

### M40 — Cueva de Brughor y Gog
- **Silueta jugable:** aproximación diagonal que se abre en explanada contra montaña; el contorno del terreno termina en roca y en el umbral, no en bordes cuadrados de tierra.
- **Volumen y altura ambiental:** montaña de gran masa, abertura excavada y plataforma natural del umbral. La abertura no es un arco suelto sobre suelo plano.
- **Escala frente a personajes:** revisar el personaje/enemigo de mayor tamaño junto a la boca; si el hueco no puede contener su silueta donde lo ubica el guion, ampliar la construcción y el área de combate, no reducir al actor.
- **Encuentro:** `c3-s3b-brughor-gog` · **Guion:** `c3.s3b.step3`.
- **Lectura:** entrada de cueva principal, abajo-izquierda → arriba-derecha.
- **Bordes y zonas:** A acceso rocoso; B explanada con restos; C boca en montaña del borde superior derecho. Huesos y armas a los lados, no encima de la zona de combate.
- **Suelo y rutas:** aproximación clara y espacio amplio delante de C; ninguna vía atraviesa las paredes de la cueva. D interior oscuro sigue fuera del recorte.
- **Altura:** A h0, explanada h1 conectada si el relieve lo pide. Mantener el umbral a la misma cota que su acceso inmediato.
- **Despliegue:** enemigos en B/C según roster, con espacio para la mayor huella. No meter a un jefe dentro de la boca si el sprite queda oculto.
- **Arte/reuso:** principios de M07 y otra composición de roca/escala/restos. Puede compartir piezas de cueva sin ser la misma localización.
- **Prueba específica:** boca unida a montaña, paso libre y figuras completas; distinguir visualmente esta aproximación de Cragmaw.

### M41 — Puesto mercenario hacia Wave Echo
- **Silueta jugable:** dos bolsas de camino unidas por cuello de portón, con perímetro recortado por fortificación y laderas; no dejar una banda de suelo para esquivar todo el puesto por fuera.
- **Volumen y altura ambiental:** empalizada y plataforma de vigilancia accesible desde el interior mediante escalera, con fachada de soporte. No colocar tiradores sobre una textura de almena sin superficie real.
- **Escala frente a personajes:** portón y postes forman una barrera creíble; plataforma con profundidad para caminar y baranda proporcionada. El ancho de apertura debe corresponder con sus casillas, no con un icono pequeño centrado en un paso enorme.
- **Encuentro:** `c3-s4-mercenaries` · **Guion:** `c3.s4.step2`.
- **Lectura:** camino bloqueado por un puesto fortificado, izquierda → derecha; no patio del castillo Cragmaw.
- **Bordes y zonas:** A camino izquierdo; B portón/control central; C sector interior derecho. Empalizada se extiende hacia bordes superior e inferior, integrada con terreno.
- **Suelo y rutas:** eje a través del control y espacio a ambos lados. No dejar un hueco de una casilla por fuera de la empalizada que permita rodear trivialmente el puesto.
- **Altura:** camino h0 y plataforma de vigilancia con soporte construido y escalera interior; cota según empalizada y tamaño real. No poner tiradores en otras almenas decorativas ni cambiar el roster para ocuparla.
- **Despliegue:** grupo A; mercenarios alrededor del control y en C, conservando decisiones y condiciones del evento.
- **Arte/reuso:** fortificaciones V8, camino y portón existente. Revisar que el aspecto sea de puesto de camino, no ciudad amurallada.
- **Prueba específica:** límites de la barrera coherentes y combate resoluble sin destruir un portón inexistente como mecánica.

## Fichas — Capítulo 4

### M42 — Galerías de extracción
- **Silueta jugable:** red quebrada de galerías, aproximadamente Y con ramal corto, recortada por roca sólida; no un tablero rectangular decorado con vigas.
- **Volumen y altura ambiental:** frentes de extracción, soportes de techo y descenso de entrada; pequeñas plataformas de trabajo donde corresponden, no azoteas urbanas trasplantadas a mina.
- **Escala frente a personajes:** vigas a altura de galería, huecos de paso y carros medidos frente al cuerpo. Si las estructuras son pequeñas, repetir módulos con uniones coherentes antes de ampliar cada pieza arbitrariamente.
- **Encuentro:** `c4-s1-galleries` · **Guion:** `c4.s1.step2`.
- **Lectura:** interior de mina después del descenso Rockseeker; arriba-izquierda → abajo-derecha.
- **Bordes y zonas:** A conexión con descenso; B galerías ramificadas con soportes; C ensanchamiento de extracción. Roca continúa fuera de los bordes, sin cielo ni fachada exterior.
- **Suelo y rutas:** pasaje principal y un ramal corto que vuelve al núcleo o acaba claramente en roca. No prometer un laberinto explorable por decorar túneles oscuros.
- **Altura:** entrada h1 y galería h0 como propuesta, con descenso legal. No dibujar un pozo atravesable o un segundo nivel simultáneo.
- **Despliegue:** grupo en A con espacio, enemigos en B/C. Carros y soportes no cubren celdas ocupadas.
- **Arte/reuso:** mina, rocas, vigas y carros existentes. La iluminación y textura distinguen mina de cueva natural, sin crear un sistema de luz nuevo.
- **Prueba específica:** recorrer descenso y bifurcación, comprobar que soportes no forman paredes invisibles y que la orientación es descendente en pantalla.

### M43 — Entrada original derrumbada
- **Silueta jugable:** cámara grande irregular con cuello lateral y entrante cerrado por derrumbe al sur; columnas recortan el centro sin convertirlo en múltiples islas.
- **Volumen y altura ambiental:** arquitectura de antigua entrada minera, columnas de gran volumen, restos de pavimento y plataforma de acceso destruida. El derrumbe se lee como masa de cierre, no alfombra de piedras transitables.
- **Escala frente a personajes:** columnas y restos de construcción mayores que los actores; entrada bloqueada con anchura de acceso real. Dar escala a la sala por sus volúmenes y agrupación, sin hacer caminar turnos vacíos entre extremos.
- **Encuentro:** `c4-s1-entrance` · **Guion:** `c4.s1.step3`.
- **Lectura:** caverna amplia con vestigios de la antigua entrada; izquierda → arriba-derecha. El túnel sur está bloqueado según el guion.
- **Bordes y zonas:** A conexión lateral desde galerías; B gran sala con columnas y restos de batalla; C sector superior derecho. Reservar borde inferior para el derrumbe del túnel sur y explicar la convención geográfica al implementar.
- **Suelo y rutas:** circulación entre columnas y restos. El derrumbe es no transitable y no es spawn ni salida; el grupo no puede venir desde él.
- **Altura:** sala h0; pavimento/ruina h1 puntual y conectado si se usa. No llenar el suelo con desniveles de escombros que bloqueen todas las rutas.
- **Despliegue:** grupo por A; enemigos distribuidos en la sala, no dentro del derrumbe. Restos de la antigua batalla no se convierten automáticamente en unidades nuevas.
- **Arte/reuso:** mina, cueva, columnas, pavimento y ruinas. El túnel cerrado debe leerse como tal, no como boca de cueva abierta.
- **Prueba específica:** demostrar spawn lateral, imposibilidad de atravesar el derrumbe y acceso a los sectores activos de la sala.

### M44 — Cuarto de guardia olvidado
- **Silueta jugable:** habitación compacta con acceso lateral y un nicho de armas; el rectángulo interior es válido por su función construida.
- **Volumen y altura ambiental:** muros de estancia excavada, soportes y mobiliario; suelo plano justificado, sin obligación de elevar estantes o esqueletos.
- **Escala frente a personajes:** recinto habitable y estantes relacionados con altura corporal; restos pequeños no deben confundirse con actores reducidos. Mantener espacio entre muro y unidades para leer sus siluetas.
- **Encuentro:** `c4-s1-guardians` · **Guion:** `c4.s1.step4`.
- **Lectura:** estancia menor excavada y construida, derecha → izquierda; contraste con la gran caverna anterior.
- **Bordes y zonas:** A puerta derecha; B habitación central; C fondo izquierdo. Armas/restos contra paredes, soportes y partes construidas integradas con roca.
- **Suelo y rutas:** centro legible y pasos alrededor de un mueble o restos; no bloquear toda la habitación con esqueletos decorativos.
- **Altura:** h0; no requiere plataforma. Cualquier objeto pequeño mantiene el suelo coherente.
- **Despliegue:** conservar los guardianes actuales; distinguir los combatientes de los restos inmóviles sin sustituir sprites.
- **Arte/reuso:** mina/dungeon y mobiliario disponible. No reutilizar una caverna abierta cambiando solo el color.
- **Prueba específica:** la puerta pertenece a una pared y la habitación tiene límites claros; ninguno de los guardianes queda visualmente confundido con decoración superpuesta.

### M45 — Barracones del sur
- **Silueta jugable:** sala longitudinal con acceso lateral y pasillos entre grupos de literas; las huellas de mobiliario recortan el área útil sin rellenar esquinas exteriores.
- **Volumen y altura ambiental:** camas, literas y armarios dan escala y volumen interior; no superficies elevadas transitables sobre muebles.
- **Escala frente a personajes:** una cama debe tener longitud plausible para un cuerpo acostado y una litera altura distinguible; medir cuerpo visible y no el frame completo. Ajustar muebles y habitación juntos si los assets actuales no encajan.
- **Encuentro:** `c4-s2-south` · **Guion:** `c4.s2.step1`.
- **Lectura:** barracón después del almacén; izquierda → derecha.
- **Bordes y zonas:** A acceso izquierdo desde almacén; B pasillo entre filas incompletas de literas; C fondo derecho. Muros arriba/abajo y baúles en retranqueos.
- **Suelo y rutas:** eje longitudinal y pasos entre grupos de literas. No llenar cada hueco con muebles; reservar anchura para todas las unidades existentes.
- **Altura:** h0; camas no son plataformas de combate. Huellas de muebles independientes de su rectángulo de imagen.
- **Despliegue:** grupo A; enemigos entre B y C, sin aparecer sobre colchones o dentro de baúles.
- **Arte/reuso:** habitaciones de mina y mobiliario compatible. Verificar la existencia y escala de literas antes de pedir una pieza; si falta, describir exactamente la silueta necesaria.
- **Prueba específica:** reconocer función de barracón y continuidad con almacén; recorrer eje y pasos laterales sin colisiones engañosas.

### M46 — Barracones del norte
- **Silueta jugable:** estancia con vestíbulo inferior y alas de mobiliario a los lados del espacio central; no copia girada del barracón sur.
- **Volumen y altura ambiental:** puerta de piedra, paredes y literas conservan escala arquitectónica, con suelo continuo. La diferencia de mapa viene de acceso y distribución, no de camas convertidas en escalones.
- **Escala frente a personajes:** reutilizar las medidas de mobiliario comprobadas en M45; comprobar anchura del nuevo vestíbulo con el grupo entero y no reducir camas para forzar el encaje.
- **Encuentro:** `c4-s2-north` · **Guion:** `c4.s2.step2`.
- **Lectura:** otra estancia de barracones tras una puerta de piedra; abajo → arriba.
- **Bordes y zonas:** A umbral inferior; B centro más despejado; C fondo superior. Literas en grupos laterales, no las mismas filas y coordenadas de M45.
- **Suelo y rutas:** acceso ancho al centro y circulación por ambos lados de muebles dispersos. Puerta de piedra alineada con el muro inferior.
- **Altura:** h0 como M45; continuidad de materiales y escala, sin necesidad de desniveles.
- **Despliegue:** grupo en A, enemigos B/C. No trasladar spawns de M45 sin comprobar la nueva puerta y los muebles.
- **Arte/reuso:** estructura y objetos del barracón sur con disposición adaptada. Reusar familia no implica compartir estado o identificadores de objetos buscables.
- **Prueba específica:** distinguir orientación y entrada de M45; comprobar que el muro cercano no esconde al grupo inicial.

### M47 — Fundición antigua
- **Silueta jugable:** sala industrial en L organizada por canal y zona de hornos, con conexiones de suelo firme alrededor; las masas de maquinaria recortan el contorno.
- **Volumen y altura ambiental:** plataforma de trabajo construida junto a hornos, acceso por escalera y canal más bajo. Rueda y hornos tienen gran altura visual; no convertir toda su imagen en suelo transitable.
- **Escala frente a personajes:** horno y rueda deben parecer maquinaria industrial mayor que una persona, no braseros o adornos de mesa. Si necesitan varias casillas, ajustar soportes, huellas y pasos, sin cambiar reglas del canal o la pelea.
- **Encuentro:** `c4-s2-forge` · **Guion:** `c4.s2.step3`.
- **Lectura:** instalación industrial con hornos, canal casi seco y rueda grande; abajo-izquierda → arriba-derecha.
- **Bordes y zonas:** A acceso de servicio; B suelo de trabajo junto al canal; C hornos y maquinaria hacia el fondo. Rueda parcialmente junto al borde, sin tapar B.
- **Suelo y rutas:** el canal organiza la sala; pasos de suelo firme conectan los sectores usados. No exigir salto, nado o activación de mecanismos para avanzar.
- **Altura:** suelo h0, plataforma de trabajo elevada y escalera; definir cota según hornos, canal y soporte construido, no una banda h1 genérica. Canal no transitable o transitable según representación coherente y reglas actuales, nunca una trampa nueva implícita.
- **Despliegue:** grupo A y enemigos B/C, manteniendo distancia suficiente de los grandes volúmenes para ver sus sprites.
- **Arte/reuso:** mina y objetos industriales. No confundir el asset de forja mágica con todo un horno industrial; comprobar rueda, canal y hornos, y crear solo la pieza cuya ausencia se confirme.
- **Prueba específica:** identificar los tres elementos industriales; recorrer las conexiones y verificar que el canal no corta el encuentro en componentes aislados.

### M48 — Caverna estrellada y edificios en ruinas
- **Silueta jugable:** cámara lobulada con dos huellas de edificio y pasos alrededor/entre ellas; el suelo exterior no es una plaza cuadrada independiente de la roca.
- **Volumen y altura ambiental:** construcciones de piedra de tamaño habitable dentro de la caverna, cimientos elevados y accesos por escalinatas; superficies interiores o exteriores según guion, no pisos superpuestos.
- **Escala frente a personajes:** ambas casas deben seguir pareciendo edificios junto al grupo. La caverna debe alojarlas sin miniaturizarlas; resolver encuadre o sectores visibles antes de reducir sprites o extender innecesariamente distancias de combate.
- **Encuentro:** `c4-s2-mormesk` · **Guion:** `c4.s2.step4`.
- **Lectura:** caverna amplia con dos construcciones de piedra, abajo → arriba. No es pueblo al aire libre.
- **Bordes y zonas:** A entrada inferior; B espacio entre construcciones; C sector de la construcción asociado a Mormesk según guion. Roca y fondo mineral cierran los bordes.
- **Suelo y rutas:** paso central y conexiones pertinentes alrededor de edificios. Antes de fijar spawns, comprobar si el encuentro debe suceder dentro de uno de ellos; no colocar al jefe entre ambos por comodidad gráfica.
- **Altura:** caverna h0; cimientos h1 con accesos. Muros derruidos bloquean por su huella, no por una caja que ocupe toda la construcción.
- **Despliegue:** grupo desde A; Mormesk y otros participantes donde corresponde a la escena actual. No agregar luces o efectos que impidan leer el suelo.
- **Arte/reuso:** cueva, mina y ruinas. Necesita escala coherente para contener dos edificios sin reducir personajes.
- **Prueba específica:** dos construcciones reconocibles dentro de roca; resolver la ubicación interior/exterior del combate con el guion antes de aprobar coordenadas.

### M49 — Taller de la Forja de los Hechizos
- **Silueta jugable:** estancia con acceso lateral, nicho focal de forja y circulación alrededor de mesas; perímetro construido, no islote simétrico de mina.
- **Volumen y altura ambiental:** base construida de la forja y bancos de trabajo, con acceso al área necesaria para el evento. No reutilizar como elevación un montículo bajo el pedestal.
- **Escala frente a personajes:** mesas a altura de trabajo, forja reconocible como instalación y no vela pequeña. Verificar tamaño contra el guardián existente y mantener espacio de aproximación sin volver todos los muebles gigantes.
- **Encuentro:** `c4-s2-spectator` · **Guion:** `c4.s2.step5`.
- **Lectura:** taller mágico, derecha → izquierda; distinto de la fundición industrial M47.
- **Bordes y zonas:** A acceso derecho; B mesas y herramientas alrededor del área central; C pedestal/brasero focal, dentro del encuadre. Paredes o ruina del taller delimitan el lugar.
- **Suelo y rutas:** espacio circulable alrededor del foco y pasos entre mesas quemadas. El pedestal no ocupa una casilla requerida por un actor o interacción existente.
- **Altura:** h0; base h1 si el asset la necesita y su acceso es real. No obligar a subir a la forja para completar una acción que antes no lo requería.
- **Despliegue:** grupo A; guardián y participantes conforme a datos. Conservar negociaciones o alternativas del evento, no forzar pelea por diseño del mapa.
- **Arte/reuso:** forja de hechizos, mina y mobiliario existente. No reutilizar hornos y rueda de M47 como composición principal.
- **Prueba específica:** foco legible sin sobreexposición, casillas libres alrededor y efectos/recompensas de la forja sin cambios.

### M50 — Nezznar en el último sector
- **Silueta jugable:** estancia irregular alargada con acceso inferior y retranqueos laterales; núcleo central legible sin llenar todo el rectángulo con suelo.
- **Volumen y altura ambiental:** roca y arquitectura minera enmarcan la mesa; un fondo construido elevado solo si es coherente con la escena. El lugar no necesita altar o trono monumental para tener volumen.
- **Escala frente a personajes:** mesa proporcionada al cuerpo de Nezznar, columnas y paredes claramente arquitectónicas y telarañas sin ocultar pies. Conservar escala del jefe; corregir entorno, no agrandar al personaje para señalar el final.
- **Encuentro:** `c4-s3-nezznar` · **Guion:** `c4.s3.step2`.
- **Lectura:** encuentro final coherente con la mina, abajo → arriba. La mesa con el bastón es referencia narrativa; no inventar un altar para hacerlo más solemne.
- **Bordes y zonas:** A entrada inferior; B zona central de combate; C Nezznar cerca de la mesa al fondo, aún visible. Roca, elementos construidos y telarañas enmarcan laterales.
- **Suelo y rutas:** aproximación central y circulación lateral alrededor de obstáculos, sin salida secreta añadida. El núcleo no debe quedar cubierto por telarañas opacas o columnas grandes.
- **Altura:** h0 en núcleo; pequeño fondo h1 solo si compatible con la escena. No crear un estrado inaccesible o bonus de jefe por elevación.
- **Despliegue:** preservar jefe y acompañantes actuales, alcance de habilidades y posición de la conversación. Mesa no sustituye al personaje ni exige una interacción nueva con el bastón.
- **Arte/reuso:** mina/cueva, mesa, columnas y telarañas disponibles. Ajustar composición antes de crear arte final exclusivo.
- **Prueba específica:** Nezznar completo y visible, todas las zonas alcanzables, continuidad de cinemática/combate y desenlace sin cambios.

## Decisiones pendientes que no deben resolverse inventando

Estas son comprobaciones de implementación, no permiso para reinterpretar el guion:

| Fichas | Comprobación antes de fijar coordenadas |
| --- | --- |
| Todas | Tamaño final en casillas y separación de spawns, medidos con roster y reglas existentes; las cotas propuestas son ajustables |
| M06, M27 | Distancias compatibles con alarmas existentes, sin modificar sus plazos |
| M09, M19, M25, M31–M32, M41, M49 | Resoluciones narrativas/negociadas y representación de personajes no combatientes |
| M11–M12 | Adaptación del grafo/arte aprobado al combate; separación correcta de estado entre encuentros |
| M19 | Conexión válida entre orillas sin inventar salto, puente o salida que contradiga el guion |
| M26 | Material y perspectiva del puente de piedra; los assets de puente disponibles no prueban por sí solos que sirvan |
| M28, M33 | Acceso y salida según elección narrativa; no imponer siempre el portón principal |
| M36–M37, M48 | Ubicación exacta interior/exterior del evento y espacio del sprite grande; comprobar guion antes de cerrar huellas |
| M45–M47 | Encaje real del mobiliario industrial y barracones antes de solicitar piezas nuevas |

## Procedimiento para detectar y crear un tile necesario

1. Identificar el problema con ficha y captura: por ejemplo, `M26: el puente disponible es de madera y no representa el puente de piedra`.
2. Buscar piezas existentes en los seis packs, arquitectura y kits entregados. Registrar cuáles se probaron y por qué no sirven; no declarar faltante todo un bioma.
3. Definir la pieza mínima: material, orientación isométrica, tamaño de origen, ancla, huella visual, huella bloqueante, altura de contacto y bordes que debe unir.
4. Crear una variante o pieza nueva de entorno, sin modificar originales externos ni reemplazar personajes. No mezclar perspectivas o escalar cada pieza de manera arbitraria para tapar huecos.
5. Probarla con piezas vecinas y con un personaje de pie junto a ella; comprobar anclaje, orden de dibujo y ausencia de costuras visibles.
6. Registrar el asset exacto y su alcance en la ficha. Si exige nuevo formato, renderizado compartido o mecánica, detener esa parte y tratarla como un cambio independiente, no como un simple dibujo.

## Comprobaciones de cierre por mapa

- [ ] El encuentro e ID de guion coinciden con la ficha; nombres históricos no decidieron el bioma.
- [ ] El lugar se reconoce sin leer el título; exterior/interior coincide con la escena.
- [ ] La dirección de avance propuesta se ve en pantalla, no solo en coordenadas internas.
- [ ] Se documentó la silueta de suelo y casillas transitables, diferenciada del contenedor rectangular; no hay relleno jugable accidental en esquinas o huecos.
- [ ] Cada superficie elevada pertenece a un elemento natural o construido identificable; las azoteas/plataformas tienen volumen de soporte y acceso real, no solo decoración superpuesta.
- [ ] Se compararon cuerpos visibles con puertas, fachadas, escaleras y mobiliario a la misma cota; no se corrigieron proporciones reduciendo héroes o con zoom global.
- [ ] Cualquier cambio de tamaño visual se acompaña de revisión de ancla, huella, bloqueo, orden de dibujo y distancias del encuentro.
- [ ] El acceso y continuidad están en bordes coherentes; ninguna puerta o cueva flota aislada.
- [ ] Cada spawn es libre, único y visible; roster, kits, alarmas y decisiones no cambiaron.
- [ ] Se probaron rutas principales y secundarias reales, cotas y desniveles. No se camina a través de muros, agua bloqueada, grietas o muebles.
- [ ] Ninguna cubierta decorativa se volvió transitable sin suelo y acceso reales.
- [ ] Cofres y búsquedas conservan identidad, accesibilidad y comportamiento; un mapa compartido no reinicia ni duplica recompensas.
- [ ] Se abrió la escena real con Playwright y se inspeccionaron inicio, punto narrativo y desnivel/ruta relevante, en escritorio y ventana más estrecha.
- [ ] Se separó prueba funcional de aprobación visual. Una captura o tests verdes no equivalen a aprobación del usuario.
- [ ] M01 y fixtures ajenos permanecen sin cambios; si se tocó código compartido, se comprobaron sus consumidores anteriores.

## Ficha de cierre que deberá completar cada implementación

No completar estos campos con resultados inventados. Añadirlos bajo la ficha implementada o enlazar evidencia desde el registro de tareas:

```text
Estado: pendiente | implementado sin verificar | verificado | aprobado visualmente
Mapa de datos y encuentro:
Guion cotejado y posibles diferencias respecto de esta propuesta:
Orientación final / zonas A, B, C, D:
Dimensiones, celdas transitables y rango de alturas:
Silueta jugable / huecos no transitables / diferencia respecto del contenedor:
Volúmenes construidos y naturales / superficies jugables / accesos entre cotas:
Escala medida: cuerpo visible de referencia, puertas, fachadas, muebles y mayor enemigo:
Huella visual y bloqueante, anclas y capturas de comparación de escala:
Coordenadas finales de cada combatiente y cofre:
Assets reutilizados / piezas nuevas y motivo:
Mapa compartido con / estado que NO se comparte:
Pruebas ejecutadas y resultado observado:
Capturas inspeccionadas / ruta Dev y ruta de combate:
Pendientes o limitaciones:
Commit, si se realizó bajo la entrega autorizada:
```

## Historial de esta especificación

### Registro de ejecución M02–M10 — 2026-12-11

Estado común: **verificado funcionalmente; pendiente de aprobación visual**. Código/mapas: `1b645ad`; progreso y decisiones: T2/L31–L33 del documento de tareas.

| Ficha | Archivo bajo `data/maps/c1/` | Contenedor | Casillas transitables | Casillas sin suelo | Casillas transitables de cota ≥2 |
| --- | --- | --- | --- | --- | --- |
| M02 | `goblin-patrol.json` | 15×14 | 77 | 108 | 4 |
| M03 | `cragmaw-reinforcements.json` | 15×15 | 87 | 115 | 5 |
| M04 | `trail-bend.json` | 15×16 | 79 | 135 | 5 |
| M05 | `root-clearing.json` | 16×14 | 97 | 98 | 5 |
| M06 | `wide-path.json` | 17×16 | 112 | 134 | 5 |
| M07 | `cave-mouth.json` | 17×17 | 96 | 153 | 5 |
| M08 | `cave-interior.json` | 16×17 | 81 | 157 | 5 |
| M09 | `sildar-chamber.json` | 14×13 | 83 | 80 | 5 |
| M10 | `klarg-chamber.json` | 16×17 | 102 | 142 | 5 |

- Las cifras distinguen contenedor rectangular y huella real. El material reservado `void` es bloqueado, cota 0, sin barrera de visión ni dibujo; roca y bancos visibles usan materiales reales, no vacío.
- Las rutas y coordenadas autoradas están en `scripts/story-map-chapter1.mjs`; las posiciones finales por combatiente, incluidas sus cotas, están en `data/encounters/c1-stage1.json`, `c1-stage2.json` y `c1-stage3.json`. Consultar el ID de cada ficha: no inferir posiciones desde el centro del mapa.
- M06 conserva alarma de tres turnos y ahora usa anclas de grupo (10,5) y enemigos (5,10). La prueba independiente encontró y corrigió una separación excesiva: aproximación mínima final 8 pasos frente a 10 del baseline, con una oportunidad inicial de ataque de Negro conservada.
- Cofres: M02 mantiene búsqueda en (4,5), M03 en (5,6); sus rangos e identidades permanecen en `web/app/storyLoot.ts`. M01 conserva mapa, despliegue y cofre íntegros.
- Arte reutilizado: bosque/cueva y arquitectura existente para la boca de Cragmaw. No se añadieron tiles ni se cambiaron sprites para este capítulo. Los interiores ya no usan un bloque exterior cubierto de hierba que aparecía separado del suelo en la primera captura.
- Vista de despliegue: `/dev/maps.html?world=c1.goblin-patrol&encounter=c1-s1-patrol&preview=1`. Cambiar World/Encounter para ver los otros ocho. Desactivar preview permite recorrer el terreno con el caminante existente.
- Combate real aislado: `/dev/story-battle.html?encounter=c1-s1-patrol`; también admite los otros IDs existentes. Usa recursos nuevos saludables y no escribe progreso. El control Map oculta el HUD para inspeccionar el escenario; la cámara fija/HUD anteriores pueden recortar escenas grandes.
- Evidencia observada antes del reinicio: 976 tests unitarios, 37 de navegador, ambos typechecks y build; capturas de los nueve despliegues y movimiento real M02. Tras una corrección de M06 se ejecutaron solo regresiones dirigidas y recheck independiente, no otra suite completa. Los tres tests durables adicionales no se presentan como una ejecución completa de 979 tests.
- Compatibilidad independiente: 23 mapas baseline y 930 casos de atlas/decodificación/pintado idénticos; hashes de entradas rechazadas sin cambio. El único blocker reportado, alcance inicial en M06, quedó resuelto en el recheck acotado.
- Las capturas temporales anteriores se perdieron al reiniciar. Pruebas y comparaciones frescas están en `/tmp/opencode/chapter1-recovery-KqloyZ`; capturas finales M06/M07/M02-overview en `final-captures/`. Son evidencia temporal, no assets de distribución.
- Pendientes: aprobación visual del usuario, arte específico de enemigos que ya estaba ausente y recorrido completo de campaña por el fallo preexistente con aliados muertos. No se promete que la escena de negociación de Sildar sea un nuevo combatiente ni que el Dev resuelva ese fallo de campaña.

### Cambios del documento

- 2026-12-08: documento creado a pedido de conservar más detalle para retomarlo después. No se modificaron mapas ni encuentros durante su escritura.
- Corrección de la propuesta conversacional: M14/M15 son calles; M18 es habitación con refuerzos; M19 es caverna del Nothic. Los IDs antiguos se conservan para no romper bindings.
- M11 fue aceptado visualmente en Dev por el usuario; M12 y las adaptaciones de campaña siguen propuestas. M01 nunca se habilita para rediseño.
- Reutilizar está permitido cuando conserva identidad y continuidad; no es necesario fabricar una localización nueva por número de encuentro.
- Las decisiones pendientes de la tabla anterior son límites explícitos de esta ficha, no hechos confirmados ni instrucciones para ampliar gameplay.
- 2026-12-10: tras el "ok" del usuario, se completaron las 50 fichas con silueta jugable, volumen/altura ambiental y escala frente a personajes. M01 conserva una excepción explícita de no modificación; M11/M12 preservan la escena aprobada. Las nuevas propuestas de azotea y plataformas no acreditan que ya existan ni que las proporciones actuales estén medidas.
