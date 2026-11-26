# Agenda (recipe)

Build a one- or two-day conference agenda recipe: sessions with start/end times, title, speaker, room, and track rendered in semantic HTML that remains complete without JavaScript. Display all times in India Standard Time (IST). With JavaScript, evaluate session phases against IST: active sessions display `"Now on stage, until 11:15 am"` and `aria-current="time"`; the next upcoming session within today or tomorrow displays `"Next, at 2 pm"` (or `"Next, tomorrow at 10 am"`); completed sessions remain readable in a softer text colour with visually hidden `"Finished"` text. Support parallel sessions and update a single plain `<p>` summary line (`"Between sessions. Next, at 2 pm."`). Wake once per minute via a single `setTimeout` aligned to minute boundaries (pausing when the tab is hidden), updating status text in place without replacing DOM nodes, moving focus, or firing live regions. Evaluate dates in `Asia/Kolkata` regardless of visitor time zone, and keep overnight sessions under their starting day. Pair text indicators with shapes (filled dot + left bar for active, outlined ring for next). Support three registers: `quiet` (ruled dividers), `warm` (elevated cards with handwritten status), and `playful` (outlined cards with tilted status pills).

Do not build this on `<sg-event-list>`, which hides completed items in a **Past events** drawer and labels them closed for booking. Reuse `core/intl.core.js` for IST calculations.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Single source of machine/human times | `<time datetime="…+05:30">` pairs | `sessionsOf(root)` parses start/end from `<time>` elements (`data-start`/`data-end` override if present); browser checks verify display text matches `datetime`. |
| IST time zone evaluation | `parseWhen(text, 'Asia/Kolkata')`, `clock`, `daysFrom`, `formatDate` | Computes Panjim wall-clock time consistently across visitor time zones. |
| Phase evaluation | `phaseOf(now, { start, end })` | Inclusive start, exclusive end; sessions lacking an end time never mark `"Now on stage"`. |
| Pure schedule projection | `agendaState(sessions, now)` | Computes overall state, summary status sentence, and per-session labels in Node. |
| Relative start formatting | `whenWords(now, start)` | Formats `"at 2 pm"`, `"tomorrow at 10 am"`, or `"Sun 15 Nov at 10 am"`. |
| Minute-boundary updates | `setTimeout` + `visibilitychange` | Schedules the next minute turn only when the page is visible and skips DOM writes when unchanged. |
| Stable focus & DOM identity | In-place text updates | Pre-creates status `<p>` elements once and updates `textContent` in place. |
| Non-intrusive summary | Plain `<p>` (no `role="status"`) | Summary line sits in reading order without triggering unsolicited screen-reader announcements. |
| Fixed-time preview | `?now=2026-11-14T10:40` or `mountAgenda(root, { now, tick: false })` | Overrides `Date.now()` for demos and automated checks. |

## Accessibility

- Every phase is conveyed in text: `"Now on stage, until 11:15 am"`, `"Next, at 2 pm"`, and visually hidden `"Finished"`.
- Active sessions carry `aria-current="time"`.
- Times use `<time datetime>` with `+05:30` offsets and an `IST` `<abbr>`.
- Finished sessions lower foreground contrast softly without reducing element opacity.
- No live regions, focus jumps, or continuous animations.
