// On-demand catalog for c4. No module is imported at registration time.
import type { StoryLoader } from '../../storyCatalog.js';

export const loaders: Record<string, StoryLoader> = {
  'c4.s1.step1': () => import('./s1-step1.js'),
  'c4.s1.step2': () => import('./s1-step2.js'),
  'c4.s1.step3': () => import('./s1-step3.js'),
  'c4.s1.step4': () => import('./s1-step4.js'),
  'c4.s1.step5': () => import('./s1-step5.js'),
  'c4.s1.index': () => import('./s1-index.js'),
  'c4.s2.step1': () => import('./s2-step1.js'),
  'c4.s2.step2': () => import('./s2-step2.js'),
  'c4.s2.step3': () => import('./s2-step3.js'),
  'c4.s2.step4': () => import('./s2-step4.js'),
  'c4.s2.step5': () => import('./s2-step5.js'),
  'c4.s2.index': () => import('./s2-index.js'),
  'c4.s3.step1': () => import('./s3-step1.js'),
  'c4.s3.step2': () => import('./s3-step2.js'),
  'c4.s3.step3': () => import('./s3-step3.js'),
  'c4.s3.index': () => import('./s3-index.js'),
};

export const documents: ReadonlyArray<{ id: string; source: string; kind: string; stageId: string }> = [
  { id: 'c4.s1.step1', source: 'context/histories/chapter-04-wave-echo-cave/stage-01/01_step_1_el_campamento_de_los_rockseeker.md', kind: 'step', stageId: 'c4.s1' },
  { id: 'c4.s1.step2', source: 'context/histories/chapter-04-wave-echo-cave/stage-01/02_step_2_las_galerias_de_extraccion.md', kind: 'step', stageId: 'c4.s1' },
  { id: 'c4.s1.step3', source: 'context/histories/chapter-04-wave-echo-cave/stage-01/03_step_3_la_entrada_olvidada.md', kind: 'step', stageId: 'c4.s1' },
  { id: 'c4.s1.step4', source: 'context/histories/chapter-04-wave-echo-cave/stage-01/04_step_4_los_guardianes_olvidados.md', kind: 'step', stageId: 'c4.s1' },
  { id: 'c4.s1.step5', source: 'context/histories/chapter-04-wave-echo-cave/stage-01/05_step_5_los_registros_de_la_mina.md', kind: 'step', stageId: 'c4.s1' },
  { id: 'c4.s1.index', source: 'context/histories/chapter-04-wave-echo-cave/stage-01/README.md', kind: 'stage-index', stageId: 'c4.s1' },
  { id: 'c4.s2.step1', source: 'context/histories/chapter-04-wave-echo-cave/stage-02/Discord_Survivors_2_C4_Stage_2_Las_Profundidades_de_la_Mina/01_step_1_los_barracones_del_sur.md', kind: 'step', stageId: 'c4.s2' },
  { id: 'c4.s2.step2', source: 'context/histories/chapter-04-wave-echo-cave/stage-02/Discord_Survivors_2_C4_Stage_2_Las_Profundidades_de_la_Mina/02_step_2_los_barracones_del_norte.md', kind: 'step', stageId: 'c4.s2' },
  { id: 'c4.s2.step3', source: 'context/histories/chapter-04-wave-echo-cave/stage-02/Discord_Survivors_2_C4_Stage_2_Las_Profundidades_de_la_Mina/03_step_3_la_fundicion_maldita.md', kind: 'step', stageId: 'c4.s2' },
  { id: 'c4.s2.step4', source: 'context/histories/chapter-04-wave-echo-cave/stage-02/Discord_Survivors_2_C4_Stage_2_Las_Profundidades_de_la_Mina/04_step_4_el_ultimo_mago_de_la_mina.md', kind: 'step', stageId: 'c4.s2' },
  { id: 'c4.s2.step5', source: 'context/histories/chapter-04-wave-echo-cave/stage-02/Discord_Survivors_2_C4_Stage_2_Las_Profundidades_de_la_Mina/05_step_5_la_forja_de_los_hechizos.md', kind: 'step', stageId: 'c4.s2' },
  { id: 'c4.s2.index', source: 'context/histories/chapter-04-wave-echo-cave/stage-02/Discord_Survivors_2_C4_Stage_2_Las_Profundidades_de_la_Mina/README.md', kind: 'stage-index', stageId: 'c4.s2' },
  { id: 'c4.s3.step1', source: 'context/histories/chapter-04-wave-echo-cave/stage-03/01_step_1_el_prisionero_de_nezznar.md', kind: 'step', stageId: 'c4.s3' },
  { id: 'c4.s3.step2', source: 'context/histories/chapter-04-wave-echo-cave/stage-03/02_step_2_la_arana_negra.md', kind: 'step', stageId: 'c4.s3' },
  { id: 'c4.s3.step3', source: 'context/histories/chapter-04-wave-echo-cave/stage-03/03_step_3_el_fin_de_la_campana.md', kind: 'step', stageId: 'c4.s3' },
  { id: 'c4.s3.index', source: 'context/histories/chapter-04-wave-echo-cave/stage-03/README.md', kind: 'stage-index', stageId: 'c4.s3' },
];
