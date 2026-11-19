# Discord Survivors 2 — Capítulo 2 / Stage 1

**Stage:** Bienvenidos a Phandalin  
**Estado:** Diálogos aprobados hasta el Step 6.

## Archivos

1. `01_step_1_bienvenidos_a_phandalin.md`
2. `02_step_2_comerciantes_y_taberna.md`
3. `03_step_3_problemas_con_los_redbrands.md`
4. `04_step_4_refuerzos_redbrand.md`
5. `05_step_5_problema_phandalin.md`
6. `06_step_6_descanso_phandalin.md`

## Ajustes aprobados incorporados

- Redbrand llama «buitre» al Negro y Jhony aprovecha el doble sentido.
- Después del primer combate, Maxi explica a Tomy cómo la skill inició la pelea y ayudó a avanzar la historia; incluye «D&D genérico y aburrido» y «ya se cambió solo».
- Solo Tomy llama «Don» a Maxi Blanco, ocasionalmente y con respeto; cuando se enoja, lo llama Maxi. Evitar usarlo como cierre automático de cada respuesta.
- En Step 5, Maxi carga al Negro porque se saltea las historias.
- En Step 5, Jhony recuerda que se emborrachaba y se levantaba igual a las cuatro de la mañana.
- Step 6 cierra el stage y desbloquea el siguiente.

**Regla narrativa:** las muertes permanentes afectan la participación física en el mundo; los jugadores pueden seguir haciendo comentarios meta.

## Ampliación aditiva — negociación con Barthen

- El Step 2 suma una compra en lote opcional: una tirada social puede conseguir el precio rebajado mostrado antes de tirar. Fallar u omitirla conserva los precios normales y no impide ir a la taberna.
- `barthen_negociacion = exitosa | fallida | omitida` registra el intento único. `barthen_oferta_estado = pendiente | usada | rechazada | no_disponible` distingue una oferta de una compra efectuada; lote y cotizaciones se conservan al guardar.
- Solo un aventurero vivo puede negociar o comprar. El consejo de Papasito es meta, por lo que su jugador puede darlo aunque haya perdido su ficha.
- El descuento se consume una sola vez, no crea oro ni equipo sin pago y no se acumula con futuros descuentos de reputación. La tienda debe mostrar las cotizaciones; el guion no fija un porcentaje de balance ni implementa el comercio en el motor.
- Se conserva íntegro el intercambio aprobado sobre la PSP/monitor y el enojo de Papasito.
