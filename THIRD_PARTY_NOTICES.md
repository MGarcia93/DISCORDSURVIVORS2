# Third-party notices

## RPG Maker MV corescript

The rating-band and weighted action-selection logic in
`src/combat/chooseEnemyAbility.ts` is adapted from `selectAction` and
`selectAllActions` in `js/rpg_objects/Game_Enemy.js`.

Source: https://github.com/rpgtkoolmv/corescript/blob/d293b784f6c9d660c7e352d67107d7ac704f0366/js/rpg_objects/Game_Enemy.js

License at that revision: https://github.com/rpgtkoolmv/corescript/blob/d293b784f6c9d660c7e352d67107d7ac704f0366/LICENSE

Adaptations: TypeScript types, explicit seeded rejection sampling instead of
`Math.randomInt`, existing ability-use validation, and local HP/state predicates.
No RPG Maker engine globals, assets, damage formulas or additional dependencies
are included. This notice covers the adapted code, not RPG Maker assets or D&D
material, and does not assign a license to the rest of this project.

### MIT License

Copyright (c) 2017 rpgtkoolmv

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Yuka — design reference

The evaluator-plus-arbitration structure in `src/combat/planEnemyTurn.ts` is
inspired by Yuka's `GoalEvaluator` and `Think` classes.

Source: https://github.com/Mugen87/yuka/blob/0.7.8/src/goal/Think.js

License at that revision: MIT

Adaptations: no Yuka runtime dependency or copied implementation. This project
supplies its own legal-plan enumeration, integer scoring, seeded tie-breaking,
domain state and snapshot persistence. Yuka's entity UUID serialization,
navigation mesh and steering systems are not used.
