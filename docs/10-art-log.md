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
- Source files (`.psd`) are kept outside the repository, in `C:\Users\ksdon\Desktop\projects\Skybound-art\`.

---

## room-driftNet.png

The room inside the Drift Net. Working file: `Skybound-art\room-driftNet.psd`. Canvas 1200 × 800 px from `docs/art-templates/template-room.png`.

| Date | Part | How it was made | Tool and model | Prompt | Kept |
|---|---|---|---|---|---|
| 2026-12-05 | Floor | By hand: a solid colour layer, `#9C7B55` | Photoshop | none | As made |
| 2026-12-05 | Middle station, "Haul in and sort" | Generated into a selection over the middle green square, on a layer above the floor | Photoshop, Generative Fill, Adobe tab, **Firefly Fill & Expand** | `top-down view of fishing nets heaped on a wooden deck, coils of rope, flat colours, simple shapes, mobile game art` | Variation 1 of 3, as generated |
| 2026-12-05 | Left station, "Cast the nets" | Generated into a selection over the left green square | Photoshop, Generative Fill, Adobe tab, **Firefly Fill & Expand** | `top-down view of fishing nets stretched over a wooden rail at the edge of a deck, pieces of driftwood caught in the nets, open sky beyond the rail, flat colours, simple shapes, mobile game art` | Variation 1 of 9. Its upright boards were then replaced: see the next two rows |
| 2026-12-05 | Left station: the boards cleared out of the net | Generated into a lasso selection over the boards, inside the frame. (An earlier attempt to regenerate them as scattered driftwood kept producing a fence, six times, and was thrown away.) | Photoshop, Generative Fill, **Firefly Fill & Expand** | `empty fishing net over open blue sky, top-down view, flat colours` | Variation 1 of 3: the net sagging at the bottom |
| 2026-12-05 | Left station: the driftwood in the net | One log generated on empty floor, cut out with Select Subject, then copied four times and placed, turned and resized by hand | Photoshop, Generative Fill, **Firefly Fill & Expand** | `one short weathered driftwood log lying on its side, seen from directly above, flat colours, simple shape, plain background` | Variation 3 of 3 (the pale one), four copies |

### What was learned making this room

- Generative Fill continues what is around the selection. Asked for scattered wood inside a frame with a rail, it drew a fence every time. Rewording did not help.
- What worked: generate the thing alone on empty floor, cut it out, and place copies by hand.
- Regenerating a part is done by selecting only that part; the layer underneath is kept, so nothing is lost by trying.
