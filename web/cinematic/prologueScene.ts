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
    background: 'zomboid-base',
    size: [1600, 748],
    points: {
      'wide': [780, 470],
      'close': [960, 470],
      'negro': [760, 400],
      'solago': [640, 500],
      'papasito': [520, 540],
      'warrior': [620, 360],
      'papafrita': [500, 340],
      'jhony': [880, 460],
      'maxi': [1210, 470],
      'portal': [1030, 470],
      'ring-a': [900, 300],
      'ring-b': [780, 380],
      'ring-c': [700, 500],
      'ring-d': [800, 290],
      'ring-e': [700, 400],
      'ring-f': [900, 460],
      'vortex': [1030, 470],
    },
    actors: {
      negro: { character: 'negro', at: 'negro' },
      solago: { character: 'solago', at: 'solago' },
      papasito: { character: 'papasito', at: 'papasito' },
      warrior: { character: 'warrior', at: 'warrior' },
      jhony: { character: 'jhony', at: 'jhony' },
      papafrita: { character: 'papafrita', at: 'papafrita' },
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
      staging: 'advanceTowardPortal',
      lines: [
        { speaker: 'negro', expression: 'neutral', text: 'Bueno, ¿ahora sí nos vamos?' },
        { speaker: 'jhony', expression: 'neutral', text: 'Más vale, boludo. Ya estoy podrido de estar acá.' },
        { speaker: 'papafrita', expression: 'neutral', text: 'Igual nos quedaron un montón de cosas sin hacer.' },
        { speaker: 'jhony', expression: 'neutral', text: '¡NO EMPECÉS!' },
        { speaker: 'papasito', expression: 'neutral', text: 'Bueno, vamos, que ya es hora.' },
        { speaker: 'solago', expression: 'neutral', text: 'Dale, activá esa mierda.' },
        { speaker: 'maxi', expression: 'neutral', text: 'Ahí está. Crucen.' },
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
        { type: 'fade', to: 'black', duration: 1.4 },
      ],
    },
    { type: 'exit', actor: 'negro' },
    { type: 'exit', actor: 'solago' },
    { type: 'exit', actor: 'papasito' },
    { type: 'exit', actor: 'warrior' },
    { type: 'exit', actor: 'jhony' },
    { type: 'exit', actor: 'papafrita' },
    { type: 'fade', to: 'black', duration: 0.8 },
    { type: 'wait', duration: 0.4 },
  ],
};
