# Sistema de audio

Reproducción de música, ambiente y efectos con buses de volumen independientes. El set principal ya está publicado; un ID sin archivo o fuera del catálogo queda en silencio sin romper el juego.

## Set principal

| ID | Rol | Uso |
| --- | --- | --- |
| `menu-theme` | music | Menú principal. |
| `battle-theme` | music | Combate táctico. |
| `chapter-1-theme` | music | Escenas del capítulo 1. |
| `chapter-2-theme` | music | Capítulo 2. |
| `chapter-3-theme` | music | Capítulo 3. |
| `chapter-4-theme` | music | Capítulo 4. |
| `boss-theme` | music | Pasos de tipo `boss`. |
| `rest-theme` | music | Pantalla de descanso. |
| `prologue-theme` | music | Prólogo cinemático. |
| `amb-bird-*`, `amb-cricket-*`, `amb-leaves-a` | ambience | Paleta del camino y la patrulla. |
| `amb-drip-*` | ambience | Paleta de la cueva de Cragmaw. |
| `sfx-swing`, `sfx-bow`, `sfx-spell`, `sfx-fist`, `sfx-bite`, `sfx-claw` | effect | Lanzamiento según el arma o la criatura. |
| `sfx-hit`, `sfx-miss` | effect | Impacto y fallo de cualquier ataque. |
| `sfx-heal` | effect | Habilidades de curación. |
| `ui-confirm`, `ui-cancel`, `ui-open`, `ui-error` | ui | Interfaz global. |

El ambiente **no es una pista**: es un programador de eventos. El mapa declara una paleta (`ambience`, lista de IDs) y el runtime reproduce un evento, queda en silencio y dispara el siguiente tras un intervalo aleatorio de 3,5 a 11 s, sin repetir el mismo dos veces seguidas. Al cerrar el combate se detiene.

La música se entrega como MP3 en loop con la costura cruzada; los efectos son WAV cortos para que empiecen sin relleno del codificador.

Los archivos viven en `web/assets/audio/{music,ambience,sfx}`. La música y los efectos se regeneran con `scripts/generate-audio.py`; los eventos de ambiente con `scripts/generate-ambience.py` (nueve one-shots de 0,2 a 1,4 s, 140 KB en total).

## Capas

| Nivel | Campo | Qué declara |
| --- | --- | --- |
| Global del juego | `web/audio/gameAudio.ts` | Música de menú y sonidos de interfaz/HUD. |
| Habilidad | `abilities.json` → `audio` | `cast`, `hit`, `miss`; las 82 habilidades lo declaran. |
| Escenario de combate | mapa → `ambience` | Paleta de eventos del lugar; se programan sobre silencio. |
| Historia | capítulo → `music`, etapa → `music` | Pista narrativa; la etapa puede sobrescribir la del capítulo. |
| Catálogo | `web/audio/catalogData.ts` | ID → archivo, rol, loop y ganancia. |

Los pasos de historia no llevan música: cambiar de pista en cada línea corta el tema. El combate usa `boss-theme` en pasos `boss` y `battle-theme` en el resto; el descanso usa `rest-theme`. El prólogo cinemático usa `prologue-theme` y al terminar vuelve al tema del capítulo. Si un capítulo no declara `music`, `web/app/chapterMusic.ts` aporta el tema por ID.

## Volumen

Cuatro buses persistidos en `localStorage` bajo `ds2.audio.settings`:

- `master` escala a los otros tres.
- `music`, `ambience` y `effects` son independientes.
- Los sonidos de interfaz pasan por `effects`.

Ganancia efectiva de un bus: `master × bus`. Se configura desde **Audio settings** en el menú principal.

## Reglas de referencia

- Un ID declarado en contenido debe existir en el catálogo o la validación falla con la ruta JSON exacta (`abilities[0].audio.cast`, `$.chapters[0].music`).
- Los IDs de audio son kebab-case en minúsculas, igual que los IDs de contenido.
- En ejecución, un ID no configurado queda en silencio y se registra; un archivo que existe pero no carga emite un aviso único.
- Pedir la pista que ya suena no la reinicia.
- El cambio de música usa un fundido corto; los loops se entregan ya cerrados.
- Los efectos tienen un límite de voces simultáneas; la más antigua se descarta.

## Añadir sonidos

1. Copiar el archivo a `web/assets/audio/…`.
2. Agregar su entrada al catálogo (`web/audio/catalogData.ts`) con un ID kebab-case.
3. Referenciar ese ID desde la habilidad, el mapa o el capítulo correspondiente.

Validación: el contenido publicado (habilidades, mapas y capítulos) se valida contra el catálogo al cargarse. La decodificación de partidas guardadas solo comprueba la forma del ID, para que renombrar un sonido nunca bloquee una partida.

## Verificación

```sh
npm test
npm run typecheck
npm run typecheck:web
npm run test:browser -- tests/browser/audioSettings.e2e.ts
```
