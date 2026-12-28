/**
 * Authored prologue scenes 2–4, transcribed from
 * `context/histories/prologo/02_un_mundo_diferente.md`,
 * `03_creacion_solago_y_warrior.md` and `04_skill_agente_ia.md`.
 * Stage directions are presentation; only spoken lines and system blocks play.
 */

export const ds2CastIds = ['negro', 'solago', 'papasito', 'warrior', 'jhony', 'papafrita', 'maxi', 'tomy'] as const;
export const ds2CastLabels: Readonly<Record<string, string>> = {
  negro: 'NEGRO',
  solago: 'SOLAGO',
  papasito: 'PAPASITO',
  warrior: 'WARRIOR',
  jhony: 'JHONY',
  papafrita: 'PAPAFRITA',
  maxi: 'MAXI BLANCO',
  tomy: 'TOMY',
};

export const ds2Characters = Object.fromEntries(ds2CastIds.map((id) =>
  [id, { name: ds2CastLabels[id], expressions: { neutral: true } }] as const));

const line = (speaker: string, text: string, id?: string) => ({ speaker, expression: 'neutral', text, id });
const beat = (...lines: ReturnType<typeof line>[]) => ({ type: 'dialogue', layout: 'stage', lines });

/** Scene 2 — they wake up in the unfinished D&D world, already transformed. */
export const prologueSceneTwo = {
  id: 'prologue.new-world',
  repeat: 'once',
  steps: [
    { type: 'fade', to: 'black', duration: 0 },
    { type: 'wait', duration: 0.8 },
    beat(line('tomy', 'Bueno... ahora sí.', 'dnd.dice')),
    { type: 'fade', to: 'clear', duration: 1.4 },
    { type: 'wait', duration: 0.4 },
    beat(
      line('negro', '...¿Qué mierda?', 'dnd.transformed'),
      line('negro', '¿POR QUÉ SOY UN PÁJARO?'),
      line('jhony', 'JAJAJAJA, ¡MIRÁ LO QUE SOS, BOLUDO!'),
      line('papafrita', 'Pará... ¿por qué soy tan enano?'),
      line('papasito', '¿Qué pasó acá?'),
      line('maxi', 'No me jodas...', 'dnd.inspect-maxi'),
      line('maxi', 'Este es el mundo que había dejado sin terminar.'),
    ),
    beat(
      line('tomy', 'Bueno, bienvenidos.', 'dnd.dm'),
      line('negro', '¿TOMI?'),
      line('tomy', '¿Qué hacen, muchachos?'),
      line('jhony', '¡LA CONCHA DE TU MADRE! ¿QUÉ HACÉS ACÁ?'),
      line('tomy', 'Y... estaba esperándolos.'),
      line('maxi', 'Pará, ¿vos tocaste mi mundo?'),
      line('tomy', 'Sí, estaba todo a medio hacer.'),
      line('maxi', 'Y bueno, por algo lo había dejado.'),
      line('tomy', 'Lo terminé yo.'),
      line('negro', 'Bueno, joya. ¿Y cómo volvemos?'),
      line('tomy', 'Primero vamos a terminar la campaña.'),
      line('negro', '¿Qué campaña?'),
      line('tomy', 'La de D&D, boludo. La que dejamos en la primera sesión.'),
      line('jhony', 'Noooo, otra vez esa mierda.'),
      line('negro', "Che, ¿y por qué no hiciste un juego de esos que avanzás y le pegás a todos y listo?"),
      line('tomy', "¿Un beat 'em up?"),
      line('negro', '¡ESO! ¡SI ME ENTENDISTE! ¡¿POR QUÉ NO LO HICISTE?! ¡Y PODRÍA SER MULTIJUGADOR!'),
      line('jhony', 'Y multijugador.'),
      line('tomy', '¡PORQUE YA PREPARÉ ESTO, PELOTUDOS!'),
      line('negro', 'Bueno, era una idea.'),
      line('tomy', '¡PAGUÉ 20 DÓLARES Y ME TOMÉ EL TIEMPO DE PREPARAR TODO PARA QUE DESPUÉS NO JUEGUEN!'),
      line('papafrita', 'JAJAJAJA.'),
      line('negro', 'Bueno, pero ya pasó, boludo.'),
      line('tomy', 'No, no pasó. Ahora estamos todos acá, así que la vamos a jugar.'),
      line('maxi', '¿O sea que agarraste el mundo que dejé tirado para hacernos jugar tu campaña?'),
      line('tomy', 'Sí.'),
      line('negro', 'La concha de tu madre.'),
      line('tomy', 'Bueno, arrancamos.'),
    ),
  ],
};

/** Scene 3A — the missing two are noticed; Maxi opens character creation. */
export const prologueSceneThreeA = {
  id: 'prologue.creation-a',
  repeat: 'once',
  steps: [
    beat(
      line('negro', 'Pará, pará.'),
      line('tomy', '¿Qué?'),
      line('negro', '¿Y Solago?'),
      line('papasito', '¿Y Warrior?'),
      line('jhony', '¿Dónde mierda están los otros dos?'),
      line('tomy', '¿Quiénes?'),
      line('negro', '¿Cómo que quiénes, boludo? ¡Solago y Warrior!'),
      line('tomy', 'Ah... No me acordaba de esos.'),
      line('papafrita', '¿Cómo te olvidaste de dos personas?'),
      line('tomy', '¡NO JUGARON LA CAMPAÑA!'),
      line('maxi', 'Pará, este mundo lo había hecho yo. Capaz todavía puedo agregar algo.'),
      line('tomy', '¿Qué vas a tocar?'),
      line('maxi', 'Los personajes que te olvidaste de poner.'),
    ),
    beat(
      line('maxi', 'Bueno, ¿qué le ponemos a Solago?', 'creation.open'),
      line('negro', 'Y... algo petiso, feo y dientudo, como esos murganeos.'),
      line('papafrita', 'Un goblin, entonces.'),
      line('jhony', 'JAJAJA, sí, boludo. Encima tiene los mismos dientes.'),
      line('maxi', 'Bueno, goblin. ¿Y de clase?'),
      line('jhony', 'Ponele algo tanque, así no se muere a los dos minutos.'),
      line('papafrita', 'Podría ser paladín. Tiene armadura, aguanta golpes y puede curar.'),
      line('jhony', 'Pará, ¿los paladines no son devotos de algún dios?'),
      line('papafrita', 'No necesariamente. Siguen un juramento sagrado.'),
      line('negro', 'Bueno, ¿y este a quién le juró obediencia?'),
      line('maxi', 'A la jermu.'),
      line('negro', 'JAJAJA, ¡LISTO, PONELE ESE!'),
      line('maxi', 'Goblin, paladín. Listo.'),
      line('tomy', '¿Y el juramento? ¿Qué estás poniendo?'),
      line('maxi', 'Devoción. Lo otro es el nombre que le van a decir ustedes.'),
      line('negro', 'Igual no va a entender ni qué botón apretar.'),
      line('maxi', 'Entonces está perfecto.'),
    ),
    beat(
      line('maxi', 'Bueno, falta Warrior. ¿Qué le ponemos?', 'creation.warrior'),
      line('negro', 'Guerrero.'),
      line('jhony', '¿Por qué?'),
      line('negro', 'Y... se llama Warrior, boludo.'),
      line('papafrita', 'No, pará. Nos falta alguien que cure.'),
      line('papasito', '¿Y un druida?'),
      line('negro', '¡JAJAJA, SÍ! ¡El druida de Bolivia!'),
      line('papasito', 'Es de Jujuy, boludo.'),
      line('negro', '¡JAJAJA, MIRÁ, SALTÓ EL PARAGUAYO A DEFENDER AL BOLIVIANO!'),
      line('papasito', 'Pero si es argentino, Negro.'),
      line('negro', 'Bueno, es lo mismo. Que tire poderes de la Pachamama.'),
      line('jhony', 'Y hongos, que de eso sabe bastante.'),
      line('papafrita', 'Encima existe el Círculo de las Esporas, que usa hongos para atacar. Pero si necesitamos que cure, nos conviene más otro círculo.'),
      line('negro', '¿Cómo que hay uno de hongos y no se lo vamos a poner?'),
      line('tomy', 'Bueno, pónganle el Círculo de las Esporas y hago que también cure.'),
      line('maxi', 'Listo, druida. ¿Especie?'),
      line('papafrita', 'Firbolg. Tiene afinidad con la naturaleza y puede volverse invisible.'),
      line('negro', 'Como cuando desaparece del Discord.'),
      line('maxi', 'Firbolg, druida, Esporas. Hecho.'),
      line('tomy', 'Me están haciendo mierda la campaña.'),
      line('maxi', 'Hubieras agregado a todos.'),
    ),
  ],
};

/** Scene 3B — Solago and Warrior appear; the party is complete. */
export const prologueSceneThreeB = {
  id: 'prologue.creation-b',
  repeat: 'once',
  steps: [
    beat(
      line('solago', '¿QUIÉN FUE EL HIJO DE PUTA QUE ME HIZO GOBLIN?', 'creation.solago-arrives'),
      line('negro', '¿Y qué querías ser, con esos dientes?'),
      line('solago', '¿Y ESTO QUÉ HACE?', 'creation.solago-button'),
      line('papafrita', 'Bueno, por lo menos funciona.', 'creation.solago-ability'),
    ),
    beat(
      line('warrior', '¿Qué onda, ura?', 'creation.warrior-arrives'),
      line('negro', 'Bueno, ya estamos todos.'),
      line('tomy', '¿Ahora sí podemos empezar?'),
      line('jhony', 'Dale, antes de que aparezca otro boludo.'),
      line('negro', "Che, Tomy. Antes de arrancar... ¿por qué no hiciste un juego de esos que avanzás y le pegás a un montón de tipos?"),
      line('tomy', "¿Un beat 'em up?"),
      line('negro', '¡ESO! ¡SI ME ENTENDISTE! ¡¿POR QUÉ NO LO HICISTE?! ¡Y PODRÍA SER MULTIJUGADOR!'),
      line('jhony', 'Y multijugador.'),
      line('tomy', '¡SE SIENTAN Y JUEGAN LA CAMPAÑA!'),
      line('negro', 'Bueno, bueno.'),
    ),
  ],
};

/** Scene 4 — Maxi reactivates the old skill; Tomy finally starts the campaign. */
export const prologueSceneFour = {
  id: 'prologue.agent',
  repeat: 'once',
  steps: [
    beat(
      line('tomy', 'Bueno, Don, ahora no me toques más el mundo, ¿dale?'),
      line('maxi', 'Está bien, está bien.'),
      line('maxi', 'Igual me quitaste todos los permisos.'),
      line('maxi', 'Pará... creo que esto todavía lo puedo tocar.'),
    ),
    {
      type: 'notice',
      id: 'agent.log',
      title: 'AGENTE DE IA',
      lines: [
        'Acceso al código del mundo: DENEGADO.',
        'Acceso a skills del agente: PERMITIDO.',
        'Skill encontrada: discord-survivors/SKILL.md',
        'Estado: INACTIVA.',
        'Reactivando skill...',
        'Skill activada correctamente.',
        'Recuperando contexto de Discord Survivors 1...',
        'Importando personalidades, anécdotas y referencias del servidor...',
        'Registrando personajes:',
        'Maxi Blanco — Autognomo / Warlock',
        'Programador original. Referencias: código, bugs, proyectos abandonados y modificaciones no autorizadas.',
        'Negro — Kenku / Rogue',
        'Referencias: otaku, waifus, vagancia, joystick roto y mínimo esfuerzo.',
        'Papafrita — Enano / Bárbaro',
        'Referencias: coleccionismo compulsivo, Monster Hunter, monólogos interminables y Boca Juniors.',
        'Jhony — Humano / Monje',
        'Referencias: alcohol, metal, Project Zomboid, guías y discusiones por cualquier boludez.',
        'Papasito — Aasimar / Bardo',
        'Referencias: Paraguay, albañilería, ventas sospechosas, Tomi y cariñosas.',
        'Solago — Goblin / Paladín',
        'Referencias: dientes, murganeo, Yorick, jermu y League of Legends.',
        'Warrior — Firbolg / Druida',
        'Referencias: Jujuy, Bolivia, hongos, humo y desapariciones del Discord.',
        'Analizando spells y cantrips de D&D...',
        'Renombrando conjuros según referencias, habilidades y anécdotas de Discord Survivors...',
        'Adaptando efectos visuales y descripciones...',
        'Conservando mecánicas de combate originales.',
        'Adaptando objetos y diálogos a las personalidades registradas...',
        'Queja registrada: ¿por qué no hiciste un juego de esos que avanzás y le pegás a todos?',
        "Traducción: reclamo por beat 'em up multijugador.",
        'Estado de la queja: pendiente.',
        'Contexto actualizado.',
        'Skill discord-survivors: ACTIVA.',
      ],
    },
    beat(
      line('tomy', 'Don, ¿qué estás tocando?'),
      line('maxi', 'Nada, activé una skill que ya tenía del otro juego.'),
      line('tomy', '¿Para qué?'),
      line('maxi', 'Para que use cosas nuestras en las habilidades, los objetos y los diálogos. Si no, va a ser un D&D genérico.'),
      line('tomy', 'Te dije que no tocaras más mi mundo.'),
      line('maxi', 'Y no lo toqué. Le cambié el contexto al agente.'),
      line('tomy', '...'),
      line('maxi', 'Bueno, seguí con tu campaña.'),
      line('tomy', 'La puta madre, Don...'),
    ),
    beat(
      line('tomy', 'Bueno, ¿ahora sí podemos arrancar?', 'campaign.departure'),
      line('negro', 'Hace como media hora que estamos acá, boludo.'),
      line('tomy', 'Bueno. Como les decía...'),
      line('tomy', 'Se encuentran en el camino hacia Phandalin...'),
    ),
  ],
};
