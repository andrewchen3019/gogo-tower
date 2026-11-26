# Gogo Tower — Treasure of Doom

A playable Three.js first-person browser game built from the supplied Lion, bear soldier, Gogo, tower, and corridor references. All characters and the tower are procedural 3D meshes with plush textures, fur, facial details, equipment, and downloadable GLB exports in the model viewer.

## Play locally

Use Node.js 22.13 or newer. Run `npm run dev` from this directory and open http://127.0.0.1:4173. Use a desktop browser with WebGL, a mouse, and a keyboard. Three.js is vendored in `dist/vendor`, so playing does not require an npm install.

## Two-player co-op

Choose **Play co-op** and **Host as Lion**. Share the eight-character room code with a friend on the same server. They choose **Join as Mew Mew**. Keep the host tab open. Both players must reach the exit together. Press **E** near a downed partner to revive them. Co-op rooms use SQLite locally and a D1 binding named `DB` in the hosted Worker.

Press **F** to raise or lower your shield. It absorbs damage until its charge runs out and recharges when lowered. Open the backpack with **Tab** to buy up to three grenade payload upgrades for 60, 120, and 220 coins.

## Controls

- WASD / arrow keys: move; Shift: sprint
- Mouse: aim; left click / hold: fire
- R: reload from limited reserve ammunition
- E: open/close nearby doors or steal the treasure
- Space: jump (release and press again after landing)
- Tab: open/close backpack (pauses solo play)
- H: drink a stored potion (+45 health); G: throw a stored grenade
- M: expand the explored floor map; Escape: pause

If pointer lock is blocked, drag to aim. Walk over supplies to store them, including potions at full health. The backpack starts with 10 shared slots. One potion, one grenade, or a stack of up to 24 reserve rounds consumes a slot; coins and loaded rounds do not. Health, loaded ammunition, reserves, coins, and upgrades carry between floors without refilling. Potions are not spent at full health.

## Campaign, maze, and patrols

The campaign begins outside, 130 metres from the tower, with the complete tower silhouette in view. Get past guards at the fenced checkpoint and courtyard, then walk into the main entrance to reach floor 1. Concrete barriers, guard booths, parked vehicles, planters, lamps, and sweeping searchlights furnish the approach. Starting a new game includes this entry level; existing interior saves continue on their saved floor.

100 sequential floors span ten departments, with distinct seeded floor plans, room assignments, furniture orientation, finishes, and supply/patrol placements. Each floor has 30 connected rooms across a 48 × 40 metre footprint, plus a two-flight switchback stairwell. Every room has a different purpose within its floor: command center, training range, restroom, computer room, server room, armory, medical bay, cafeteria, kitchen, barracks, laundry, library, archive, workshop, power room, laboratory, briefing room, office, executive office, security control, communications, gym, lounge, storage, maintenance, lockers, conference room, dispatch, reception, and vault. Rooms contain corresponding 3D equipment and furnishings.

Double doors swing on side hinges, with handles, frames, and collision that follows each leaf. Every door connects real rooms. Every floor has a route from the entrance to the stairwell. Windows show the surrounding skyline and can shatter. Solid safety rails protect the stairs even when nearby walls are damaged. Walk onto the upper landing to enter the next floor automatically; no interaction key is needed.

New runs randomize the maze, squad count, squad positions, and supplies. Bears patrol together, animate their legs while moving, open doors, run toward sightings and gunfire, and use walkable wall breaches. Guards also patrol both stair flights and their landing. You can fight or evade patrols to reach the stairs. Floor 100 contains Gogo and the Treasure of Doom: defeat Gogo, then approach the treasure and press E.

A browser-local version-3 save retains the floor, layout seed, health, backpack, magazine, coins, upgrades, remaining pickups (including partial corpse drops), collected items, and defeated enemies. Older saves migrate automatically. Continue returns Lion to that floor's entrance; wall damage, opened doors, and patrol positions reset. Restarting a floor or continuing after defeat restores its complete entry loadout, coins, and upgrades with full health, so replaying a floor cannot duplicate rewards. Saves are specific to the browser/device.

## Coins, supplies, and upgrades

Collect coins in rooms and from defeated soldiers. Open the backpack with Tab to buy expanded capacity (+6 shared slots per level, up to 34), rifle power (+20% damage per level), armor (12% multiplicative damage reduction per level), and magazine extensions (+8 loaded rounds per level). The same menu sells ammunition, potions, and grenades. Purchases require enough coins and space; failed purchases spend nothing. Individual items or ammo stacks can be dropped to make room.

Lion begins with 24 loaded rounds and 72 in reserve. Reloading moves existing rounds into the magazine. Defeated bears leave 18–30 rounds and coins; upstairs drops remain on the appropriate landing. Full backpacks leave supplies on the ground, and partial ammo pickups retain their remaining quantity. Bears fire 3–5-round bursts at 0.115-second intervals, with faster projectiles and 9–14 damage per hit before armor.

## Outdoor imagery and audio

The outdoor approach includes genuine Landsat 7 satellite imagery of New York City (USGS EROS, September 8, 2002, via NASA Earth Observatory), mapped onto surrounding district terrain and a street-level briefing board. Detailed modeled streets, paving, crosswalks, drainage, trees, benches, and facade-textured buildings furnish the playable area. This is a fictional compound with real satellite terrain imagery, not a photogrammetric street-level reconstruction. See `dist/credits.html` for attribution and reuse sources.

Footsteps layer impact and scuff sounds, changing with floor material and sprinting. Wind plays outside and grows near shattered window panes, with stereo positioning and gusts. Six locally bundled synthetic voice lines cover bear search/response, sightings, flanking, hit reactions, and defeat; distance and direction affect volume and stereo position. Subtitles remain available when sound is muted. Pause and backpack screens silence ambience and ongoing speech. Sound can be toggled in the pause menu.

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
- `dist/exterior.js`, `dist/district.js`: fenced infiltration level, satellite terrain, detailed city scenery, and guard navigation
- `dist/field-audio.js`: surface foley, window wind, spatial dialogue, and subtitles
- `dist/movement.js`: jump physics, stair safety, and automatic floor progression
- `dist/voxels.js`: collision and damage math
- `dist/inventory.js`: inventory, consumption, and save validation
- `dist/effects.js`: particles, explosions, impact marks, and debris
- `dist/rules.js`: enemy difficulty, blast falloff, checkpoint validation
- `dist/index.html`, `dist/style.css`: menus, backpack, and heads-up display

Run `npm run check` and `npm test`. Regression checks cover connectivity for 300 layouts spanning all 100 floors, spawn variation, stair continuity, collision holes, doors, glass, inventory, and save validation. Local browser integration checks additionally exercised actual wall raycasts, grenade explosions, patrol movement/door opening, player stair traversal and floor transition, pickups, health use, and Gogo/treasure completion. Additional renovation checks cover 100 distinct floor plans, all 30 room purposes, jumps/landings, safe stair boundaries, outdoor saves, and walk-through exits. Browser checks exercised the complete approach-to-interior route, both stair flights, hinged doors and their damage, room-route clearance across ten departments, 13 soldiers pursuing through furnished rooms, and visible health-loss feedback with an active audio context. Economy checks additionally cover round conservation, shared stack capacity, atomic purchases, upgrade caps, save migration, and complete retry loadouts. Browser checks verified corpse loot, partial pickups, no ammo refills between floors, three-shot bursts, damage, all six decoded voice clips, and window-linked wind. These checks do not represent a manual playthrough of every floor.

Third-party library license: `dist/vendor/LICENSE-three.txt`. Reference artwork remains the user's supplied material.
