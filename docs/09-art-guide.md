# Art guide

How to make a picture, get it into the game, and keep all of them looking like one game.

The game draws everything itself, in flat shapes. Any picture you add takes the place of the shape it is named after, and everything without a picture keeps its shape. So you can replace one thing, look at it on your phone, and carry on from there.

Last brought up to date 2026-12-05, after the island learned to turn, workplaces got rooms, seasons arrived, and the plan for 3D was set.

## What there is to make

| What | How many | Seen | Shape of the picture | Template |
|---|---|---|---|---|
| Buildings | 19 | On the island, from an angle | 384 × 512 px for one tile, bigger for big buildings | `template-1x1.png`, `-2x1`, `-2x2` |
| The same buildings from their other three sides | up to 3 more each, optional | When the island is turned | Same | Same |
| The same buildings in each season | up to 4 more each, optional | As the seasons turn | Same | Same |
| Blockers and the Keelstone | 7 | On the island | 384 × 512 px | `template-1x1.png` |
| Rooms inside workplaces | 12 | When you tap "Look inside" | 1200 × 800 px, from straight above | `template-room.png` |
| A worker | 1 | In the rooms | 160 × 224 px, from above | `template-worker.png` |

Templates are in `docs/art-templates/`. Run `npm run art -- templates` to draw them again.

**Where to start.** Rooms are the safest first job: a room never turns, so it is one flat picture that stays right whatever happens to the island later. Buildings are worth starting only once you have decided between drawing them flat and modelling them in 3D (see "Buildings in 3D" below), because that changes how each one is made.

## Getting a picture into the game

1. Save it as a PNG into `apps/mobile/assets/art/`, named as in the sections below (for example `dwelling.png` or `room-smelter.png`).
2. In a terminal in the project folder, run `npm run art`. It lists each picture and warns about any that are the wrong shape or, where it matters, have no transparency.
3. Press `r` in the Expo window.

To take a picture out again, delete the file and run `npm run art`.

If you play from the `Skybound-m2` folder, put the pictures there and run the command there. Tell Claude when you want them committed.

## Buildings, blockers and the Keelstone

### What every one has in common

Open the matching template as the bottom layer of your document and work on layers above it. Hide or delete the template layer before exporting.

| Rule | Why |
|---|---|
| **Canvas exactly the template's size.** 1×1: 384 × 512 px. 2×1: 512 × 576 px. 2×2: 640 × 640 px. | The game places a picture by its size. A different shape sits off its tiles. |
| **The building stands on the green ground outline**, and does not spill past it at ground level. | The outline is the tiles it occupies. Roofs, masts and smoke may rise above and overhang. |
| **Only an overhang goes past the outline.** There is spare canvas beside the ground (64 px each side) and below its nearest corner (128 px). | It is for what hangs over the edge of the island: a Drift Net's net, a gangway, a moored ship. Anything else drawn there lands on the neighbouring tiles. |
| **Same viewing angle as the template box.** | The map is drawn at a fixed angle: a tile is exactly twice as wide as it is tall. Art generators lean toward a slightly steeper "true isometric" angle, which looks tilted next to everything else. |
| **Light from the upper left.** Tops lightest, the left-facing wall darkest, the right-facing wall in between. | It is how the ground, the island's rock and the drawn buildings are lit. |
| **Transparent background, no ground, no cast shadow on the ground.** | The game draws the ground. A baked-in patch of grass or shadow shows as a mismatched square. |
| **Readable at thumbnail size.** | On a phone a one-tile building is about a centimetre wide. One strong shape and three or four colours beat fine detail. |
| **No writing.** | A picture may be shown mirrored (see "The other three sides"). |

Pictures are used when the island is seen from an angle. Looking straight down (a setting) the map keeps its own flat shapes and letters.

### Buildings

File name is the id plus `.png`. All are optional; the order is roughly the order a new player meets them.

| Id | Name in the game | Size | What it is |
|---|---|---|---|
| `dwelling` | Roost | 1×1 | A small house. See tiers below. |
| `driftNet` | Drift Net | 1×1 | A mast with nets spread to catch driftwood from the wind. |
| `condenser` | Condenser | 1×1 | Draws water out of the air: a glass or copper vessel, beaded with drops. |
| `skyGarden` | Sky Garden | 1×1 | A raised bed of berry bushes. |
| `warehouse` | Hold | 2×1 | A storehouse stacked with crates. |
| `windbreak` | Windbreak | 1×1 | A tall panel of cloth between two posts, bellied by the wind. |
| `dock` | Skydock | 2×2 | A berth for airships: a platform, a mooring mast, a hull tied up. |
| `oreCollector` | Ore Collector | 1×1 | A pit-head frame over an ore vein. |
| `smelter` | Smelter | 2×2 | A furnace with a chimney and a glowing mouth. |
| `cottonField` | Cotton Field | 1×1 | Rows of white mistcotton. |
| `loom` | Loom | 2×1 | A weaving shed, cloth hung out. |
| `workshop` | Riggery | 2×1 | Where rope, pulleys and rigging are made. |
| `tradingPost` | Mooring | 1×1 | A post with a pennant where traders tie up. |
| `observatory` | Crow's Nest | 1×1 | A lookout tower with a glass. |
| `resinTap` | Amber Tap | 1×1 | A tapped tree with a bucket of amber. |
| `lampworks` | Lampworks | 2×1 | A workshop hung with lit lanterns. |
| `grainTerrace` | Grain Terrace | 1×1 | Stepped rows of golden grain. |
| `bakehouse` | Bakehouse | 2×1 | An oven and a chimney, bread on the sill. |
| `shipyard` | Shipyard | 2×2 | A hull on a slipway under a gantry. |

**Levels (optional).** `dwelling-3.png` is used at level 3, and `dwelling.png` at every level without its own. Start with one picture per building. The level shows in the tag above it either way.

**Tiers of Roost (optional).** `dwelling-t0.png` for Drifters, `dwelling-t1.png` for Riggers, `dwelling-t2.png` for Windwrights. The drawn Roosts tell them apart by roof colour (orange, blue, purple). A tier and a level can be combined: `dwelling-t1-3.png`.

### The other three sides

The player can turn the island an eighth at a time with the two buttons at the top left of the map: four views from the corners (`-v1` to `-v3` after the plain name) and four from the sides between them (`-v4` to `-v7`, each an eighth of a turn on from views 0 to 3). The render rig makes all eight from one model.

- **With one picture per building**, that picture is shown from every side. On the two side-on quarters it is mirrored left to right, which is enough to make the turn read.
- **With a picture for each side**, the game shows the right one and mirrors nothing. Add `-v1`, `-v2` or `-v3` to the end of the name: `smelter-v1.png` is the Smelter after one press of ↻, `-v2` after two, `-v3` after three. The plain name is the front. These can be added for one building at a time, and combined with a level or tier: `dwelling-t1-3-v2.png`.

A long building (2×1) seen from the side lies the other way across its tiles. Its `-v1` and `-v3` pictures still use the 2×1 template; draw the building running along the other diagonal of the outline.

### Seasons

The sky turns through four seasons, eight hours each: **spring** (The Rains), **summer** (High Sun), **autumn** (The Gales) and **winter** (The Stillness). An island has the season of the part of the sky it is in.

What the game does by itself, with no art from you: it changes the sky's colours and lays a wash over the ground (green after rain, a little gold in summer, orange in the gales, white in the stillness). The colours are `SEASON_LOOK` in `apps/mobile/src/game/look.ts`; tell Claude if you want them changed.

What you can add: a picture of a building for one season. Put the season after the building's name and level and before any view: `dwelling-winter.png`, `dwelling-3-winter.png`, `smelter-autumn-v1.png`. The game uses it in that season and the ordinary picture the rest of the year, so one snowy Roost can go in on its own.

Seasonal pictures are the last thing to make, not the first: four seasons times four views is sixteen pictures of every building. A sensible order is every building once, then winter (it is the one that looks most different: snow on roofs, lit windows), then the others only where they earn it. If the buildings are 3D models, a season is a change of materials and a re-render of the same model, which is far less work than repainting.

Not yet possible: seasonal ground, seasonal blockers, seasonal rooms (a room is indoors and stays as it is), or anything falling from the sky.

### Blockers and the Keelstone

All 1×1 (384 × 512 px).

| File | What it is |
|---|---|
| `blocker-cloudbank.png` | A low bank of white cloud sitting on the tile. |
| `blocker-thickCloudbank.png` | The same, heavier and grey. |
| `blocker-overgrowth.png` | Dense bushes and creeper. |
| `blocker-rockfall.png` | A pile of fallen rock. |
| `blocker-stormwall.png` | A dark thunderhead with lightning in it. |
| `keel.png` | The Keelstone: a cut golden stone standing in bare rock. |
| `keel-rigged.png` | The same once rigged: bound with rope or glowing. Optional. |

A blocker fills its whole tile, so its picture should cover the ground outline edge to edge. Blockers the player cannot reach yet are shown faded by the game; do not fade them yourself.

### The ground, and the clouds

**The grass** is one square picture seen from straight above, `ground.png` (768 px, six tiles each
way, then it repeats). The game lays it over the island through the same view the tiles are drawn
with, so the one picture serves all eight angles and stays put on its tiles as the island turns.
`python tools/art/ground.py` paints it; to paint your own, keep the size, keep it seamless, and
keep its overall colour near the plain green so the seasons still tint it. Tiles with something
special in them (soil, ore) keep their flat colour, so they stand out.

**The cliff** under the island's edge is `cliff.png` (512 by 192): rock seen face on, dark earth at
its top, darker toward the bottom, repeating left to right every four tiles. The game hangs it from
every edge that faces you, darkens the side turned from the sun, makes the underside ragged and
lays a lip of turf over the top. `python tools/art/cliff.py` paints it.

**Carts and buggies** on the lanes are 3D models too, in `Ventorum Working Images/vehicles`:
someone pulling a handcart, and a land yacht for the long hauls, each loaded and empty.
`python tools/art/traffic.py` builds them (from `blender_people.py`), renders each from the eight
sides and packs the lot into one sheet, `traffic.png`, which the game cuts its pictures from.

**Cloudbank, Thick Cloudbank and Stormwall** are 3D models like the buildings, in
`Ventorum Working Images/blockers`. `tools/art/blender_clouds.py` built them (it leaves a file
alone once it exists, so they can be reshaped by hand) and each is rendered like a one-tile
building named `blocker-cloudbank` and so on, eight views. They bulge a little past the tile so
banks side by side close up.

**Overgrowth, Rockfall and the Keelstone** are models as well, built by
`tools/art/blender_scenery.py` into the same folder (`keel` and `keel-rigged` are rendered from one
side only: delete the `-v1` to `-v7` pictures a render leaves).

**The Drift Crate** (a box under a balloon) is built there too. `python tools/art/crate.py` renders
it to `crate.png`, one view, with no shadow in the picture: it hangs in the air and bobs, so the
map draws its shadow on the ground itself.

**Special ground** (soil, ore, meadow, grove, terrace) is a one-tile patch each, `ground-oreVein.png`
and so on, see-through at its ragged edge and laid over the grass. `ground.py` paints them too.

**Your people** come in three colours, one for each tier, the colour of their Roost's roof:
`worker-walk1.png` is the first tier, `worker-t1-walk1.png` the second. `python tools/art/people.py`
renders every pose of every tier, and `traffic.py` gives the carts a set of rows for each.

## Rooms

Every building that makes something has a room, opened with "Look inside" on its panel. A room is seen from straight above and never turns.

**One picture per room**, named `room-` plus the building's id: `room-smelter.png`. Canvas 1200 × 800 px, filled edge to edge (a room has no transparent parts). Use `template-room.png` as the bottom layer.

What the template marks, and what the game puts on top:

| On the template | What to paint there | What the game adds |
|---|---|---|
| Three green squares, left to right | The three stations: where materials arrive, where the work is done, where goods leave | A coloured ring round each (green going, yellow dashed slow, red dotted stopped), a wrench when something is broken, stars as the station is practised, and its name underneath |
| Blue bands between them | Clear floor: a path, boards, flagstones | Carriers walking along it with the goods above their heads |
| Orange bands above and below the middle square | Clear floor where people stand to work | The crew, bobbing as they work |
| The strip under the squares | Nothing that matters; keep it plain | The stations' names, and a banner when nobody is working |

Keep the blue and orange areas free of anything a person could not walk over. Everything else (walls, shelves, barrels, a window, a cat) is yours.

The twelve rooms, and what happens at each station (these are the names the game writes under them):

| File | 1. Bringing in | 2. Working | 3. Sending out |
|---|---|---|---|
| `room-driftNet.png` | Cast the nets | Haul in and sort | Stack the wood |
| `room-condenser.png` | Split the fuel | Fire the still | Fill the casks |
| `room-skyGarden.png` | Fill the cans | Tend and pick | Pack the baskets |
| `room-oreCollector.png` | Wind up the ore | Break and sort | Bag the ore |
| `room-smelter.png` | Feed the furnace | Smelt the ore | Stack the ingots |
| `room-cottonField.png` | Tend the rows | Pick the cotton | Bale it |
| `room-loom.png` | Spin the thread | Weave the cloth | Roll the bolts |
| `room-workshop.png` | Forge the fittings | Reeve the blocks | Coil the rigging |
| `room-resinTap.png` | Cut the bark | Gather the amber | Fill the jars |
| `room-lampworks.png` | Shape the frames | Melt the amber | Light the lanterns |
| `room-grainTerrace.png` | Water the terraces | Cut the grain | Bind the sheaves |
| `room-bakehouse.png` | Grind the grain | Bake the bread | Rack the loaves |

Things break at stations (a torn net, split bellows). The game shows a wrench; there is no separate picture for a broken station yet.

**The worker.** `worker.png`, 160 × 224 px, transparent background, seen from above and a little in front so a head and shoulders read. One picture is used for everyone in every room; the game moves it, and floats the good being carried above it. It is shown about 20 points wide, so keep it to a head, a body and one colour. Until there is one, the game draws a round head on a coloured body.

Not yet possible: different poses (walking, carrying, working), or workers dressed for their building. Ask Claude when the single worker is in and looks right.

## Buildings in 3D

The aim (decided 2026-12-05) is an island that can be turned freely, with buildings as 3D models. That is two separate pieces of work, and only the second needs the game changed.

**Step one, possible now: model once, render four views.** Build each building as a 3D model, then render it to four PNGs, one from each side, and drop them in as the plain name and `-v1`, `-v2`, `-v3`. The game already shows the right one as the island turns. Nothing made this way is wasted later, because the models are what step two needs.

To match the game's angle, whatever the tool:

| Setting | Value |
|---|---|
| Camera | Orthographic (no perspective) |
| Looking down at | 30° above the horizon, from a corner. This is what makes a tile exactly twice as wide as it is tall. |
| The four views | Turn the model (not the camera) a quarter turn between renders. Check on the phone which way is `-v1`: it should match one press of ↻. |
| Light | One sun from the upper left of the picture, soft shadows on the model only, nothing cast on the ground |
| Background | Transparent |
| Framing | Render at the template's canvas size and line the model's base up with the ground outline, the same as for a drawn picture |

**In Blender, the short way (since 2026-12-06).** The camera, light, size and the four renders are done by a script, so a model only has to be built.

| Do this | With |
|---|---|
| Start a building's file, with the ground tile and a height guide in it | `python tools/art/render.py new driftNet` |
| Model it in Blender on the green tile, under the wire box, and save | Blender |
| Render its four sides into the game and register them | `python tools/art/render.py driftNet` |

The files are kept beside the Photoshop ones, in `Ventorum Working Imagesuildings`. One tile of ground is 2 m across; a building stands centred on the middle of the world. Everything named `RIG ...` in a file belongs to the script (`tools/art/blender_rig.py`) and is rebuilt on every render, so every building gets the same view and the same light. Tested with Blender 5.3.

A building that works over the side (a Drift Net) is shown facing the open sky beside it, whichever way the island is turned. Model its front, the side that hangs over the edge, toward **−Y** in Blender: the side nearest the camera on the left. A picture has room for the overhang: about 0.7 m out to each side, and down to about 1.4 m below the ground at the tile's near corner.

**In Blender, by hand**, if the script is ever not to hand. Menu names vary a little between versions.

1. Model a one-tile building on a square base 2 m across, centred on the world origin and standing on the ground plane. A 2×1 building gets a 4 m by 2 m base, a 2×2 a 4 m square. Keeping to this is what puts every building at one scale.
2. Select the camera. In its Camera properties set **Type** to **Orthographic**. In its Object properties set rotation **X 60°, Y 0°, Z 45°**, then move it back along its own view (it does not matter how far) so nothing is cut off.
3. In Output properties set the resolution to the template's canvas (384 × 512 for one tile) at 100%.
4. In the camera's properties set **Sensor Fit** to **Horizontal**, so the scale below is measured across the picture and not up it. Then set **Orthographic Scale** so a 2 m base is exactly as wide as the green outline: about **4.24** for the one-tile canvas, **5.66** for 2×1 and **7.07** for 2×2 (the canvas width divided by 90.5 pixels to the metre). Then nudge the camera up or down with **Shift Y** until the base sits on the outline. To see the outline while you do it, add the template as the camera's **Background Image**.
5. In Render properties, under Film, tick **Transparent**. In Output set the file format to **PNG** and colour to **RGBA**.
6. One light: a **Sun** from the upper left of the frame, with a soft shadow. Delete the default floor if you added one, so nothing catches a shadow.
7. For the other three sides, parent the model to an Empty at the origin and turn the Empty 90° about Z between renders, saving as `-v1`, `-v2`, `-v3`.

**In Cinema 4D**, if you have a licence for it (the owner's had lapsed on 2026-12-05). Menu names vary a little between versions.

1. Add a Camera. In its Object tab set **Projection** to **Parallel**. Do not use the preset called Isometric: it looks down at about 35°, which is the steeper angle that looks tilted in this game.
2. In the camera's Coordinates set rotation **H 45°, P −30°, B 0°**. Move the camera back along its own view until the model is in frame; with Parallel projection, distance does not change the size, **Zoom** does.
3. In Render Settings > Output, set the width and height to the template's canvas (384 × 512 for one tile). To line the model up, load the template as the camera's background or as a foreground picture in the viewport, and set Zoom so one tile of your model's base covers the green outline. Keep that Zoom for every building so they are all to one scale: model a one-tile building on a square base of a fixed size (say 200 cm) and a 2×2 on a base twice that.
4. Render Settings > Save: format **PNG**, **Alpha Channel** on, **Straight Alpha** on. Turn off any floor, sky or background object so only the model is in the picture.
5. One light: an Infinite (sun) light coming from the upper left of the frame, with soft shadows. Leave out a floor so no shadow is cast on the ground.
6. For the other three sides, turn the model (a Null holding it) by 90° on H between renders, and save as `-v1`, `-v2`, `-v3`. A Take for each quarter turn, with the file name set per Take, renders all four in one go.

**Step two, not started: free rotation.** Turning the island to any angle means the game drawing the models itself, live. The map is drawn in 2D today, so this needs a 3D renderer added to the app and the map rebuilt on it. It is its own project. When it starts, the models would be exported as glTF (`.glb`), which every 3D tool can write.

**Which tool for what** (looked at on 2026-12-05 with what the owner has installed):

| Tool | Use it for | Not for |
|---|---|---|
| **Blender** (free) | Modelling the buildings and rendering their four views. Exports glTF for step two. | |
| **iClone 8 and Character Creator** (owned) | The people. They are made for characters and motion: a worker built in Character Creator and posed or animated in iClone can be rendered from above for `worker.png`, and later for walking and working poses. Buildings modelled elsewhere can also be brought in as props and rendered there. | Modelling buildings: they have no tools for building a shape from nothing. |
| **Unreal Engine** (free to use; a royalty is owed only past a high revenue threshold, see Epic's terms) | Nothing here yet. It is a whole game engine, not a renderer that can sit inside this app: using it to draw the island would mean rebuilding the game in it. It can render stills of models, but Blender does that with far less setup. | Step two. Free rotation will be done with a 3D renderer inside the app as it is. |
| **Cinema 4D** | The same job as Blender, if the licence is renewed. | |

Rooms and the worker stay flat pictures whichever way buildings go.

### What every render adds by itself

A model stays simple. When it is rendered, `tools/art/blender_polish.py` adds the same finish to every
building, in memory only, so the `.blend` file is never changed:

- **Trim, found by name.** An object named `window` gets a pale frame and blue glass (a material with
  "glow" in its name keeps its glow). `door` gets a frame. `walls`, `hut` or `house` gets a stone
  footing and darker corner posts. Anything with `roof` in its name gets a thick board under the eaves.
  Windows and doors are framed only when the building has a plain upright wall.
- **Rounded edges** on every object, so each edge catches a line of light.
- **Light:** a warm sun, a cool light on the shaded side, darker creases, and colours a little lighter
  higher up.
- **A soft shadow on the ground**, drawn into the picture. A building that hangs over the island's
  edge throws none past the front of its footprint.

So name objects plainly, and to change the finish change that file, then render every building again.
Set `VENTORUM_PLAIN=1` to render a model exactly as it was built.

## Making a flat picture with Creative Cloud

Menu names in Adobe's apps change between versions. Where a name below does not match what you see, look for the nearest equivalent.

There are two routes. Try the first picture both ways before deciding.

### Route A: generate it in Firefly, finish it in Photoshop

The quickest way to a rich-looking picture, and the hardest to keep consistent.

1. **Generate.** In Firefly's text-to-image, describe one thing on a plain background. A prompt skeleton to reuse, changing only the middle:

   > Isometric game building, *a small wooden house with an orange shingled roof, built on a floating sky island*, single object centred, plain white background, soft flat colours, clean shapes, light from the upper left, no ground, no shadow, mobile strategy game asset

   For a room: *top-down view of the inside of a smelter's workshop, a furnace in the middle, an ore pile on the left, a rack of ingots on the right, clear floor between them, flat colours, mobile game background*.

2. **Hold the layout.** Upload the template as a **composition (structure) reference** so the result follows its angle and proportions. Without it the angle drifts from picture to picture, and a room's stations land in the wrong places.
3. **Hold the style.** Once you have one picture you like, upload it as the **style reference** for every later one. This is the single most important step for consistency.
4. **Clean up in Photoshop.**
   - Create a document at the template's exact size and place the template as the bottom layer.
   - Paste the generated picture above it. For a building, remove its background (Remove Background, or Select Subject and a mask).
   - Scale and nudge it until it sits on the template's marks. If a building's angle is slightly off, Edit > Transform > Distort on the base corners fixes small errors; large ones are quicker to regenerate.
   - For a building, erase any ground or shadow that came with it. For a room, paint out anything standing in the blue and orange areas.
5. **Export.** Hide the template layer, then export as PNG at 100% size, with transparency for a building and without for a room.

### Route B: draw it in Illustrator

Slower per picture, but every edge is yours, the angle is exact, and a flat-shaded style is easy to keep consistent. It is also the closer match to how the game looks now.

1. Place the template on a locked bottom layer in an artboard of the template's size.
2. For a building, draw the walls as three flat shapes over the template's box: top, left wall, right wall. Give each building a base colour and use a lighter tint for the top and a darker shade for the left wall. For a room, draw the floor first, then the three stations as simple shapes inside their squares.
3. Add the one feature that says what it is (a roof, a mast, a chimney; a furnace, a loom) and stop.
4. Hide the template layer and export the artboard as PNG at 1x.

Illustrator's generative vector tools can produce a starting shape to redraw over. They do not hold the viewing angle, so treat their output as a sketch.

## Keeping it one game

- **Decide the style on three pictures before making the rest:** for buildings, a Roost, a Drift Net and a Skydock cover small, tall and large; for rooms, a Drift Net, a Smelter and a Loom cover outdoors, hot and indoors. Look at them together on the phone, next to the drawn ones.
- **Fix a palette.** The drawn buildings already have a colour each (see `BUILDING_LOOK` in `apps/mobile/src/game/look.ts`), and each room has a floor colour (`ROOMS` in the same file). Keeping those means a player who learned "blue is a Condenser" is not relearning.
- **Same outline or none.** If one building has a dark outline, all of them do.
- **Same level of detail.** A detailed Smelter next to a plain Roost reads as two games.
- **Judge on the phone, not the monitor.** A picture that looks good at 512 px often turns to noise at a centimetre.

## Still drawn by the game

These cannot take pictures yet. Ask Claude when you want any of them to.

- The ground tiles, the rock under the island and the sky, including how each looks in each season
- The roads, and the people walking them and working outside buildings on the island
- The crew clearing a blocker
- The tags above buildings and the marks for something broken or found
- The icons for goods and coin in the panels and the top bar, which are emoji
- The cards for choosing where to begin

## A first exercise

Make the room inside the Drift Net.

1. Open `docs/art-templates/template-room.png`.
2. Paint a windy platform seen from above: nets cast over the rail on the left, the catch being sorted in the middle, a wood stack on the right, bare boards between.
3. Export it as `apps/mobile/assets/art/room-driftNet.png`.
4. Run `npm run art`, press `r`, tap a Drift Net and "Look inside".
5. Send Claude a screenshot. If the stations sit off their rings or the people walk through something, it is better to settle the template on the first room than the twelfth.

## Using generated art in a game you sell

Adobe says Firefly's output is meant to be safe for commercial use. Check Adobe's current terms for your plan before release, and keep a note of which pictures were generated and with what.
