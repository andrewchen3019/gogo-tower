# Gogo Tower — Treasure of Doom

A playable Three.js first-person browser game built from the supplied Lion, bear soldier, Gogo, tower, and corridor references. All characters and the tower are actual procedural 3D meshes, with plush textures, fur geometry, facial details, equipment, and downloadable GLB exports in the model viewer.

## Play locally

Run `npm run dev` from this directory and open http://127.0.0.1:4173. A modern desktop browser with WebGL, a mouse, and a keyboard is recommended. Three.js is vendored in `dist/vendor`, so playing does not require an npm install. Fonts have local system fallbacks.

## Controls

- WASD / arrow keys: move; Shift: sprint
- Mouse: aim; left click / hold: fire
- R: reload (unlimited reserve ammunition)
- G: throw grenade (three per floor; additional pickups)
- Q: roar, stunning nearby enemies for four seconds
- E: use the unlocked elevator or steal the treasure
- Escape: pause

If a browser blocks pointer lock, drag to aim. Each floor saves a checkpoint in browser local storage. Returning to that floor restores health, ammunition, and grenades. The save is device/browser specific.

## Campaign and destruction

100 sequential floors across five visual zones. Each floor must be cleared before the elevator unlocks. Floor 100 contains Gogo, two guards, and the Treasure of Doom. Defeat all defenders and interact with the treasure to win.

Grenades and explosive barrels use radial damage falloff, dynamic flash lighting, layered flame and smoke, ballistic fragments, sparks, expanding blast rings, scorch/crack decals, and distance-based camera shake. Concrete barricades break into debris. Character hits expose stuffing and produce fabric particles; defeated enemies collapse. Walls retain visual impact damage, while the building shell remains structurally intact. This is an arcade simulation, not a full structural destruction solver. Floors are procedurally varied rather than 100 individually authored environments.

## Model viewer

Inspect Lion, a bear soldier, Gogo, and the 100-story exterior. Drag to rotate, scroll to zoom, toggle wireframe, or download each model as GLB, including embedded textures. Models are artistic 3D interpretations of the provided single-view references, not photogrammetry scans. Characters use articulated mesh groups for in-game animation; the exported models are static meshes, not skinned production rigs.

## Source

- `dist/models.js`: reusable character, weapon, treasure, and tower builders
- `dist/game.js`: world generation, campaign, controls, AI, audio, gallery, and combat
- `dist/effects.js`: particle simulation, blasts, impact marks, and debris
- `dist/rules.js`: progression, damage falloff, checkpoint validation
- `dist/index.html`, `dist/style.css`: menus and heads-up display
- `tests/rules.test.mjs`: meaningful progression and blast falloff checks

Run `npm run check` and `npm test` to validate syntax and gameplay rules. Third-party library license: `dist/vendor/LICENSE-three.txt`. Reference artwork remains the user's supplied material.
