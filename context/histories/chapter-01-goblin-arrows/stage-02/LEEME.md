# Discord Survivors 2 — Capítulo 1 / Stage 2

## VERSIÓN RECONSTRUIDA — NO ES COPIA EXACTA DEL GUIÓN APROBADO

No se encontró el texto original completo del Stage 2 entre los archivos disponibles. Esta versión se reconstruyó desde el esquema acordado de siete steps y los archivos disponibles de Stage 1 y Stage 3.

**Orden de nodos:** sendero → centinelas → goblins y lobos → trampas → patrulla con cuerno → guardias de la cueva → descanso.

**Para integrar con el proyecto:** revisar contra la versión anterior, si se recupera, especialmente los diálogos, flags y resolución de tiradas. Las mecánicas concretas de daño, iniciativa y ventaja siguen pendientes del motor. Se preserva la regla de permadeath.

## Ampliación aditiva — decisiones del sendero

- Step 4: observación opcional de Warrior y respuesta del Negro; la prueba existente sigue siendo necesaria.
- Step 5: atacar o intentar eludir la patrulla sin alarma. Éxito de Sigilo: sin pelea, cuerno ni botín; fallo: combate original, con alarma sujeta a la acción del portador.
- Step 6: combatir o, sin alarma, intentar pasar fuera de la vista de los guardias. Éxito: acceso por sigilo, no enemigos derrotados; fallo: combate original.
- Step 7: conversación del cuerno solamente si lo obtuvieron; entrar sin él no bloquea la historia. Conservar `cragmaw_patrulla_resultado = derrotada | eludida` y `cragmaw_guardias_resultado = derrotados | eludidos`, además de los estados originales.
- Las pruebas nuevas usan la dificultad de encuentro definida por el sistema/Tomy; este guion no fija balance de dados. No repetir encuentros resueltos para obtener otra tirada o duplicar recompensas. Una derrota sin combatientes vivos no habilita el nodo siguiente.
- Los diálogos originales se conservan. Las condiciones nuevas delimitan cuándo corresponde reproducirlos; estas rutas están especificadas en Markdown, no implementadas en el motor.
