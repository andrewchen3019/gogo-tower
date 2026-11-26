# Gogo Tower — Treasure of Doom

A playable Three.js first-person browser game built from the supplied Lion, bear soldier, Gogo, tower, and corridor references. All characters and the tower are procedural 3D meshes with plush textures, fur, facial details, equipment, and downloadable GLB exports in the model viewer.

## Play locally

Run `npm run dev` from this directory and open http://127.0.0.1:4173. Use a desktop browser with WebGL, a mouse, and a keyboard. Three.js is vendored in `dist/vendor`, so playing does not require an npm install.

## Controls

- WASD / arrow keys: move; Shift: sprint
- Mouse: aim; left click / hold: fire
- R: reload (unlimited reserve ammunition)
- E: open/close nearby doors, enter the next floor at the upper stair landing, or steal the treasure
- Tab: open/close backpack (pauses the game)
- H: drink a stored potion (+45 health); G: throw a stored grenade
- Q: roar, stunning nearby enemies for four seconds
- M: expand the explored floor map; Escape: pause

If pointer lock is blocked, drag to aim. Walk over supplies to store them, including potions at full health. The backpack holds 12 potions and 12 grenades. Health and items carry between floors; ammunition reloads on entry. Potions are not spent at full health.

## Campaign, maze, and patrols

100 sequential floors across five visual zones. Each floor has 30 connected rooms across a 48 × 40 metre footprint, plus a two-flight switchback stairwell. Doors connect real rooms. Every floor has a route from the entrance to the stairwell. Exterior windows show the surrounding skyline and can shatter.

New runs randomize the maze, squad count, squad positions, and supplies. Bears patrol together, animate their legs while moving, open doors, run toward sightings and gunfire, and use walkable wall breaches. Guards also patrol both stair flights and their landing. You can fight or evade patrols to reach the stairs. Floor 100 contains Gogo and the Treasure of Doom: defeat Gogo, then approach the treasure and press E.

A browser-local save retains the floor, layout seed, health, backpack, collected items, and defeated enemies. Continue returns Lion to that floor's entrance; wall damage, opened doors, and patrol positions reset. Restarting a floor or continuing after defeat restores its entry supplies and full health. Saves are specific to the browser/device.

## Damage and effects

Walls and doors consist of damageable sections. Repeated bullets remove sections, and nearby explosions blast larger openings. Removed sections no longer block movement or bullets, and sufficiently large breaches become patrol routes. Glass panes shatter on impact; cover props and explosive barrels can break.

Explosions include radial damage falloff, cover attenuation, dynamic flash lighting, fire, smoke, ballistic fragments, sparks, expanding rings, scorch marks, and camera shake. Plush characters expose stuffing when hit and collapse when defeated. This is an arcade destruction simulation: ceilings, floor slabs, and the tower's supporting structure do not collapse. Floors are generated rather than individually authored.

## Model viewer

Inspect Lion, a bear soldier, Gogo, and the 100-story exterior. Drag to rotate, scroll to zoom, toggle wireframe, or download each model as GLB with embedded textures. Models interpret the supplied single-view references; they are not photogrammetry scans. Characters use articulated mesh groups for in-game animation; GLB exports are static meshes.

## Source and verification

- `dist/models.js`: character, weapon, treasure, and tower builders
- `dist/game.js`: campaign, controls, squad AI, inventory integration, audio, gallery, and combat
- `dist/world.js`: rooms, doors, windows, stairs, destructible geometry, lighting, and map
- `dist/layout.js`: seeded layout generation, navigation graph, and stair support heights
- `dist/voxels.js`: collision and damage math
- `dist/inventory.js`: inventory, consumption, and save validation
- `dist/effects.js`: particles, explosions, impact marks, and debris
- `dist/rules.js`: enemy difficulty, blast falloff, checkpoint validation
- `dist/index.html`, `dist/style.css`: menus, backpack, and heads-up display

Run `npm run check` and `npm test`. Regression checks cover connectivity for 300 layouts spanning all 100 floors, spawn variation, stair continuity, collision holes, doors, glass, inventory, and save validation. Local browser integration checks additionally exercised actual wall raycasts, grenade explosions, patrol movement/door opening, player stair traversal and floor transition, pickups, health use, and Gogo/treasure completion. These checks do not represent a manual playthrough of every floor.

Third-party library license: `dist/vendor/LICENSE-three.txt`. Reference artwork remains the user's supplied material.
