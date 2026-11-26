# Agenda (recipe)

A one- or two-day conference schedule with rooms and tracks that highlights live and upcoming sessions. Semantic HTML carries the full schedule and IST times without JavaScript; client scripts add live `"Now on stage"` and `"Next, at 2 pm"` indicators alongside a quiet summary status line.

The event, speakers, talks, and times in `index.html` are **sample content**. Replace them with confirmed event details before publishing.

## Usage

```html
<link rel="stylesheet" href="susegad/recipes/agenda/recipe.css">

<section class="sg-agenda" id="agenda" aria-labelledby="agenda-h">
  <h2 id="agenda-h">Agenda</h2>
  <p class="sg-agenda-zone">All times are in India Standard Time (IST).</p>

  <section class="sg-agenda-day" aria-labelledby="d1">
    <h3 id="d1"><time datetime="2026-11-14">Saturday 14 November</time></h3>
    <ol class="sg-agenda-sessions">
      <!-- the two <time datetime> values drive the schedule logic; id is the deep-link target from speaker cards -->
      <li class="sg-session" id="storybook-reader">
        <p class="sg-session-time"><time datetime="2026-11-14T10:30:00+05:30">10:30 am</time> to <time datetime="2026-11-14T11:15:00+05:30">11:15 am</time> <abbr title="India Standard Time">IST</abbr></p>
        <h4 class="sg-session-title">Konkani voice-interactive storybook reader</h4>
        <p class="sg-session-who">Priyanka Naik</p>
        <p class="sg-session-where"><span class="sg-session-room">Main hall</span> <span class="sg-session-track">AI for Kids</span></p>
      </li>
    </ol>
  </section>
</section>

<script type="module">
  import { mountAgenda } from 'susegad/recipes/agenda/recipe.js';
  mountAgenda(document.getElementById('agenda'));
</script>
```

Each session writes its start and end times in `<time datetime="2026-11-14T10:30:00+05:30">` alongside human-readable labels (`10:30 am`). Keep both synchronised; the browser check verifies that display text matches the `datetime` attribute. Sessions spanning midnight carry the next day's date in the end `datetime` and note `"after midnight"` while remaining grouped under their starting day. (`data-start` and `data-end` attributes on `<li>` still work and take precedence if supplied.)

## Status & session states

| Schedule state | Session label | Summary status line |
|---|---|---|
| Before event starts | none | `"The agenda starts Sat 14 Nov, at 9:30 am IST."` |
| Today or tomorrow, nothing live | `"Next, at 9:30 am"` or `"Next, tomorrow at 9:30 am"` | `"The agenda starts ..."` |
| Session active | `"Now on stage, until 11:15 am"` (all parallel sessions) | `"2 sessions are on stage now. Next, at 12:30 pm."` |
| Between sessions | `"Next, at 2 pm"` | `"Between sessions. Next, at 2 pm."` |
| After final session | `"Finished"` (screen-reader only) | `"That was the last session."` |

Start times are inclusive and end times are exclusive: at `11:15:00`, a `10:30–11:15` session marks as finished. Sessions without an end time never enter the `"Now on stage"` state. `"Next"` labels appear only within today or tomorrow so distant events do not read as imminent.

Visual state indicators pair text with shape: a filled dot and left bar mark active sessions, and an outlined ring marks `"Next"`. Finished sessions use a softer foreground colour rather than reduced opacity so earlier sessions remain legible.

## Behaviour

- **IST time zone:** Dates and times evaluate in `Asia/Kolkata` via `core/intl.core.js` regardless of the visitor's local time zone. A visitor in New York at 8:10 pm on the 13th sees `"Next, at 9:30 am"` because it is 6:40 am IST on the 14th in Goa.
- **Minute-level updates:** A single `setTimeout` wakes just after each minute boundary while the tab is visible and updates on `visibilitychange` when returning to the tab, avoiding `requestAnimationFrame` or polling intervals.
- **Preserved focus:** Updates write into pre-created status elements without replacing DOM nodes, keeping keyboard focus intact.
- **Non-intrusive status:** The summary line is a plain `<p>` rather than a live region so screen readers encounter it naturally in reading order instead of receiving unsolicited minute-by-minute interruptions. Active sessions carry `aria-current="time"`.
- **Without JavaScript:** Every session and IST time remains readable in full; only the live `"Now"` and `"Next"` indicators are omitted.

## Previewing a timestamp

Append `?now=2026-11-14T10:40` to the demo URL to preview a specific IST timestamp, or pass a custom clock in code: `mountAgenda(root, { now: () => ms, tick: false })`.

## Why not `<sg-event-list>`

`<sg-event-list>` collapses completed events into a **Past events** drawer and labels past items as closed for booking. A conference agenda keeps morning sessions visible in place so attendees arriving later in the day can browse the full schedule. Both share `core/intl.core.js` for IST date and time math.

## Registers

| Register | Presentation |
|---|---|
| `quiet` | Ruled dividers between sessions, body-size status text |
| `warm` | Elevated session cards, accent tint on active sessions, handwritten status labels |
| `playful` | Outlined rounded cards, tilted status pill (filled when active), dashed borders on finished sessions |

No motion or interactive buttons are used in any register.

## Deep-linking from speaker cards

Speaker talk links target each session's `id` (`#storybook-reader`). Targeted sessions apply `scroll-margin-top` clearance and a 2 px outline that remains visible in forced-colours mode.

## Localisation

Schedule status copy lives in `recipe.strings.js` (`BY_LANG` for `en`, `gom-Deva`, and `gom-Latn`, per decision 0025) and follows the nearest `lang` attribute. Missing keys fall back to English tagged with `lang="en"` for screen readers. Formatted clock times (`"9:30 am"`) and day names (`"Sat 14 Nov"`) come from `core/intl.core.js` (`?lang=gom-Deva` previews the Konkani UI copy on the demo page).

Keep status copy calm and factual: no countdown timers or urgency phrasing.
