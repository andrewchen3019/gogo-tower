# Gogo Tower — Treasure of Doom

A playable Three.js first-person browser game built from the supplied Lion, bear soldier, Gogo, tower, and corridor references. All characters and the tower are procedural 3D meshes with plush textures, fur, facial details, equipment, and downloadable GLB exports in the model viewer.

## Play locally

Run `npm run dev` from this directory and open http://127.0.0.1:4173. Use a desktop browser with WebGL, a mouse, and a keyboard. Three.js is vendored in `dist/vendor`, so playing does not require an npm install.

## Controls

- WASD / arrow keys: move; Shift: sprint
- Mouse: aim; left click / hold: fire
- R: reload (unlimited reserve ammunition)
- E: open/close nearby doors or steal the treasure
- Space: jump (release and press again after landing)
- Tab: open/close backpack (pauses the game)
- H: drink a stored potion (+45 health); G: throw a stored grenade
- M: expand the explored floor map; Escape: pause

If pointer lock is blocked, drag to aim. Walk over supplies to store them, including potions at full health. The backpack holds 12 potions and 12 grenades. Health and items carry between floors; ammunition reloads on entry. Potions are not spent at full health.

## Campaign, maze, and patrols

The campaign begins outside, 130 metres from the tower, with the complete tower silhouette in view. Get past guards at the fenced checkpoint and courtyard, then walk into the main entrance to reach floor 1. Concrete barriers, guard booths, parked vehicles, planters, lamps, and sweeping searchlights furnish the approach. Starting a new game includes this entry level; existing interior saves continue on their saved floor.

100 sequential floors span ten departments, with distinct seeded floor plans, room assignments, furniture orientation, finishes, and supply/patrol placements. Each floor has 30 connected rooms across a 48 × 40 metre footprint, plus a two-flight switchback stairwell. Every room has a different purpose within its floor: command center, training range, restroom, computer room, server room, armory, medical bay, cafeteria, kitchen, barracks, laundry, library, archive, workshop, power room, laboratory, briefing room, office, executive office, security control, communications, gym, lounge, storage, maintenance, lockers, conference room, dispatch, reception, and vault. Rooms contain corresponding 3D equipment and furnishings.

Double doors swing on side hinges, with handles, frames, and collision that follows each leaf. Every door connects real rooms. Every floor has a route from the entrance to the stairwell. Windows show the surrounding skyline and can shatter. Solid safety rails protect the stairs even when nearby walls are damaged. Walk onto the upper landing to enter the next floor automatically; no interaction key is needed.

New runs randomize the maze, squad count, squad positions, and supplies. Bears patrol together, animate their legs while moving, open doors, run toward sightings and gunfire, and use walkable wall breaches. Guards also patrol both stair flights and their landing. You can fight or evade patrols to reach the stairs. Floor 100 contains Gogo and the Treasure of Doom: defeat Gogo, then approach the treasure and press E.

A browser-local save retains the floor, layout seed, health, backpack, collected items, and defeated enemies. Continue returns Lion to that floor's entrance; wall damage, opened doors, and patrol positions reset. Restarting a floor or continuing after defeat restores its entry supplies and full health. Saves are specific to the browser/device.

## Damage and effects

Walls and doors consist of damageable sections. Repeated bullets remove sections, and nearby explosions blast larger openings. Removed sections no longer block movement or bullets, and sufficiently large breaches become patrol routes. Glass panes shatter on impact; cover props and explosive barrels can break.

Lion’s hits immediately flash the screen red, show the health lost, and play a distinct impact sound. Space jumping has gravity, landing, ceiling collision, and protection against midair re-jumping. The roar ability has been removed.

Explosions include radial damage falloff, cover attenuation, dynamic flash lighting, fire, smoke, ballistic fragments, sparks, expanding rings, scorch marks, and camera shake. Plush characters expose stuffing when hit and collapse when defeated. This is an arcade destruction simulation: ceilings, floor slabs, and the tower's supporting structure do not collapse. Floors are generated rather than individually authored.

## Model viewer

Inspect Lion, a bear soldier, Gogo, and the 100-story exterior. Drag to rotate, scroll to zoom, toggle wireframe, or download each model as GLB with embedded textures. Models interpret the supplied single-view references; they are not photogrammetry scans. Characters use articulated mesh groups for in-game animation; GLB exports are static meshes.

## Source and verification

- `dist/models.js`: character, weapon, treasure, and tower builders
- `dist/game.js`: campaign, controls, squad AI, inventory integration, audio, gallery, and combat
- `dist/world.js`: rooms, doors, windows, stairs, destructible geometry, lighting, and map
- `dist/layout.js`: seeded layout generation, navigation graph, and stair support heights
- `dist/departments.js`, `dist/rooms.js`: floor themes and purpose-specific furniture
- `dist/exterior.js`: fenced outdoor infiltration level and guard navigation
- `dist/movement.js`: jump physics, stair safety, and automatic floor progression
- `dist/voxels.js`: collision and damage math
- `dist/inventory.js`: inventory, consumption, and save validation
- `dist/effects.js`: particles, explosions, impact marks, and debris
- `dist/rules.js`: enemy difficulty, blast falloff, checkpoint validation
- `dist/index.html`, `dist/style.css`: menus, backpack, and heads-up display

Run `npm run check` and `npm test`. Regression checks cover connectivity for 300 layouts spanning all 100 floors, spawn variation, stair continuity, collision holes, doors, glass, inventory, and save validation. Local browser integration checks additionally exercised actual wall raycasts, grenade explosions, patrol movement/door opening, player stair traversal and floor transition, pickups, health use, and Gogo/treasure completion. Additional renovation checks cover 100 distinct floor plans, all 30 room purposes, jumps/landings, safe stair boundaries, outdoor saves, and walk-through exits. Browser checks exercised the complete approach-to-interior route, both stair flights, hinged doors and their damage, room-route clearance across ten departments, 13 soldiers pursuing through furnished rooms, and visible health-loss feedback with an active audio context. These checks do not represent a manual playthrough of every floor.

Third-party library license: `dist/vendor/LICENSE-three.txt`. Reference artwork remains the user's supplied material.
