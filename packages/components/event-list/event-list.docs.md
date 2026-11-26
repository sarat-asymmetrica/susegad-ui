# Event list

`<sg-event-list>` holds `<sg-event-card>` elements and keeps the calendar sorted by time. It depends on `event-card` for clock calculations.

## Markup

| Element | What it is |
|---|---|
| a heading | the list's heading ("What's on") |
| `<sg-event-card>` | the events, in any order |
| `p.sg-event-empty` | optional: empty-state message. If omitted, defaults to "No upcoming events. Contact us for private bookings." |
| `p.sg-event-ask` | optional: call to action for an empty calendar (usually a WhatsApp link). Shown when JavaScript is disabled, so place it after the cards. |

The element adds `div.sg-event-upcoming` (upcoming cards) and `details.sg-event-before` (the drawer, with a `summary` such as "Past events (2)" and `div.sg-event-past`).

## Attributes

| Attribute | Values | Default |
|---|---|---|
| `now` | an ISO time to count from, for demos and tests; freezes the clock | the real clock |
| `timezone` | an IANA zone, the default for cards that omit one | `Asia/Kolkata` |
| `register` | `quiet`, `warm`, `playful` | inherited |

Event: `sg-event-list-change` `{ upcoming, past }`, fired when a card moves. `list.sync()` re-reads the clock; `list.clock()` returns the active reference time.

## Automatic sorting

- Upcoming events are sorted by start time, soonest first. Simultaneous events keep their document order. Events with unreadable dates sort last.
- An event moves to "Past events" once its end time passes (the end is exclusive). Without an `end` time, it moves once its calendar day ends.
- "Past events" stays collapsed until opened, shows its item count, lists the most recent first, and hides completely when empty.
- When no upcoming events remain, `.sg-event-empty` and `.sg-event-ask` appear and the list hides. While upcoming events exist, they stay hidden.
- A single timer manages the whole list, scheduled for the next transition and active only while the list is visible on screen. Scrolling back to it triggers an immediate sync.
- Cards inside a list do not run independent timers.

On a static site, call `partitionEvents()` from `event-card/event.core.js` at build time to render cards in sorted order before hydration.

## Registers

| | Look |
|---|---|
| quiet | a plain list, a ruled "Past events" row, an outlined ask link |
| warm | the empty state renders as a dashed blank ticket |
| playful | the empty message and heading use the handwritten display style |

Nothing moves except a card changing place.

## Accessibility

- `role="list"` and `role="listitem"` on the lists and cards.
- The drawer is a native `<details>`: Tab reaches it, Enter and Space open and close it, and contents are hidden and non-focusable while closed.
- The empty state is plain text.

### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.1.1 Non-text content | Meets | The list adds no images. Cards inside it carry their own art as `aria-hidden` drawings (see the event card's table). The empty state is text (`packages/components/event-list/event-list.check.mjs`: "the default words show"). |
| 1.3.1 Info and relationships | Meets | `event-list.check.mjs`: "the cards are a list for a screen reader (role list, role listitem)", past events sit in a native `<details>` labelled "Past events (1)", and with JavaScript off "every card shows in the order written, with its heading". |
| 1.4.1 Use of color | Meets | Past and upcoming events are separated by placement and text: past items live in the "Past events" drawer, labelled with the count (`event-list.check.mjs`: "what has happened is in a \"Past events\" drawer, labelled with how many"). |
| 1.4.3 Contrast (minimum) | Meets | `event-list.check.mjs`: "axe, light, all three registers: 0 violations" and the same in dark, and "axe with every \"Before\" drawer open (dark, warm): 0 violations", `color-contrast` included. Text roles are tested at 4.5:1 on every surface in `packages/tokens/tokens.test.js`. |
| 1.4.4 Resize text | Meets | Manual test, 2026-10-07: the demo with the root font size at 200 percent in three registers (1280 px wide), no sideways scroll and no clipped text (throwaway Playwright script). |
| 1.4.10 Reflow | Meets | `event-list.check.mjs`: "at 390 px the demo does not scroll sideways". Manual test at 320 CSS px, three registers, 2026-10-07: no sideways scroll, no element past the viewport. |
| 1.4.11 Non-text contrast | Meets | The only interactive parts of the list itself are the "Past events" drawer marker (text colour) and the focus ring (`--sg-focus`), tested 3:1 or more on every surface for every palette and theme in `packages/tokens/tokens.test.js`. Card parts are covered in the event card's table. |
| 1.4.12 Text spacing | Meets | Manual test, 2026-10-07: the WCAG text-spacing values (line height 1.5, letter 0.12em, word 0.16em, paragraph spacing 2em) injected on the demo in three registers, no clipped or overlapping text (throwaway Playwright script). No check in the repository asserts it yet. |
| 2.1.1 Keyboard | Meets | `event-list.check.mjs`: "Tab reaches \"Past events\" (N presses) with a focus ring; Enter opens it and Space closes it", and "the keyboard reaches the call to action in the empty state". The list itself is not a control. |
| 2.1.2 No keyboard trap | Meets | Manual test: `packages/components/event-list/event-list.js` binds no key handler; the drawer is a native `<details>` and the links are native, so Tab and Shift+Tab pass through. |
| 2.4.3 Focus order | Meets | Cards and the drawer follow document order (soonest first, then "Past events"); `event-list.check.mjs` Tabs to the drawer and to the empty-state call to action. Moving a card into the drawer never moves focus (`event-list.js` calls no `focus()`). |
| 2.4.4 Link purpose (in context) | Meets with author's part | The list writes no links. Links belong to the cards (see the event card's table) and the empty-state call to action (`packages/components/event-list/event-list.check.mjs`: "the keyboard reaches the call to action in the empty state"). Each link sits in a card named by its heading. |
| 2.4.7 Focus visible | Meets | `event-list.check.mjs`: "Tab reaches \"Past events\" ... with a focus ring"; the rule is in `packages/components/event-list/event-list.css`. |
| 2.4.11 Focus not obscured (minimum) | Meets with author's part | Manual test: `packages/components/event-list/event-list.css` has no `position: fixed` or `sticky`. A sticky header or banner added by the page can still cover a focused card link or drawer. |
| 2.5.3 Label in name | Meets | The drawer's name is its visible summary text, "Past events (N)", because the list sets no `aria-label` on it (`packages/components/event-list/event-list.js`). Link names are the cards' own text. |
| 2.5.8 Target size (minimum) | Meets | Manual test, 2026-10-07: no focusable control under 24 by 24 CSS px at 1280 px or at 390 px with touch, in all three registers, with the "Past events" drawer closed (throwaway Playwright script). |
| 4.1.2 Name, role, value | Meets | Native `<details>` for the drawer, `role="list"` and `role="listitem"` for the cards. `event-list.check.mjs`: axe with 0 violations in light and dark, with the drawer open, and with JavaScript off. |

**The page author owns:**

- The copy for every card and the empty state, in the language of the page, with `lang` on cards in another language (3.1.2).
- The heading level inside each card, so the list fits the page's outline.
- Sticky headers or banners that could cover a focused link or drawer (2.4.11).
- Background colours behind the list, if overriding tokens.
- Link text that clearly indicates destination, in cards and the empty state (2.4.4).

## Arriving and pressing

- Cards arrive once, on the tala: each lands on its beat of the sixteen-beat teental cycle (130 ms per beat, skipping the three silent beats). Only the first five stagger individually; the rest land with the fifth, capping the longest delay at 520 ms while keeping all cards in the accessibility tree from the start. CSS handles the stagger via `sibling-index()`; where unsupported, `core/arrive.js` applies the same delay. Warm eases in; playful settles with a spring. Quiet skips the stagger, and reduced motion disables movement.
- Cards inside the closed "Past events" drawer do not stagger; only upcoming cards do.
- Only arrivals animate. Newly added cards start from beat 1, while re-sorting or moving existing cards does not replay (`data-seen` tracks arrived cards).
- A press responds within a frame: no transition on press, easing back in under 150 ms. Quiet settles 1 px, warm shades toward ink, playful scales to 0.97 and releases on a spring. Reduced motion preserves the colour shift without movement; keyboard activation does not move the control.
