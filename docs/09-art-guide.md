# Art guide

How to make a picture, get it into the game, and keep forty of them looking like one game.

The map draws everything itself, in flat shapes. Any picture you add takes the place of the shape it is named after, and everything without a picture keeps its shape. So you can replace one building, look at it on your phone, and carry on from there.

## Before making a full set

Two things changed on 2026-12-05 that affect what is worth drawing:

- **The island is meant to become 3D**, so that it can be turned freely. That will replace the flat pictures of buildings described below with models, and needs new work on the game's side first. Until that is planned, make one or two building pictures for practice and to settle a style, not all nineteen.
- **Each workplace now has a room inside it**, seen from straight above, which never turns. Rooms will stay flat pictures whatever happens to the island: one floor picture per workplace, three stations, and a few poses of a worker (standing, walking, carrying, working). The game draws these itself for now and cannot take pictures for them yet; ask Claude when you want to start on them. The twelve rooms and their stations are listed in `JOBS` and `ROOMS` in `apps/mobile/src/game/look.ts`.

## Getting a picture into the game

1. Save it as a PNG with a transparent background into `apps/mobile/assets/art/`, named as in the tables below (for example `dwelling.png`).
2. In a terminal in the project folder, run `npm run art`. It lists each picture and warns about any that are the wrong shape or have no transparency.
3. Press `r` in the Expo window.

To take a picture out again, delete the file and run `npm run art`.

If you play from the `Skybound-m2` folder, put the pictures there and run the command there. Tell Claude when you want them committed.

## What every picture has in common

Open the matching template from `docs/art-templates/` as the bottom layer of your document and work on layers above it. Hide or delete the template layer before exporting.

| Rule | Why |
|---|---|
| **Canvas exactly the template's size.** 1×1: 256 × 384 px. 2×1: 384 × 448 px. 2×2: 512 × 512 px. | The game places a picture by its edges. A different shape sits off its tiles. |
| **The building stands on the green ground outline**, and does not spill past it at ground level. | The outline is the tiles it occupies. Roofs, masts and smoke may rise above and overhang. |
| **Nothing below the outline's bottom corner.** | The bottom edge of the canvas is the nearest corner of the ground. |
| **Same viewing angle as the template box.** | The map is drawn at a fixed angle: a tile is exactly twice as wide as it is tall. Art generators lean toward a slightly steeper "true isometric" angle, which looks tilted next to everything else. |
| **Light from the upper left.** Tops lightest, the left-facing wall darkest, the right-facing wall in between. | It is how the ground, the island's rock and the drawn buildings are lit. |
| **Transparent background, no ground, no cast shadow on the ground.** | The game draws the ground. A baked-in patch of grass or shadow shows as a mismatched square. |
| **Readable at thumbnail size.** | On a phone a one-tile building is about a centimetre wide. One strong shape and three or four colours beat fine detail. |

Pictures are used in the angled view only. Looking straight down (a setting) the map keeps its own flat shapes and letters, because a picture drawn from an angle would be wrong there.

The player can turn the island a quarter at a time. A building has one picture, shown from every side; on the two side-on quarters it is mirrored left to right, which is enough to make the turn read. So no picture should contain writing or anything else that reads wrongly when flipped.

A long building that the player has turned is shown mirrored in the same way.

## The pictures

File name is the id plus `.png`. All of them are optional; the order below is roughly the order a new player meets them, which is a sensible order to make them in.

### Buildings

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

**Levels (optional).** A building can have a picture for one level only: `dwelling-3.png` is used at level 3, and `dwelling.png` at every level without its own. Start with one picture per building. The level shows in the tag above it either way.

**Tiers of Roost (optional).** People of each tier live in different houses: `dwelling-t0.png` for Drifters, `dwelling-t1.png` for Riggers, `dwelling-t2.png` for Windwrights. The drawn Roosts tell them apart by roof colour (orange, blue, purple). A tier and a level can be combined: `dwelling-t1-3.png`.

### Blockers and the Keelstone

All 1×1 (256 × 384 px).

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

### Not replaceable yet

The ground tiles, the rock under the island, the sky, the roads, the tags above buildings and the icons in the panels (which are emoji) are still drawn by the game. Ask Claude when you want any of these to take pictures too.

## Making a picture with Creative Cloud

Menu names in Adobe's apps change between versions. Where a name below does not match what you see, look for the nearest equivalent.

There are two routes. Try the first building both ways before deciding.

### Route A: generate it in Firefly, finish it in Photoshop

This is the quickest way to a rich-looking picture, and the hardest to keep consistent.

1. **Generate.** In Firefly's text-to-image, describe one building on a plain background. A prompt skeleton to reuse for every building, changing only the middle:

   > Isometric game building, *a small wooden house with an orange shingled roof, built on a floating sky island*, single object centred, plain white background, soft flat colours, clean shapes, light from the upper left, no ground, no shadow, mobile strategy game asset

2. **Hold the angle.** Upload the template as a **composition (structure) reference** so the result follows the template box's angle and proportions. Without it the angle drifts from picture to picture.
3. **Hold the style.** Once you have one building you like, upload it as the **style reference** for every later one. This is the single most important step for consistency.
4. **Clean up in Photoshop.**
   - Create a document at the template's exact size and place the template as the bottom layer.
   - Paste the generated building above it. Remove its background (Remove Background, or Select Subject and a mask).
   - Scale and nudge it until its base sits on the green outline. If the angle is slightly off, Edit > Transform > Distort on the base corners fixes small errors; large ones are quicker to regenerate.
   - Erase any ground or shadow that came with it.
5. **Export.** Hide the template layer, then export as PNG with transparency at 100% size.

### Route B: draw it in Illustrator

Slower per picture, but every edge is yours, the angle is exact, and a flat-shaded style is easy to keep consistent. It is also the closer match to how the game looks now.

1. Place the template on a locked bottom layer in an artboard of the template's size.
2. Draw the walls as three flat shapes over the template's box: top, left wall, right wall. Give each building a base colour and use a lighter tint for the top and a darker shade for the left wall.
3. Add the one feature that says what the building is (a roof, a mast, a chimney) and stop.
4. Hide the template layer and export the artboard as PNG at 1x with a transparent background.

Illustrator's generative vector tools can produce a starting shape to redraw over. They do not hold the viewing angle, so treat their output as a sketch.

## Keeping it one game

- **Decide the style on three buildings before making the rest:** a Roost, a Drift Net and a Skydock cover small, tall and large. Look at them together on the phone, next to the drawn ones.
- **Fix a palette.** The drawn buildings already have a colour each (see `BUILDING_LOOK` in `apps/mobile/src/game/look.ts`). Keeping those base colours means a player who learned "blue is a Condenser" is not relearning.
- **Same outline or none.** If one building has a dark outline, all of them do.
- **Same level of detail.** A detailed Smelter next to a plain Roost reads as two games.
- **Judge on the phone, not the monitor.** A picture that looks good at 512 px often turns to noise at a centimetre.

## A first exercise

Make the Roost.

1. Open `docs/art-templates/template-1x1.png`.
2. Make a small house on it by either route.
3. Export it as `apps/mobile/assets/art/dwelling.png`.
4. Run `npm run art`, press `r`, and look at your Roosts.
5. Send Claude a screenshot. If it sits too high, too low, too big or too small on its tile, that is a one-line adjustment on the game's side or a nudge on yours, and it is better to settle which on the first picture.

## Using generated art in a game you sell

Adobe says Firefly's output is meant to be safe for commercial use. Check Adobe's current terms for your plan before release, and keep a note of which pictures were generated and with what.
