# Gogo Tower — Treasure of Doom

A playable Three.js first-person browser game built from the supplied Lion, bear soldier, Gogo, tower, and corridor references. All characters and the tower are procedural 3D meshes with plush textures, fur, facial details, equipment, and downloadable GLB exports in the model viewer.

## Play locally

Use Node.js 22.13 or newer. Run `npm run dev` from this directory and open http://127.0.0.1:4173. Use a desktop browser with WebGL, a mouse, and a keyboard. Three.js is vendored in `dist/vendor`, so playing does not require an npm install.

## Two-player co-op

Choose **Play co-op** and **Host as Lion** to get an eight-character room code and an invite link. Your friend opens the game anywhere, chooses **Join as Mew Mew** and enters the code (or just opens the invite link). Lion starts the mission once both players are in the room. Both players must reach the exit, stairs or elevator together. Press **E** near a downed partner to revive them.

Co-op is peer-to-peer: the two browsers connect directly over WebRTC (bundled PeerJS, `dist/vendor/peerjs.min.js`). The public PeerJS broker exchanges only the connection handshake, so co-op needs no game server or database. It works the same on Vercel, any static host, or `npm run dev`. The host's browser runs the world and the guest sends commands to it, so keep the host's tab open. PeerJS's public STUN/TURN servers handle most home and mobile networks; very locked-down networks may block peer-to-peer connections.

For local testing you can point the game at a self-hosted PeerJS server with `?peerserver=host:port`. Add `?relay` to use the original HTTP relay instead (`npm run dev`, or the Cloudflare Worker with a D1 binding named `DB`).

## Deploying on Vercel

The repository includes `vercel.json`: no install or build step, and `dist/` is served as a static site. Import the repository into Vercel and deploy with the default settings. If the project has a custom build command or output directory set in its settings, clear them so `vercel.json` takes effect. Single player and co-op both work on Vercel.

## Controls

- WASD / arrow keys: move; Shift: sprint
- Mouse: aim; left click / hold: fire; right click: sniper scope
- 1–5, mouse wheel or Q: switch weapons
- R: reload from limited reserve ammunition
- E: open/close nearby doors, steal the treasure, or get into / out of a car in Gogo City
- Driving: W/S gas and brake (reverse when stopped), A/D steer, Space handbrake, H (hold) horn. Steering is speed-sensitive: a quick tap is a small correction, and holding the key turns harder at low speed than on the open road
- Space: jump (release and press again after landing)
- C (hold): duck. Ducking Lion is 0.85 m tall: he fits through low wall breaches and under desks, tables and workbenches, where tabletops block incoming fire. Bears notice a ducking Lion from closer. He stands up again only where there is headroom.
- Tab: open/close backpack (pauses solo play)
- Healing is automatic: a stored potion (+45 health) is drunk as soon as your health is 55 or less, so none is wasted. H still drinks one by hand. G: throw a stored grenade
- M: enlarge the bear map; Escape: pause

If pointer lock is blocked, drag to aim. Walk over supplies to store them, including potions at full health. The backpack starts with 16 shared slots. One potion, one grenade, or a stack of up to 24 reserve rounds consumes a slot; coins and loaded rounds do not. Health, loaded ammunition, reserves, coins, and upgrades carry between floors without refilling. Potions are not spent at full health.

## Phones and tablets

The game plays on touch screens in landscape (a full-screen prompt asks you to turn the phone sideways). Starting a game goes full screen.

- **Move and turn:** drag anywhere on the left side; the stick appears under your thumb. Push up to walk (to the edge to sprint), down to back up, and sideways to turn.
- **Look:** drag anywhere on the right side. Holding FIRE also lets you drag to aim while shooting.
- **Buttons:** FIRE, JUMP, DUCK, RELOAD, USE (doors, cars, elevator; it lights up when something is in reach), SWAP weapon, SCOPE (sniper only), GRENADE and SHIELD.
- **Driving:** the stick is an analog steering wheel (push up to drive too), with GAS and BRAKE pedals (hold BRAKE to reverse), DRIFT (handbrake), HORN and EXIT.
- **Menus:** the radar sits in the top-left corner, away from the buttons; it shrinks automatically on short screens so it never covers a control, and a tap enlarges it over the left half of the screen. PACK and PAUSE are in the top corner, menus scroll on short screens, and the pause screen lists the touch controls.
- **Performance:** phones start on the Low graphics preset (changeable in the pause menu). They also render at a lower resolution, draw fewer city blocks into the fog, and keep fewer pedestrians.

## Choosing your way in

The campaign opens on a Gogo City sidewalk. Juniper, Lion's handler, radios in: the base gate cannot be walked through. She points to four contacts, each starred on the radar and marked by a column of light over their shop. She also wires 80 coins, enough for one paid deal or two cheaper ones. Shop stashes and bears supply more. Walk up to a contact and press E (USE on touch) to talk. Every deal changes how the base plays:

- **The Disguise** (Velvet, a clothing boutique): buy a bear uniform for 60 coins, or grab it and run (two wanted stars). Bears take you for one of their own beyond arm's length, and greet you as you pass. Up close they grow suspicious, and a meter on screen shows it. Firing, or being wanted, gives you away. The uniform holds into the tower until it is blown.
- **The Supply Truck** (Bramble, a garage): free. Drive Bramble's white laundry van to the gate with no damage and no stars, and the guards wave you through. Nobody looks inside while you drive it around the base. Bramble hid ammo and grenades under the laundry.
- **The Blueprints** (Hazel, a bookshop): 40 coins. Every bear inside the base shows on your radar. Stand at a generator and press E to pull its fuses by paw: it takes a few seconds and must go unseen, and it shuts the generator down without a blast. The blueprints also map floors 1 to 5 of the tower.
- **The False Alarm** (Pickles, the bear precinct's dispatcher): 30 coins. When you near the gate, Pickles radios in a fake robbery, and the patrols nearest the gate run off across town for three minutes. Stay out of sight while they pass.

Going in wanted, or being seen at the gate, puts the whole base on lockdown. Slipping in unseen keeps it quiet. Killing a contact closes that way in for good. Ordinary shopkeepers share gossip that points toward the contacts. Entering the tower shows "the story so far", and the end screen recaps the way you chose.

## Gogo City

The military base sits in the middle of Gogo City, a street grid about 860 m by 950 m. The city and its contents are generated from a fixed seed:

- **Buildings:** about 250, every one different. There are 12 facade styles (brick, stucco, glass curtain wall, stone, art deco, brownstone and more). Each building has its own tint, height (1–20 storeys) and setback, and a random mix of balconies, fire escapes, cornices, columns, water towers, rooftop gardens, AC units, antennas and billboards.
- **Shops and interiors:** every building has a named storefront with an awning and sign, a door and a furnished ground floor, across 17 shop types: café, bakery, bookshop, pharmacy, bank, arcade, toy store, boutique, gym, diner, market, laundromat, hotel, offices, garage, apartments and music. There is also one Bear Patrol Precinct downtown. A shopkeeper waits inside, and each shop keeps a small stash of coins or supplies, larger at the bank, pharmacy, precinct and garage. Interiors are built as you approach and removed behind you, so the whole city stays light.
- **Streets:** crosswalks, trees, lamps, benches, hydrants and bins line the streets, and parks have fountains and gazebos.
- **Pedestrians:** plush bunnies, cats, dogs, mice, pandas and foxes in everyday clothes walk the sidewalks and cross at corners. They notice you as you approach: they turn and greet you, ask for personal space if you crowd them, yell at you for sprinting past, and back away from a wanted lion. They put their hands up when you aim at them, and scream and scatter from gunfire, explosions and speeding cars. They step out of the road a moment too late if you drive at them.
- **Bumping into people:** walking into someone shoves them aside and slows you down ("Excuse you!"). Sprinting into them, or a charging bear, knocks them flat on their back. They lie there a moment, get up, turn to face you and complain ("Hey! Watch where you are going!"), and bystanders react. Pedestrians also keep their own space in a crowd.
- **Voices:** every character speaks real English. A speech synthesizer (`dist/voice.js`) turns each line into phonemes using the CMU Pronouncing Dictionary, then renders them with natural durations and intonation. Questions rise and exclamations are louder, and a Klatt-style formant voice gives each species its own pitch, vocal-tract size and breathiness; bears are deep and Gogo is deeper and slower. Lines render in a Web Worker and play through HRTF spatial audio. They are muffled through walls, duller with distance and carry a soft street reverb, and captions only appear when you can hear them. Bears also hear you close by through cover or a wall: running carries, and ducking is almost silent.
- **Car sounds:** the engine is synthesized from four-cylinder firing pulses through a five-speed gearbox, so revs climb in each gear and dip with a bark on every upshift. Throttle opens up the exhaust tone. You also hear tyre roar that rises with speed, tyre squeal in handbrake turns, hard cornering and hard braking, the starter cranking, and door clunks. Horns are a dual-tone blare (pitch depends on the car's size). Crashes layer a body thump, crumpling sheet metal, rattling debris and, for big hits, breaking glass. There are also car alarms, a thud when a car hits someone, and engines on nearby traffic, whose drivers honk when you block them.
- **Cars:** traffic drives in the right-hand lane, turns at junctions and brakes for people. Parked cars line the kerbs in six types: sedan, hatchback, coupé, taxi, van and pickup. Press E to steal a parked car (half of them have alarms) or carjack one from traffic (the driver flees and calls the bears). Cars crash, take damage from bullets and blasts, catch fire and explode, and they are cover from bear gunfire.
- **Wanted level:** crimes raise a wanted level of up to five stars: shooting near people, hurting or running over pedestrians, carjacking, setting off car alarms, and being spotted by a city patrol. While you are wanted, bear chase squads keep arriving from the streets around you and converge on your position, bigger and faster at higher levels. Stay out of sight to lose them; the stars fade away.
- **Bear patrols:** twelve bear patrols walk the city streets. One navigation graph links the base and the city, so any squad can chase you from the base out through the gate and into any street or shop.
- **Radar:** the bear radar shows city blocks, buildings (labelled up close), cars and your wanted level. M shows the whole city.

## Campaign, floor plans, and patrols

Tower floors are carved into fewer, larger rooms, averaging about 90 m², with no 4 m closets, and they are furnished more sparsely so there is room to move and fight. Each floor still has at least a dozen room purposes on almost every plan.


The campaign begins on a sidewalk in **Gogo City**, on the avenue south of the Gogo Tower military base. The base is a walled compound about 300 m across, with the tower at its centre and watchtowers on the walls. Its districts are: the main gate checkpoint, barracks, training yard, armory bunker, field hospital, supply warehouse, motor pool, parade ground, gun emplacements, west power station, radar station, tower plaza, communications, headquarters, helipad and fuel depot. Nine buildings are enterable, with real doors, destructible walls, windows and furniture: two barracks, the armory, field hospital, warehouse, garage, radar control, headquarters and communications. They hold supplies: an SMG crate, ammunition, potions, armor, grenades and coins. Every building has a stash of coins and a health potion, every district yard has a potion (several also have armor), and coin piles line the base roads: about 900 coins, 27 potions and 7 armor vests in all. Bear squads patrol each district along the base roads and into the buildings. Sentries hold four watchtowers, searchlights sweep the grounds, and an alarm siren sounds from the loudspeakers while any squad is on alert.

The tower's blast doors stay sealed until you destroy the base's **three power generators**: at the west power station, the radar station and the fuel depot. Shoot them, blow them up or burn them down. Each one explodes and alerts the base. With all three down, the blast doors open and you can walk into the floor 1 lobby. Destroyed generators are saved. The bear map shows the whole base, the generators and the district names (press M).

Each floor is generated on a 4 m grid from one of eight plan archetypes: central spine, ring, comb, crossing corridors, atrium, open plan, double corridor and zigzag. Consecutive floors never share an archetype. Corridors run through each plan with many doors and archways. Rooms come in many sizes: one-cell closets, long galleries, L- and T-shaped spaces, and large halls. Each room gets a purpose suited to its size, with department favourites taking the largest spaces. There are 35 room purposes plus corridors, and each is furnished from its own recipe of solid furniture: desks, cubicles, bunks, server racks, lab benches, auditorium seats, fountains and more. Every piece of furniture blocks movement, bullets and line of sight. Furniture is placed so that every doorway and room stays reachable.

Floors are joined by stair towers outside the facade. The tower you climb on floor N is the same tower you arrive in on floor N+1. Past the switchback landing, the game swaps in the next floor around you, in identical stair geometry, keeping your position, view and momentum. Bears and loot on the stairs come with you. Open the stair door at the top and walk out onto the new floor. The stairwell below seals behind you. Each floor's arrival and departure towers are on different sides of the building, so you always cross the floor to keep climbing.

Bears react to gunfire and explosions. Every shot and blast is heard by squads within its loudness (the sniper loudest, the flamethrower quietest), with walls muffling it, and they move in to investigate. A bear that is hit, or that a bullet passes close to, knows where the shot came from: it calls out that it is taking fire, its squad converges on the shooter, and they return fire out to 64 m indoors and 120 m outdoors. Bears are less accurate at range. Defeated bears fall wherever there is open floor, never through walls or off a watchtower, and living bears keep their arms and rifles out of walls.

New runs randomize the plan details, squads and supplies. Bears patrol in squads with A* navigation around furniture, open doors, chase sightings and gunfire, and use walkable wall breaches. A squad guards each departure stairwell. Floor 100 has a secure vault with Gogo and the Treasure of Doom: defeat Gogo, then approach the treasure and press E.

A browser-local save keeps your floor, plan seed, health, backpack, weapons, magazines, coins, upgrades, remaining pickups and defeated enemies. Continue returns you to that floor's arrival stairwell. Restarting a floor restores its complete entry loadout.

## Express elevator

Every floor has the same express elevator, reached through a door in the north facade at the north-west corner (marked LIFT on the bear map). Step inside and press E, then insert coins: each floor up costs 100 coins, so 500 coins rides 5 floors. Use +100, +500, +1000 or MAX, then press GO. You can't ride past floor 100. Unused coins are returned. The doors close, the floor counter climbs, and the car opens on the paid-for floor with you still standing in it. In co-op, Lion runs the elevator and Mew Mew must be inside the car too.

## Weapons

- **Lionheart rifle**: automatic, accurate, all-round.
- **Pocket SMG**: very fast fire, light damage, wide spread.
- **Pump shotgun**: nine pellets per shot; devastating close up, weak at range; breaches walls quickly.
- **Longshot sniper** (60 coins, so it's affordable for the open military base): 320 m range; zero spread when scoped (right mouse); heavy damage; pierces glass, doors, furniture and a second bear.
- **Flamethrower**: short-range stream that sets bears, furniture and doors on fire; converts reserve rounds to fuel.

Every weapon has its own magazine and draws from the shared reserve. Buy weapons in the backpack shop, or find weapon crates on some floors. Weapon power and extended magazine upgrades apply to all weapons.

## Fire

Grenades, barrels and Gogo's blasts start fires. Grenade and barrel fires in open floor space burn for the rest of the floor. A blast against a wall leaves only a small, short fire set back from the breach, so the hole stays passable. Brief contact with flames costs a little health; you catch fire only if you linger. Fire spreads to nearby furniture, doors, scenery and barrels but not through walls. Burning objects char, then collapse into embers. Doors burn away, opening new routes. Bears and Lion catch fire when they stand in flames; burning bears panic and take damage over time. Fires light the room, scorch walls and fill it with smoke.

## Bear map and radio

The bear map is a radar centred on you. It shows bear positions within range, through walls, plus spotted and alerted squads, explored rooms and both stair towers. The **Bear map range** upgrade widens the radar from 12 m to 20 m, 30 m, and finally the whole floor. Press M for the full floor plan.

Bears talk to each other in person and over walkie-talkies. Squads trade varied idle chatter, run radio checks with other patrols, call in contact reports naming the room you are in, send nearby squads to help, report missing patrols, and shout about grenades, fire and injuries. Voices are positional (HRTF). Each wall or closed door between you and a bear muffles and quietens its voice. Radio traffic plays through other squads' radios with band-limited, distorted walkie-talkie processing and squelch. Six lines use the bundled voice recordings; all others use synthesized "plush bear" speech that follows the caption text. Subtitles mark radio and muffled lines.

## Coins, supplies, and upgrades

Collect coins in rooms and from defeated soldiers. Open the backpack with Tab to buy expanded capacity (+6 shared slots per level, up to 40), weapon power (+20% damage per level), armor (12% multiplicative damage reduction per level), magazine extensions, bear map range, grenade payload, and new weapons. The same menu sells ammunition, potions, and grenades. Purchases require enough coins and space; failed purchases spend nothing. Individual items or ammo stacks can be dropped to make room.

Lion begins with 24 loaded rounds and 72 in reserve. Reloading moves existing rounds into the magazine. Defeated bears leave 18–30 rounds and coins, and sometimes a health potion or an armor vest (+25 armor; Gogo drops 100). Armor absorbs 60% of incoming damage until it runs out and carries between floors; upstairs drops remain on the appropriate landing. Full backpacks leave supplies on the ground, and partial ammo pickups retain their remaining quantity. Bears fire 3–5-round bursts at 0.115-second intervals, with faster projectiles and 9–14 damage per hit before armor.

## Outdoor imagery and audio

The outdoor approach includes genuine Landsat 7 satellite imagery of New York City (USGS EROS, September 8, 2002, via NASA Earth Observatory), mapped onto surrounding district terrain and a street-level briefing board. Detailed modeled streets, paving, crosswalks, drainage, trees, benches, and facade-textured buildings furnish the playable area. This is a fictional compound with real satellite terrain imagery, not a photogrammetric street-level reconstruction. See `dist/credits.html` for attribution and reuse sources.

Footsteps layer impact and scuff sounds, changing with floor material and sprinting. Doors have positional latch, hinge-creak, swing and shutting sounds (heavier for stair fire doors), muffled through walls like every other spatial sound. Bear gunfire, explosions and fire crackle are positional too. Wind plays outside and grows near shattered window panes, with stereo positioning and gusts. Six locally bundled synthetic voice lines cover bear search/response, sightings, flanking, hit reactions, and defeat; distance and direction affect volume and stereo position. Subtitles remain available when sound is muted. Pause and backpack screens silence ambience and ongoing speech. Sound can be toggled in the pause menu.

## Damage and effects

Walls and doors consist of damageable sections. Repeated bullets remove sections, and nearby explosions blast larger openings. Removed sections no longer block movement or bullets, and sufficiently large breaches become patrol routes. Glass panes shatter on impact; cover props and explosive barrels can break.

Lion’s hits immediately flash the screen red, show the health lost, and play a distinct impact sound. Space jumping has gravity, landing, ceiling collision, and protection against midair re-jumping. The roar ability has been removed.

Explosions include radial damage falloff, cover attenuation, dynamic flash lighting, fire, smoke, ballistic fragments, sparks, expanding rings, scorch marks, and camera shake. Plush characters expose stuffing when hit and collapse when defeated. This is an arcade destruction simulation: ceilings, floor slabs, and the tower's supporting structure do not collapse. Floors are generated rather than individually authored.

## Death replay

When Lion is defeated in single player, the last few seconds replay before the end screen, in slow motion from an orbiting third-person camera. Bears move and fire exactly as they did, bullets and grenades fly in, explosions replay, stuffing bursts out on every hit and Lion topples. The replay names the cause: shot by a specific bear, blasted by Gogo, caught in your own grenade or a barrel explosion, burned, or a fall. Press Space, Esc or click to skip. In co-op, a downed player waits for a revive instead.

## Graphics

Every static surface in the tower, base and city gets a procedural detail texture: concrete, brushed metal, paint, wood or fabric. The texture is projected in world space, so walls, furniture, vehicles and ground share one texel density with no stretching. The same detail drives bump shading and roughness variation. Characters keep their plush textures. Every solid object casts and receives shadows, and the sun's shadow map follows you across the whole base.

Choose a **Graphics** preset in the pause menu (saved per browser):
- **Ultra** (default): 4096 sun shadow map, shadow-casting ceiling lights indoors, ambient occlusion (GTAO) and environment reflections.
- **High**: textures, 2048 sun shadows and reflections. Use this if Ultra is slow.
- **Low**: no shadows or detail textures, for the fastest frame rate.

## Model viewer

Inspect Lion, a bear soldier, Gogo, and the 100-story exterior. Drag to rotate, scroll to zoom, toggle wireframe, or download each model as GLB with embedded textures. Models interpret the supplied single-view references; they are not photogrammetry scans. Characters use articulated mesh groups for in-game animation; GLB exports are static meshes.

## Source and verification

- `dist/models.js`: character, weapon, treasure, and tower builders
- `dist/game.js`: campaign, controls, squad AI, dialogue director, weapons, fire integration, audio, gallery, and combat
- `dist/world.js`: walls, doors, windows, stair towers, destructible geometry, lighting, and the bear map
- `dist/layout.js`: plan archetypes, room carving, doors, stair-tower slots, occupancy grid and A* navigation
- `dist/furnish.js`: furniture catalogue (collision parts, fuel) and per-room recipes
- `dist/departments.js`, `dist/rooms.js`: floor themes, room purposes and furniture models
- `dist/weapons.js`: weapon stats, falloff, pellets and reloading
- `dist/fire.js`: persistent fires, spreading, charring and fire lighting
- `dist/dialogue.js`: bear chatter, radio traffic and line selection
- `dist/base-plan.js`: military base data (districts, roads, buildings, generators, patrols, loot) and waypoint navigation
- `dist/exterior.js`, `dist/district.js`: the base: walls, buildings, generators, blast doors, watchtowers, scenery, satellite terrain and the base/city map
- `dist/city-plan.js`: Gogo City plan data (blocks, buildings, shops, street furniture, parked cars, navigation and sidewalk graphs) and shop interiors; pure data, tested in Node
- `dist/city.js`: city renderer: procedural facade textures, shop-sign atlases, merged per-chunk geometry, spatial collision index, lazy interiors
- `dist/city-life.js`: pedestrians and their reactions
- `dist/story.js`: the city opening: contacts, deals, disguise rules, the false alarm, entry reports, recaps and save cleaning
- `dist/vehicles.js`: car models, driving physics, collisions, damage and traffic AI
- `dist/car-audio.js`: engine, gearbox, tyre, horn, crash, door, starter and alarm sound synthesis
- `dist/voice.js`, `dist/voice-worker.js`, `dist/lexicon.js`: speech synthesis (text to phonemes, intonation, formant voice) and its pronunciation lexicon; `npm run lexicon` regenerates the lexicon from the game's dialogue
- `dist/field-audio.js`: HRTF spatial audio with wall occlusion, synthesized and recorded bear voices, walkie-talkie processing, door foley, fire crackle, footsteps, and subtitles
- `dist/movement.js`: jump physics, stair-tower doorway safety, and floor hand-over
- `dist/voxels.js`: collision and damage math
- `dist/inventory.js`: inventory, consumption, and save validation
- `dist/effects.js`: particles, explosions, impact marks, and debris
- `dist/rules.js`: enemy difficulty, blast falloff, checkpoint validation
- `dist/index.html`, `dist/style.css`: menus, backpack, and heads-up display

Run `npm run check` and `npm test`. Regression checks cover: Gogo City (buildings that never overlap roads or each other and are nearly all distinct, an enterable furnished ground floor in every building with a clear way in, cars on roads, connected sidewalks, and bear routes from the base gate into city shops); reachability of every room and the stair tower on all 100 floors, around the furniture; furniture staying inside rooms without overlapping; distinct plans for every floor; plan-archetype rotation; L-shaped rooms and multi-door corridors; continuous stair-tower walking surfaces in both roles; doorway safety; floor hand-over; weapon roles, reloading and fuel conversion; weapon saves; radar range upgrades; wall-occlusion levels; and dialogue variety. They also keep the earlier economy, co-op relay, voxel and save-migration checks. Local browser checks exercised the outdoor entrance into the lobby; climbing a stair tower through the seamless swap and opening the door onto the next floor; patrol movement; radio and chatter captions; every weapon (including the sniper scope); grenade fires spreading to furniture and bears; the bear map on several archetypes; floor 100; and a two-player co-op session in which both players entered floor 1. These checks do not represent a manual playthrough of every floor.

Pronunciations come from the CMU Pronouncing Dictionary (public domain), extracted via the ISC-licensed `cmu-pronouncing-dictionary` package. Third-party library licenses: `dist/vendor/LICENSE-three.txt` (three.js and the vendored add-ons in `dist/vendor/addons`) and `dist/vendor/LICENSE-peerjs.txt`. Reference artwork remains the user's supplied material.
