# Plan de implementación — motor de combate

Estado: planificación aprobada; implementación no iniciada. Actualizado: 12 de noviembre de 2026.
Objetivo: permitir que otro agente implemente y verifique el motor sin reconstruir esta conversación.
Alcance autorizado en esta entrega: documentar el plan. Este documento no autoriza por sí solo ejecutar la implementación.

> **Nota de vigencia (28/11/2026):** el combate pasó a ser táctico isométrico por casillas. `13_PLAN_COMBATE_TACTICO.md` prevalece sobre las suposiciones de presentación lateral y de posiciones `0..3` de este documento. El núcleo de dominio descrito aquí (línea temporal por velocidad, daño, condiciones, habilidades y usos) sigue siendo la base válida.

## 1. Leer primero: alcance y precedencia

Leer también `../AGENTS.md`, el README y los documentos 01–07 para preservar identidad y contexto. Este plan recoge las decisiones posteriores del usuario y prevalece sobre propuestas anteriores para la primera entrega técnica: **motor por consola antes de Phaser, campaña o animaciones**.

El prompt inicial de `../agente/PROMPT_INICIAL_PARA_COPIAR.md` y el roadmap 06 contienen un arranque gráfico anterior. No ejecutar esas instrucciones como primera entrega sin reconciliarlas con este plan. No borrar el contexto histórico ni tratar sus propuestas como decisiones nuevas.

El producto es un RPG táctico isométrico por turnos, con identidad y elementos de D&D; **no un simulador completo de D&D**. No implementar todo su reglamento ni elegir silenciosamente entre las ediciones 2014 y 2024.

## 2. Decisiones confirmadas

| ID | Regla y alcance |
|---|---|
| S1 | Prototipo de combate: cuatro aliados contra dos enemigos, con datos y habilidades provisionales claramente marcados; no inventar kits canónicos. |
| S2 | Núcleo independiente de gráficos, jugable por consola. La futura interfaz gráfica utilizará las mismas órdenes y reglas, no una segunda implementación. |
| S3 | Línea temporal por velocidad, sin rondas globales. Un combatiente rápido puede actuar varias veces antes que otro. |
| S4 | Mostrar los próximos diez turnos, con actores repetidos. Recalcular ante avance o cambios relevantes; es una previsión bajo el estado actual, no una predicción de decisiones futuras. |
| S5 | Los cambios de velocidad conservan el progreso acumulado de espera y modifican la espera restante. No reiniciar la espera ni regalar acciones. |
| S6 | Duración por turnos del afectado. Un turno bloqueado cuenta; un estado aplicado durante el turno propio no pierde duración inmediatamente. Una habilidad de varios golpes sigue siendo un turno. |
| S7 | Primera cobertura: daño, curación, varios golpes, objetivos/posiciones, recursos compartidos, usos limitados y modificaciones de velocidad. Condiciones iniciales: envenenado, aturdido y derribado; incapacitado como regla compartida. Sus efectos exactos adaptados deben especificarse antes de implementarlos. |
| S8 | Cero HP deja al aliado caído, no muerto definitivamente. Puede levantarse durante esa pelea. Al finalizar, todo aliado que siga caído pasa a muerto definitivamente. La muerte debe persistir en el estado exportado. |
| S9 | El motor devuelve victoria o derrota; no decide cómo continúa la campaña tras una derrota total. |
| S10 | Guardar y restaurar la pelea debe conservar estado, recursos, condiciones, muertes, línea temporal y estado aleatorio necesario para continuar de forma reproducible. |
| S11 | Agregar un enemigo o una habilidad que combine efectos ya soportados debe ser posible mediante datos, sin modificar el núcleo. Una mecánica realmente nueva puede necesitar código y tests. |

“Envenenado” no implica daño periódico por sí solo. No convertirlo silenciosamente en veneno con daño cada turno. Separar condiciones, daño periódico y recursos.

## 3. Contexto futuro: conservar, no implementar ahora

- Aventura lineal: historia → avance → diálogo/evento → combate → consecuencias → continuación. Sin selector de misiones ni ciclo obligatorio de expediciones.
- Humor del Discord, bromas internas y voces reconocibles son centrales. No inventar anécdotas reales.
- Siete personajes y cuatro activos; cambios de equipo en descansos definidos por la historia, no durante la pelea.
- Dormir en esos puntos recupera toda la vida y usos de habilidades de supervivientes; no resucita fichas muertas. No asumir que también elimina toda condición.
- Kits definitivos y origen de habilidades siguen abiertos: D&D, adaptaciones de DS1 o combinaciones con nombres internos. Solago y Warrior necesitan personajes nuevos, no recuperar fichas de una campaña que no jugaron.
- Skills futuras: personaje, habilidad, enemigo, encuentro, narrativa y arte/animación. Leerán documentación, preguntarán solo faltantes, separarán propuestas de aprobaciones y validarán contenido. **No crear estas skills todavía**.
- Phaser + TypeScript sigue siendo preferencia para la presentación futura; Phaser no es dependencia del dominio.

## 4. Arquitectura mínima propuesta

Los nombres siguientes son orientativos; conservar las responsabilidades aunque cambien las rutas. No crear carpetas vacías para sistemas futuros.

```text
src/
  combat/       # estado, órdenes, validación, reglas, efectos y línea temporal
  content/      # esquemas, validación y resolución de referencias
  persistence/  # serialización y validación de snapshots; acceso a disco separado
  console/      # entrada/salida y presentación textual, sin reglas de combate
data/
  prototype/    # actores, habilidades y encuentros inequívocamente provisionales
tests/          # pruebas por comportamiento y pruebas de integración
```

### Contratos y dirección de dependencias

1. Separar definiciones inmutables de contenido y sus instancias en batalla. Dos enemigos de la misma definición tienen IDs, HP y condiciones independientes.
2. El núcleo recibe estado, orden y dependencias explícitas; devuelve el siguiente estado y eventos estructurados o un rechazo tipado. No imprime, dibuja ni escribe archivos.
3. Consola e IA envían órdenes a la misma API pública. No aplicar daño ni gastar recursos desde la UI o la IA.
4. La persistencia guarda/restaura; no reconstruye personajes desde valores iniciales ignorando lo sucedido.
5. El dominio no importa consola, Phaser, navegador ni almacenamiento. La resolución de reglas no depende del tiempo real.
6. Los eventos son resultados observables del cambio de estado. No introducir event sourcing, un bus global o plugins dinámicos sin una necesidad demostrada.

### Ejecución de una acción

```text
Validar orden completa
 → resolver costos, tiradas y efectos en un orden explícito
 → resolver consecuencias y resultado del encuentro
 → publicar nuevo estado y eventos
 → programar la siguiente actuación si el combate continúa
```

- Rechazar una orden no cambia HP, recursos, reloj, RNG ni turno.
- Validar antes de consumir recursos. Una habilidad de varios golpes tiene un único costo salvo definición explícita distinta.
- Especificar antes de programar cuándo se comprueba la finalización frente a efectos encadenados; no dejarlo al orden accidental de callbacks.
- No depender de que termine una animación para confirmar daño o muerte. Las futuras animaciones pueden omitirse sin cambiar el resultado.

## 5. Prácticas obligatorias de implementación

- TypeScript con comprobación estricta. Validar JSON en tiempo de ejecución; los tipos de TypeScript no validan archivos externos.
- Preferir composición y funciones pequeñas con responsabilidades claras. No crear subclases por héroe, enemigo o habilidad.
- Modelar órdenes, efectos, condiciones y eventos con tipos discriminados y tratamiento exhaustivo. No usar `any` o conversiones de tipo para ocultar datos inválidos.
- Mantener un único ejecutor para cada comportamiento compartido. Reutilizar daño, curación, selección de objetivos y costos en lugar de copiarlos.
- Usar IDs estables independientes del nombre visible. Renombrar una habilidad no debe romper referencias ni guardados.
- No ejecutar código desde JSON; sin `eval`, imports arbitrarios ni un lenguaje de scripting improvisado. Efectos nuevos requieren una extensión explícita y verificable.
- Inyectar RNG con semilla y conservar su estado. No usar `Math.random()`, `Date.now()` o temporizadores para resolver reglas.
- No usar estado global mutable ni singletons para guardar una pelea. Dos combates deben poder ejecutarse aislados.
- Previsión temporal sobre una copia, sin consumir RNG ni modificar la batalla. Compartir primitivas de planificación con el motor real, no duplicar fórmulas.
- Documentar unidades de tiempo, redondeo y desempates. Validar velocidades y duraciones para evitar tiempos negativos, valores no finitos y bucles infinitos.
- Quitar una condición no debe retirar restricciones impuestas por otra. Evitar un booleano global que se active/desactive sin considerar sus fuentes.
- Validar referencias de contenido al cargar y emitir errores con ubicación del dato. No sustituir IDs desconocidos silenciosamente por valores predeterminados.
- No agregar dependencias, abstracciones genéricas o sistemas de plugins por anticipación. Justificar cada dependencia y verificar su documentación/versiones al implementarla.
- Código, identificadores y comentarios en inglés; documentación de este paquete en español neutral. Las bromas y diálogos finales siguen el tono aprobado, no el de comentarios técnicos.
- No prometer ausencia de refactors: buscar cambios localizados y contratos probados. Refactorizar con tests verdes cuando exista una razón concreta, no construir un motor universal.

## 6. Decisiones pendientes: no adivinar

Antes del paso afectado, presentar una propuesta breve y marcar si es una constante provisional o una decisión jugable que requiere aprobación.

| Pendiente | Momento de resolución |
|---|---|
| Fórmula velocidad/espera, primer turno, desempates y límites | Antes de implementar el planificador. |
| Duración y vencimiento de velocidad modificada en la previsión | Antes de afirmar que los próximos diez turnos reflejan todos los efectos conocidos. |
| Efectos exactos de envenenado, aturdido y derribado; acumulación y retirada | Antes de implementar esas condiciones. No copiar reglas de tablero que no encajen en posiciones. |
| Fórmulas de acierto, daño, crítico, defensa y curación | Antes del ejecutor; balance inicial marcado provisional, no canon. |
| Costos, reservas y habilidad de rescate del prototipo | Antes de probar usos y levantar caídos. No asumir que toda curación revive. |
| Tratamiento del tiempo, condiciones y regreso al orden de un caído | Antes de integrar caída/rescate con la línea temporal. |
| Cuándo termina el encuentro y cómo resolver derrota simultánea | Antes de implementar cierre; distinguir política de combate de continuación narrativa. |
| IA mínima y desempates de objetivos | Antes del combate automático; respetar legalidad común. |

No preguntar todo junto. Resolver cada incertidumbre al llegar a ella. Los valores provisionales deben quedar en datos y en la evidencia de la entrega, no ocultos en funciones.

## 7. Entregas y aceptación

Todas están **pendientes**. No marcar una entrega completa solo porque existan archivos.

| Paso | Entrega | Prueba de aceptación |
|---|---|---|
| T1 | Contratos y carga de contenido (S1, S2, S11) | Encuentro válido cargado; referencia inexistente rechazada; dos instancias de un enemigo no comparten estado mutable. |
| T2 | Planificador y previsión (S3–S5) | Actor rápido aparece varias veces; empate reproducible; aceleración conserva avance; diez entradas sin modificar estado real. |
| T3 | Acciones, recursos y condiciones (S6–S7) | Validación común para IA/jugador; rechazo sin mutación; costos correctos; ataque doble consume un turno; expiración y restricciones superpuestas correctas. |
| T4 | Caída, rescate y cierre (S8–S9) | Caído puede recuperarse durante pelea; caído al cierre queda muerto; victoria/derrota emitida una sola vez; sin actuación de muertos. |
| T5 | Snapshot versionado (S10) | Guardar/restaurar y continuar produce mismos estados/eventos; entradas corruptas o versiones no soportadas se rechazan sin sobrescribirlas. |
| T6 | Consola e IA, prueba de extensión (S1–S11) | Pelea 4 vs 2 completa por API pública y consola; enemigo nuevo y habilidad con efectos soportados incorporados mediante datos sin editar el núcleo. |

## 8. Estrategia de pruebas y entrega al siguiente agente

Runner propuesto: Vitest para TypeScript; todavía no instalado ni verificado. Al iniciar implementación, revisar entorno y dependencias antes de fijar comandos. La consola no necesita navegador.

1. Escribir una prueba determinista de cada regla implementada y observar su fallo antes del cambio.
2. Implementar el comportamiento mínimo; observar que la prueba pasa.
3. Refactorizar si corresponde manteniendo pruebas verdes; ejecutar comprobación de tipos y suite aplicable.
4. Probar por la API pública, no exclusivamente helpers privados. Comprobar estado, eventos, costos y rechazos, no solo daño final.
5. Incluir regresiones de acciones inválidas, previsión sin efectos secundarios, restricciones superpuestas, orden con caídos/rescatados y continuidad exacta tras guardar/cargar.
6. Usar un encuentro de prueba claramente separado del contenido canónico. No exigir fichas finales para verificar el motor.
7. Guardar scratch y partidas de tests fuera del contenido de trabajo. Nunca sobrescribir una partida del usuario durante pruebas.
8. Antes de entregar, indicar archivos cambiados, reglas cubiertas, comando exacto para jugar, comandos ejecutados y resultados observados. Declarar pruebas fallidas, omitidas o pendientes; no inventar evidencia.
9. Registrar decisiones nuevas, supuestos y próximo paso. La implementación futura debe mantener su propio registro de progreso; este plan no representa trabajo completado.

## 9. Fuera de alcance de esta etapa

No implementar Phaser, sprites, animaciones, audio, narrativa, campamento, descansos, exploración, progresión, equipo completo, campaña, fichas definitivas ni skills de agentes. No crear todos sus módulos “por si acaso”. No inicializar repositorios, instalar dependencias ni escribir código como consecuencia automática de documentar este plan.

El éxito es un combate pequeño, reproducible y extensible que pueda conectarse después con esos sistemas sin depender de ellos.
