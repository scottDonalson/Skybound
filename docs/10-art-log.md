# Art log

A record of how each picture in the game was made: what was drawn by hand, what was generated, with which tool and model, and from what words. Kept so the question "where did this come from, and may it be sold?" always has an answer.

Add to it whenever a picture is generated or replaced. One entry per generation that ends up in a picture; a generation that was thrown away needs no entry.

## How to read an entry

- **Picture:** the file in `apps/mobile/assets/art/`.
- **Part:** which part of the picture this generation made.
- **Tool and model:** as the tool named them at the time.
- **Prompt:** the words exactly as typed.
- **Kept:** which of the results was used, and anything done to it afterwards by hand.

## Rules being followed

- Generated parts come from Adobe's own Firefly models, which Photoshop lists under "Commercially safe". Models from other companies (listed under "Partner") are not used unless their terms have been read and the choice is written down here.
- Source files (`.psd`) are kept outside the repository, in `C:\Users\ksdon\Desktop\projects\Ventorum Working Images\`.

---

## room-driftNet.png

The room inside the Drift Net. Working file: `Ventorum Working Images\room-driftNet.psd`. Canvas 1200 × 800 px from `docs/art-templates/template-room.png`.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-05 | Floor | By hand: a solid colour layer, `#9C7B55` | Photoshop | none | As made |
| 2026-12-05 | Middle station, "Haul in and sort" | Generated into a selection over the middle green square, on a layer above the floor | Photoshop, Generative Fill, Adobe tab, **Firefly Fill & Expand** | `top-down view of fishing nets heaped on a wooden deck, coils of rope, flat colours, simple shapes, mobile game art` | Variation 1 of 3, as generated |
| 2026-12-05 | Left station, "Cast the nets" | Generated into a selection over the left green square | Photoshop, Generative Fill, Adobe tab, **Firefly Fill & Expand** | `top-down view of fishing nets stretched over a wooden rail at the edge of a deck, pieces of driftwood caught in the nets, open sky beyond the rail, flat colours, simple shapes, mobile game art` | Variation 1 of 9. Its upright boards were then replaced: see the next two rows |
| 2026-12-05 | Left station: the boards cleared out of the net | Generated into a lasso selection over the boards, inside the frame. (An earlier attempt to regenerate them as scattered driftwood kept producing a fence, six times, and was thrown away.) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `empty fishing net over open blue sky, top-down view, flat colours` | Variation 1 of 3: the net sagging at the bottom |
| 2026-12-05 | Left station: the driftwood in the net | One log generated on empty floor, cut out with Select Subject, then copied four times and placed, turned and resized by hand | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one short weathered driftwood log lying on its side, seen from directly above, flat colours, simple shape, plain background` | Variation 3 of 3 (the pale one), four copies |
| 2026-12-05 | Right station, "Stack the wood" | By hand: eight copies of the same generated log, five laid one way and three across the top | Photoshop (the log is the Firefly one above) | none new | As placed |
| 2026-12-06 | Deck boards over the floor | Generated into a selection just inside the canvas edge, then scaled up to cover the canvas and set to 37% opacity over the solid brown, which takes the photographic grain and dark edges out of it | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a weathered wooden ship deck, long planks running left to right, flat colours, simple shapes, even lighting, mobile game background` | Variation 3 of 3 |
| 2026-12-06 | Left and middle stations trimmed | By hand: the square of plain brown each was generated with was hidden on the layer's mask | Photoshop | none | As trimmed |

### What was learned making this room

- Generative Fill continues what is around the selection. Asked for scattered wood inside a frame with a rail, it drew a fence every time. Rewording did not help.
- What worked: generate the thing alone on empty floor, cut it out, and place copies by hand.
- Regenerating a part is done by selecting only that part; the layer underneath is kept, so nothing is lost by trying.
- First seen in the game on 2026-12-05: all three stations sit inside their rings. At phone size each station is about a centimetre across, so strong shapes and contrast matter more than detail.
- Generative Fill is greyed out when the whole canvas is selected (only Generate Image is offered) and on a solid colour layer. Select just inside the edge, on an ordinary pixel layer, and scale the result up.
- Asked for a large area of wood, the tool gives a photograph whatever the words say. Laid at about a third opacity over a flat colour it becomes a quiet floor.
- Each generated station comes with a square of whatever was behind it. Hide that on the layer's mask once the floor has changed.
- Seen in the game on 2026-12-06 with the deck: the floor stays behind the rings, names and people, and the three stations read clearly.

---

## room-condenser.png

The room inside the Condenser. Working file: `Ventorum Working Imagesoom-condenser.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: fuel is split, carried to the still and burned under it, and the water is drawn off into casks. The fire sits under the still (the owner's point: a firebox standing apart did not say that its heat is what works the still).

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#6B7F8C` | Photoshop | none | As made |
| 2026-12-06 | Flagstones over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, set to 42% opacity | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a floor of large grey-blue flagstones, flat colours, simple shapes, even lighting, mobile game background` | Variation 2 of 6 |
| 2026-12-06 | Middle station: the still | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a round copper still with a domed lid and brass pipes, covered in water droplets, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 3 of 3 |
| 2026-12-06 | Middle station: the fire under the still | Generated as a firebox for the left square; then moved under the still and enlarged so its flames show round the copper rim | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a small iron firebox with an open glowing hatch and a neat pile of driftwood logs beside it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | The variation chosen by the owner, used for its flames |
| 2026-12-06 | Left station: chopping block and axe | Generated into a selection over part of the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a round tree stump chopping block with an axe stuck in the top, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 1 of 3 |
| 2026-12-06 | Left station: split wood | By hand: three copies of the driftwood log from `room-driftNet.psd`, shortened and scattered round the block | Photoshop (the log is the Firefly one made for the Drift Net) | none new | As placed |
| 2026-12-06 | Right station: casks | One barrel was generated (asked for three, the tool gave one). The layer was copied twice and each copy set to a different variation, then all three were cut out, shrunk and set in a triangle | Photoshop, Generative Fill, **Firefly Fill & Expand** | `three wooden water barrels with metal hoops standing together, one open and full of water, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | All three variations, one per barrel |

### What was learned making this room

- Do the floor first, while the room is empty.
- A textured floor is matched by the tool, so objects generated on it come with less of a patch than on a flat colour. Cut them out anyway.
- The tool does not count. Ask for one thing, then copy it. A generated layer keeps its variations, so each copy can show a different one: a set that is alike but not identical.
- Objects from one room can be carried to another (Duplicate Layer, with the other document as the destination), which keeps the same wood looking the same everywhere.
- Arrange the stations to tell the story the game's carriers already act out: what is carried from the left station to the middle one should be what the middle one uses.

---

## room-skyGarden.png

The room inside the Sky Garden. Working file: `Ventorum Working Imagesoom-skyGarden.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: cans are filled at the water butt, carried to the bushes, which are watered and picked, and the berries are packed into baskets.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#6E5A3E` | Photoshop | none | As made |
| 2026-12-06 | Soil over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, set to 39% opacity over the solid colour | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of dark garden soil with a few small pebbles, flat colours, simple shapes, even lighting, mobile game background` | Variation 3 of 3 |
| 2026-12-06 | Left station: water butt | By hand: one barrel carried over from `room-condenser.psd`, so water looks the same in both rooms | Photoshop (the barrel is a Firefly one made for the Condenser) | none new | As placed |
| 2026-12-06 | Left station: watering cans | One can generated on empty soil, cut out, copied once and turned | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one metal watering can with a long spout, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 3 of 3, two copies |
| 2026-12-06 | Middle station: the berry bed | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a square raised wooden garden bed filled with leafy green bushes covered in blue-purple berries, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 3 of 3 |
| 2026-12-06 | Right station: baskets of berries | One basket generated; the layer copied twice and each copy set to a different variation; all three cut out and set in a triangle | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one round woven wicker basket filled to the top with blue-purple berries, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | All three variations, one per basket |

### What was learned making this room

- A dark, busy texture wants a lower opacity than a calm one: soil at 39% where the stone was 42% and still looked plain enough.
- Ask for a container full of things ("a bed filled with bushes", "a basket filled with berries") and the tool does well; it is only counting separate objects that it cannot do.
- The third room took about half the time of the first, with nothing to correct.

---

## room-oreCollector.png

The room inside the Ore Collector. Working file: `Ventorum Working Imagesoom-oreCollector.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: ore is wound up out of the pit, broken and sorted on a table, and bagged. The jobs were renamed to match: Wind up the ore, Break and sort, Bag the ore.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#5A534D` | Photoshop | none | As made |
| 2026-12-06 | Cracked rock over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, set to 37% opacity | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of rough dark grey rock ground with small cracks, flat colours, simple shapes, even lighting, mobile game background` | Variation 3 of 3 |
| 2026-12-06 | Left station: the pit head | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a round stone mine shaft opening with a wooden winch and a bucket on a rope over it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | The variation chosen by the owner |
| 2026-12-06 | Middle station: the sorting table | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a sturdy wooden workbench covered with chunks of grey ore flecked with orange, a hammer lying on it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 3 of 3 |
| 2026-12-06 | Right station: sacks of ore | One sack generated; the layer copied twice and each copy set to a different variation; cut out and set in a triangle. (Two prompts for a mine cart, wooden and then iron on rails, both gave a square wooden frame of rocks that looked like the sorting table, and were thrown away.) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one bulging burlap sack tied at the top, full of ore, a few grey rocks spilling out, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variations 1 to 3 of 9, one per sack |
| 2026-12-06 | Right station: spilled ore | One rock generated (asked for a pile, the tool gave one); copied twice, each copy a different variation, cut out, shrunk and clustered between the sacks. Brightened with a Brightness/Contrast adjustment clipped to the group, because dark rock vanished against the dark floor | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a small pile of grey ore chunks flecked with orange, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | All three variations, one per rock |

### What was learned making this room

- Two stations must not share a silhouette. A box of rocks from above is the same picture as a table of rocks, and the tool would not draw a cart any other way; a different container (sacks) settled it at once.
- Small things need to be lighter or darker than the floor, not just a different colour. An adjustment layer clipped to a group changes only that group.

---

## room-smelter.png

The room inside the Smelter. Working file: `Ventorum Working Imagesoom-smelter.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: ore is shovelled from the heap into the furnace, smelted, and the metal is stacked as ingots. The last job was renamed from "Cart out the metal" to "Stack the ingots".

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#4A3F3A` | Photoshop | none | As made |
| 2026-12-06 | Sooty bricks over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, set to 20% opacity (a heavy texture, so lower than the other rooms) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a floor of dark soot-stained bricks, flat colours, simple shapes, even lighting, mobile game background` | Variation 3 of 3 |
| 2026-12-06 | Left station: the ore heap | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a heap of grey ore chunks flecked with orange with a shovel stuck in it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 2 of 3 |
| 2026-12-06 | Middle station: the furnace | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a round stone furnace with a glowing orange opening full of molten metal, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 1 of 3 |
| 2026-12-06 | Right station: ingots | One smooth bevelled bar generated, squashed to a short wide bar, and copied by hand into a grid of nine with gaps between. (A second, rough-cast variation with a rivet looked like stamped plates and was left out; bars touching each other looked like one slab) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one shiny silver metal ingot bar, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | The smooth variation, nine copies |

### What was learned making this room

- The heavier the texture, the lower the opacity: bricks at 20%.
- One very bright thing in the middle of a dark room (the furnace) does more than any amount of detail.

---

## room-cottonField.png

The room inside the Cotton Field. Working file: `Ventorum Working Imagesoom-cottonField.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: the rows are tended, the cotton is picked into a basket, and it is tied into bales. The jobs were already Tend the rows, Pick the cotton, Bale it.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#7C8C5A` | Photoshop | none | As made |
| 2026-12-06 | Grass over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, opacity lowered to about 20% (at full strength it looked like a shag rug) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of short meadow grass with a light mist over it, flat colours, simple shapes, even lighting, mobile game background` | The variation chosen by the owner |
| 2026-12-06 | Left station: the rows | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a small patch of cotton plants in two neat rows with fluffy white cotton bolls, a hoe lying beside them, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 2 of 3 |
| 2026-12-06 | Middle station: the picking basket | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one large round wicker basket heaped high with loose fluffy white cotton, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 1 of 3 |
| 2026-12-06 | Right station: the bales | One bale generated, cut out, shrunk and copied twice; three set in a triangle. (The variation tied with a bow looked like a gift and was not used) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one tight rectangular bale of white cotton tied with two ropes, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Variation 1 of 3 (plain crossed ropes), three copies |

### What was learned making this room

- One large tied thing reads as a parcel; three small ones read as goods stacked to go.
- Grass is the busiest floor so far. About 20% is enough.

---

## room-loom.png

The room inside the Loom. Working file: `Ventorum Working Imagesoom-loom.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: cotton is spun into thread, woven on the loom, and the cloth is rolled into bolts. The jobs were renamed to match: Spin the thread, Weave the cloth, Roll the bolts.

Variation numbers were not noted for this room; each is the one the owner chose.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#8A6F52` | Photoshop | none | As made |
| 2026-12-06 | Planks over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, opacity lowered over the solid colour | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a clean wooden plank workshop floor, flat colours, simple shapes, even lighting, mobile game background` | Owner's choice |
| 2026-12-06 | Left station: the spinning wheel | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a wooden spinning wheel with a basket of white cotton beside it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Middle station: the loom | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a wooden weaving loom with white threads stretched across it and half-woven cream cloth, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Right station: a bolt of cloth | Generated into a selection over the right square, then cut out. (A first prompt, `one rolled bolt of cream sailcloth...`, gave a ring seen end-on that looked like a roll of tape, and was replaced) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one long roll of cream canvas fabric lying on its side, a long cylinder with a loose end of cloth unrolled, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |

### What was learned making this room

- Say which way a rolled thing lies. "A roll" comes out end-on, as a ring; "a long roll lying on its side with a loose end unrolled" comes out as cloth.

---

## room-workshop.png

The room inside the Riggery (`workshop` in the code). Working file: `Ventorum Working Imagesoom-workshop.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: fittings are forged at the anvil, rope is threaded through the pulley blocks, and the finished rigging is coiled. The jobs were renamed to match: Forge the fittings, Reeve the blocks, Coil the rigging.

Variation numbers were not noted for this room; each is the one the owner chose.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#5F5A52` | Photoshop | none | As made |
| 2026-12-06 | Stone slabs over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, opacity lowered until the dark anvil stood out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a workshop floor of worn grey stone slabs, flat colours, simple shapes, even lighting, mobile game background` | Owner's choice |
| 2026-12-06 | Left station: the anvil | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a black iron anvil with a hammer lying on it and a few silver metal ingots beside it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Middle station: pulley blocks | One block generated with the anvil layer hidden, cut out, copied once; the copy turned and the two set on a diagonal. (A workbench prompt with "iron hooks" gave a second anvil, copying the one beside it; side by side the two blocks looked like a pair of eyes) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a thick tan rope stretched out along a long pale wooden table, with two round wooden pulley blocks threaded on the rope, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice, two copies |
| 2026-12-06 | Right station: coils of rigging | One coil generated, cut out, shrunk and copied twice; three set in a triangle | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one neat round coil of thick tan rope with an iron hook on the end, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice, three copies |

### What was learned making this room

- Hide a finished object before generating its neighbour, or the tool may draw it again.
- Two identical round things side by side read as eyes. Offset them, turn one, or use three.

---

## room-resinTap.png

The room inside the Amber Tap (`resinTap` in the code). Working file: `Ventorum Working Imagesoom-resinTap.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: the bark is cut and the amber runs, it is gathered in a bucket, and poured into jars. The jobs were renamed to match: Cut the bark, Gather the amber, Fill the jars.

Variation numbers were not noted for this room; each is the one the owner chose.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#5E6B45` | Photoshop | none | As made |
| 2026-12-06 | Moss and leaves over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, opacity lowered over the solid colour | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a forest floor with moss and a few fallen leaves, flat colours, simple shapes, even lighting, mobile game background` | Owner's choice |
| 2026-12-06 | Left station: the tapped stump | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a round tree stump seen from directly above with a cut in its bark and golden amber resin oozing out, a small hatchet stuck in it, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Middle station: the bucket of amber | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one wooden bucket full of thick glowing golden amber resin with a wooden ladle in it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Right station: jars of amber | One jar generated, cut out, shrunk and copied twice; three set in a triangle | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one round clay jar full of golden amber resin with a cork lid beside it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice, three copies |

### What was learned making this room

- The same stuff in two stations (amber in a bucket and in jars) is told apart by size and number: one large, several small.

---

## room-lampworks.png

The room inside the Lampworks. Working file: `Ventorum Working Imagesoom-lampworks.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: wire frames are shaped at the bench, amber is melted in the pot, and the lanterns are lit. The jobs were renamed to match: Shape the frames, Melt the amber, Light the lanterns.

Variation numbers were not noted for this room; each is the one the owner chose.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#3E3A46` | Photoshop | none | As made |
| 2026-12-06 | Slate tiles over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, opacity lowered over the solid colour | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a dark slate tile workshop floor, flat colours, simple shapes, even lighting, mobile game background` | Owner's choice |
| 2026-12-06 | Left station: the frame bench | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a small wooden workbench with thin silver metal lantern frames and a pair of pliers on it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Middle station: the amber pot | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a small iron pot of molten golden amber over a low flame with one unlit glass lantern beside it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Right station: lit lanterns | One lantern generated, cut out and copied twice, each copy turned; three set in a triangle | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one glowing brass lantern with warm golden light shining from it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice, three copies |

### What was learned making this room

- A dark floor makes anything that glows look lit. This room and the Smelter are the two most striking for that reason.
- A generated floor can come with stray objects at its edges. Scale the texture up a little so they fall off the canvas.

---

## room-grainTerrace.png

The room inside the Grain Terrace. Working file: `Ventorum Working Imagesoom-grainTerrace.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: the terraces are watered, the grain is cut, and it is bound into sheaves. The last job was renamed from "Sack it" to "Bind the sheaves".

Variation numbers were not noted for this room; each is the one the owner chose.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, first `#A8904E`, then darkened to `#6E5F38` because gold wheat vanished on a gold floor | Photoshop | none | The darker colour |
| 2026-12-06 | Stubble over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, opacity lowered over the solid colour | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of dry golden stubble field ground, flat colours, simple shapes, even lighting, mobile game background` | Owner's choice |
| 2026-12-06 | Left station: water butt and cans | By hand: the barrel and two watering cans carried over from `room-skyGarden.psd` | Photoshop (the pieces are Firefly ones made for the Condenser and the Sky Garden) | none new | As placed |
| 2026-12-06 | Middle station: standing grain and sickle | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a small patch of tall golden wheat with a sickle lying beside it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Right station: sheaves | One sheaf generated, cut out and copied twice, each copy turned; three set in a triangle | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one sheaf of golden wheat tied in the middle with twine, lying on its side, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice, three copies |

---

## room-bakehouse.png

The room inside the Bakehouse. Working file: `Ventorum Working Imagesoom-bakehouse.psd`, begun 2026-12-06 from `template-room.psd`.

The story, left to right: grain is ground to flour, the bread is baked, and the flatbreads are laid out. The first job was renamed from "Feed the oven" to "Grind the grain".

Variation numbers were not noted for this room; each is the one the owner chose.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-06 | Floor colour | By hand: a solid colour layer, `#B08A5E` | Photoshop | none | As made |
| 2026-12-06 | Terracotta tiles over the floor | Generated into a selection just inside the canvas edge with the room empty, scaled up to cover the canvas, opacity lowered over the solid colour | Photoshop, Generative Fill, **Firefly Fill & Expand** | `top-down view of a warm terracotta tile kitchen floor, flat colours, simple shapes, even lighting, mobile game background` | Owner's choice |
| 2026-12-06 | Left station: the hand mill | Generated into a selection over the left square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a round stone hand mill with a wooden handle and a pile of white flour beside it, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Middle station: the oven | Generated into a selection over the middle square, then cut out | Photoshop, Generative Fill, **Firefly Fill & Expand** | `a round brick bread oven with a glowing orange opening and a loaf inside, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Owner's choice |
| 2026-12-06 | Right station: flatbreads | One flatbread generated; the layer copied twice and each copy set to a different variation; three cut out and set in a triangle | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one round flat golden-brown flatbread, seen from directly above, flat colours, simple shapes, mobile game art, plain background` | Three variations, one per bread |

---

## All twelve rooms

Finished on 2026-12-06. Every generated part came from Adobe's Firefly Fill & Expand; nothing from a partner model was used.

