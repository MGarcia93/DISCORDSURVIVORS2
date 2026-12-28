/**
 * Authored scene 1 of the approved prologue, staged with the first game's
 * movement language. Every spoken line and system block preserves
 * `context/histories/prologo/01_portal_de_salida.md`; italic directions become
 * camera, movement and prop steps instead of narration.
 */
export const prologueSceneOne = {
  id: 'prologue.portal-exit',
  repeat: 'once',
  stage: {
    background: 'creator-desk',
    size: [2288, 748],
    points: {
      'wide': [1400, 450],
      'close': [1300, 450],
      'negro': [1300, 420],
      'solago': [1380, 520],
      'papasito': [1140, 540],
      'warrior': [1200, 440],
      'papafrita': [1080, 380],
      'jhony': [1470, 480],
      'maxi': [1690, 460],
      'portal': [1020, 500],
      'ring-a': [940, 380],
      'ring-b': [920, 460],
      'ring-c': [900, 540],
      'ring-d': [960, 340],
      'ring-e': [880, 440],
      'ring-f': [980, 490],
      'vortex': [1020, 500],
    },
    actors: {
      negro: { character: 'negro', at: 'negro' },
      solago: { character: 'solago', at: 'solago' },
      papasito: { character: 'papasito', at: 'papasito' },
      warrior: { character: 'warrior', at: 'warrior' },
      jhony: { character: 'jhony', at: 'jhony' },
      papafrita: { character: 'papafrita', at: 'papafrita', outfit: 'casual' },
      maxi: { character: 'maxi', at: 'maxi' },
    },
    props: {
      portal: { at: 'portal', state: 'open' },
    },
  },
  steps: [
    { type: 'camera', to: 'wide', zoom: 1, duration: 0.6 },
    {
      type: 'dialogue',
      layout: 'stage',
      lines: [
        { speaker: 'negro', expression: 'neutral', text: 'Bueno, ¿ahora sí nos vamos?' },
        { speaker: 'jhony', expression: 'neutral', text: 'Más vale, boludo. Ya estoy podrido de estar acá.' },
        { speaker: 'papafrita', expression: 'neutral', text: 'Igual nos quedaron un montón de cosas sin hacer.' },
        { speaker: 'jhony', expression: 'neutral', text: '¡NO EMPECÉS!' },
        { speaker: 'papasito', expression: 'neutral', text: 'Bueno, vamos, que ya es hora.' },
        { speaker: 'solago', expression: 'neutral', text: 'Dale, activá esa mierda.' },
        { speaker: 'maxi', expression: 'neutral', text: 'Ahí está. Crucen.' },
        { speaker: 'negro', expression: 'neutral', text: 'Che, Maxi. ¿Por qué no hiciste un juego de esos que avanzás y le pegás a un montón de tipos que te salen al cruce?' },
        { speaker: 'maxi', expression: 'neutral', text: '¿Un beat \'em up?' },
        { speaker: 'negro', expression: 'neutral', text: '¡ESO! ¡SI ME ENTENDISTE! ¡¿POR QUÉ NO LO HICISTE?! ¡Y PODRÍA SER MULTIJUGADOR!' },
        { speaker: 'jhony', expression: 'neutral', text: 'Y multijugador.' },
        { speaker: 'maxi', expression: 'neutral', text: 'Crucen el portal, pelotudos.' },
        { speaker: 'negro', expression: 'neutral', text: 'Estaba preguntando nomás.' },
      ],
    },
    {
      type: 'parallel',
      steps: [
        { type: 'move', actor: 'negro', to: 'ring-a', duration: 1.4 },
        { type: 'move', actor: 'solago', to: 'ring-b', duration: 1.4 },
        { type: 'move', actor: 'papasito', to: 'ring-d', duration: 1.4 },
        { type: 'move', actor: 'warrior', to: 'ring-e', duration: 1.4 },
        { type: 'move', actor: 'papafrita', to: 'ring-c', duration: 1.4 },
        { type: 'move', actor: 'jhony', to: 'ring-f', duration: 1.4 },
        { type: 'camera', to: 'close', zoom: 1, duration: 1.4 },
      ],
    },
    {
      type: 'notice',
      title: 'SISTEMA',
      lines: [
        'Verificando integrantes del servidor...',
        'Error: integrante faltante.',
        'Regreso al Discord cancelado.',
      ],
    },
    {
      type: 'dialogue',
      layout: 'stage',
      lines: [
        { speaker: 'negro', expression: 'neutral', text: '¿QUÉ?' },
        { speaker: 'jhony', expression: 'neutral', text: '¿QUIÉN FALTA AHORA, LA CONCHA DE SU MADRE?' },
        { speaker: 'papafrita', expression: 'neutral', text: 'Pero si estamos todos.' },
        { speaker: 'maxi', expression: 'neutral', text: 'Pará. ¿Cómo que falta uno?' },
      ],
    },
    {
      type: 'notice',
      title: 'SISTEMA',
      lines: [
        'Integrante localizado.',
        'Destino: Mundo D&D.',
        'Iniciando traslado...',
      ],
    },
    {
      type: 'dialogue',
      layout: 'stage',
      lines: [
        { speaker: 'maxi', expression: 'neutral', text: '¿D&D? Pero si ese mundo ni lo terminé.' },
        { speaker: 'negro', expression: 'neutral', text: '¿OTRO MUNDO MÁS, BOLUDO?' },
        { speaker: 'maxi', expression: 'neutral',
          text: 'Pará, pará. ¿Quién mierda está ahí? Si cuando hice ese mundo Tomi ni estaba en el Discord.' },
      ],
    },
    {
      type: 'notice',
      title: 'SISTEMA',
      lines: [
        'Integrante identificado: Tomi.',
        'Registro de conexión encontrado.',
        'El integrante se encontraba en el servidor durante los eventos anteriores.',
      ],
    },
    {
      type: 'dialogue',
      layout: 'stage',
      lines: [
        { speaker: 'maxi', expression: 'neutral', text: '¿QUÉ? ¿TOMI ESTABA EN EL DISCORD?' },
        { speaker: 'negro', expression: 'neutral', text: '¿Y nadie se dio cuenta?' },
        { speaker: 'jhony', expression: 'neutral', text: 'JAJAJA, ¿CÓMO MIERDA NO LO VIMOS?' },
      ],
    },
    {
      type: 'notice',
      title: 'SISTEMA',
      lines: [
        'Redirigiendo integrantes.',
        'Destino: Dungeons & Dragons.',
      ],
    },
    {
      type: 'dialogue',
      layout: 'stage',
      lines: [
        { speaker: 'maxi', expression: 'neutral', text: 'No, pará, ¡NO ENTREN A ESE MUNDO!' },
      ],
    },
    { type: 'prop', prop: 'portal', state: 'redirect' },
    { type: 'flash', at: 'portal', duration: 0.25 },
    {
      type: 'dialogue',
      layout: 'stage',
      lines: [
        { speaker: 'negro', expression: 'neutral', text: '¡MAXI, LA CONCHA DE TU MADREEEE!' },
      ],
    },
    {
      type: 'parallel',
      steps: [
        { type: 'camera', to: 'portal', zoom: 1.55, duration: 1.6 },
        { type: 'move', actor: 'negro', to: 'vortex', duration: 1.4 },
        { type: 'move', actor: 'solago', to: 'vortex', duration: 1.4 },
        { type: 'move', actor: 'papasito', to: 'vortex', duration: 1.4 },
        { type: 'move', actor: 'warrior', to: 'vortex', duration: 1.4 },
        { type: 'move', actor: 'papafrita', to: 'vortex', duration: 1.4 },
        { type: 'move', actor: 'jhony', to: 'vortex', duration: 1.4 },
        { type: 'move', actor: 'maxi', to: 'vortex', duration: 1.4 },
        { type: 'fade', to: 'black', duration: 1.4 },
      ],
    },
    { type: 'exit', actor: 'negro' },
    { type: 'exit', actor: 'solago' },
    { type: 'exit', actor: 'papasito' },
    { type: 'exit', actor: 'warrior' },
    { type: 'exit', actor: 'jhony' },
    { type: 'exit', actor: 'papafrita' },
    { type: 'exit', actor: 'maxi' },
    { type: 'fade', to: 'black', duration: 0.8 },
    { type: 'wait', duration: 0.4 },
  ],
};
