# Margin figure

## The prompt

Make a web component for a margin figure: one small drawing beside one line of text, standing in the page's margin. Its attributes are `src`, `alt`, `for` (the id of the block it stands beside) and `absent`; the line is a child with `slot="line"`. On a wide screen, when the space beside the named block holds a whole 144 px column plus a 24 px gap and a 16 px page edge, place it in that margin level with the top of the block, one gap clear of the block's edge, taken out of the flow with `position: absolute` so it never moves the text; try the start side first, then the end side. When there is no room, or no block by that id, leave it as a strip in the flow, where the author put it, so it never overlays content. `absent` renders nothing at all: `display: none`, no box and no reserved space, and an absent instance does not hold the page. A page holds one: a second instance renders nothing (`data-state="refused"`) and logs one console warning, once; the first stays. Draw the image decorative (`alt=""` and `aria-hidden="true"`) unless `alt` names it, and refuse a `src` that could run script. It never moves, in any register, and uses no blend mode: take artwork with a real alpha channel, because `position: sticky` on an ancestor isolates `mix-blend-mode` and gives a multiplied drawing a white box. Without script the line stays readable as a strip. Keep the decision in a pure core (placement, offsets, the one-per-page rule, the image model) with Node tests.

## Words to code

| When you say | Technique | What happens |
|---|---|---|
| in the margin beside the block | `placement()` | Measures the `for` block with the figure in the flow, then picks `left`, `right` or `strip` from the room (column 144 + gap 24 + edge 16, start side first). |
| level with the top of the block | `offsets()` | Top equals the block's top; the figure ends one gap before the block (or starts one gap after it); never inside it. |
| never overlays content on a phone | strip | No room gives `data-state="strip"`: a flex row in the flow with the image and the line. |
| absent leaves no box | `[absent]` | `display: none !important`; the element builds no image and holds no slot. Measured: 0 x 0, and the next block's top is where it is with no element. |
| a page holds one | `claim()` and `standing()` | The first instance takes the page's slot; a second is `refused`, renders nothing and warns once. |
| decorative unless named | `imageModel()` | Empty or missing `alt` gives `alt=""` with `aria-hidden="true"`; an `alt` makes it an image with that name. |
| artwork with a real alpha channel | no blend | No `mix-blend-mode` anywhere; the check reads the empty corner of the drawing as the paper, in a sticky ancestor too. |
| still in every register | CSS only | The skins mount nothing; the registers change the line's rule and type, and the playful drawing hangs 3 degrees off true. |

## Registers

| | Line | Drawing |
|---|---|---|
| quiet | a hairline rule beside it (above it in the margin) | level |
| warm | display face, italic, a double rule above | level |
| playful | a dashed laterite rule under it | hung -3 degrees, still |

None of them moves.
