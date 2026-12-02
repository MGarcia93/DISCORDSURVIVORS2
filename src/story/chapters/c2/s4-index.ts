// REVIEWED ANNOTATION from context/histories/chapter-02-phandalin/stage-04/LEEME.md
// Reviewed semantic cues must be authored on top of these exact source blocks.
import type { StoryDocument } from '../../storyContract.js';

const document = {
    "schemaVersion": 1,
    "id": "c2.s4.index",
    "kind": "stage-index",
    "title": "Discord Survivors 2 — Capítulo 2 / Stage 4: Glasstaff",
    "source": {
      "path": "context/histories/chapter-02-phandalin/stage-04/LEEME.md",
      "sha256": "47c75fdfa8337dfacc35ee00d5e252688addb01803504138a65ebabbfd329757",
      "lineCount": 19
    },
    "blocks": [
      {
        "id": "c2.s4.index.b0001",
        "kind": "heading",
        "startLine": 1,
        "lines": [
          "# Discord Survivors 2 — Capítulo 2 / Stage 4: Glasstaff"
        ]
      },
      {
        "id": "c2.s4.index.b0002",
        "kind": "blank",
        "startLine": 2,
        "lines": [
          ""
        ]
      },
      {
        "id": "c2.s4.index.b0003",
        "kind": "text",
        "startLine": 3,
        "lines": [
          "Seis steps en Markdown, en orden de ejecución:"
        ]
      },
      {
        "id": "c2.s4.index.b0004",
        "kind": "blank",
        "startLine": 4,
        "lines": [
          ""
        ]
      },
      {
        "id": "c2.s4.index.b0005",
        "kind": "text",
        "startLine": 5,
        "lines": [
          "1. El despacho del mago (evento + combate breve)"
        ]
      },
      {
        "id": "c2.s4.index.b0006",
        "kind": "text",
        "startLine": 6,
        "lines": [
          "2. Los últimos Redbrands (combate + diálogo de Tokio y escritorio de Tomy)"
        ]
      },
      {
        "id": "c2.s4.index.b0007",
        "kind": "text",
        "startLine": 7,
        "lines": [
          "3. La persecución de Glasstaff (evento con decisiones/tiradas)"
        ]
      },
      {
        "id": "c2.s4.index.b0008",
        "kind": "text",
        "startLine": 8,
        "lines": [
          "4. Glasstaff, el Mago de Cristal (jefe: captura, muerte o escape)"
        ]
      },
      {
        "id": "c2.s4.index.b0009",
        "kind": "text",
        "startLine": 9,
        "lines": [
          "5. Las consecuencias de Glasstaff (interrogatorios y regreso a Phandalin)"
        ]
      },
      {
        "id": "c2.s4.index.b0010",
        "kind": "text",
        "startLine": 10,
        "lines": [
          "6. El cierre de Phandalin (cierre de capítulo y transición a Capítulo 3)"
        ]
      },
      {
        "id": "c2.s4.index.b0011",
        "kind": "blank",
        "startLine": 11,
        "lines": [
          ""
        ]
      },
      {
        "id": "c2.s4.index.b0012",
        "kind": "text",
        "startLine": 12,
        "lines": [
          "**Correcciones integradas:**"
        ]
      },
      {
        "id": "c2.s4.index.b0013",
        "kind": "text",
        "startLine": 13,
        "lines": [
          "- En Step 2 se conserva íntegro el diálogo *editado* por el usuario sobre Tokio, el viaje a Japón y el escritorio de Tomy."
        ]
      },
      {
        "id": "c2.s4.index.b0014",
        "kind": "text",
        "startLine": 14,
        "lines": [
          "- En Step 5 la intimidación permite elegir a **Papafrita**, que le critica todas sus decisiones a Glasstaff, o a **Solago**, que se queja de lo que le hicieron en Discord Survivors. No se usan explicaciones de reglas de D&D como método de intimidación."
        ]
      },
      {
        "id": "c2.s4.index.b0015",
        "kind": "text",
        "startLine": 15,
        "lines": [
          "- Se conserva que solo Tomy trata a Maxi Blanco de **Don**, ocasionalmente y con respeto. Cuando se enoja lo llama Maxi; las respuestas rutinarias no necesitan repetir un vocativo."
        ]
      },
      {
        "id": "c2.s4.index.b0016",
        "kind": "text",
        "startLine": 16,
        "lines": [
          "- Los personajes muertos no participan físicamente en combate; sus jugadores pueden comentar como voz meta."
        ]
      },
      {
        "id": "c2.s4.index.b0017",
        "kind": "blank",
        "startLine": 17,
        "lines": [
          ""
        ]
      },
      {
        "id": "c2.s4.index.b0018",
        "kind": "dialogue",
        "expression": "neutral",
        "startLine": 18,
        "lines": [
          "**Notas de implementación:** Los efectos de persecución, la dificultad de tiradas, el botín y el balance son propuestas sujetas al sistema de juego. Las ramas marcadas `[CONDICIÓN]` son excluyentes según flags. El capítulo continúa si Glasstaff muere, escapa o es capturado."
        ],
        "speaker": {
          "id": "speaker.notas-de-implementacion",
          "label": "Notas de implementación"
        },
        "text": "Los efectos de persecución, la dificultad de tiradas, el botín y el balance son propuestas sujetas al sistema de juego. Las ramas marcadas `[CONDICIÓN]` son excluyentes según flags. El capítulo continúa si Glasstaff muere, escapa o es capturado."
      },
      {
        "id": "c2.s4.index.b0019",
        "kind": "blank",
        "startLine": 19,
        "lines": [
          ""
        ]
      }
    ],




    "cues": [],
    "issues": [
      { "id": "c2.s4.index.i.authoring-notes", "category": "decision", "description": "Stage 4 index is authoring metadata and proposed-outcome notes, not a playable step.", "sourceBlocks": ["c2.s4.index.b0001"] }
    ]
  
  } satisfies StoryDocument;

export default document;
