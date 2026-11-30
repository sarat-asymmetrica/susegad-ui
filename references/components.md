# The components

*Reference file for [`SKILL.md`](../SKILL.md), split out in rung 7 of docs/requests/2026-09-28-open-the-door.md so the top file stays short. Content moved verbatim; nothing here is new.*

## 6. Use the components

Components are light-DOM custom elements that wrap and enhance a native element, or a plain status region where no native element fits. The native part carries the meaning, the keyboard and the form behaviour, and it works without JavaScript. The drawing a register adds is `aria-hidden` decoration. Each component's folder has a `.docs.md` with every attribute and a `.prompt.md` with its prompt and map.

```sh
node <path-to-susegad-ui>/packages/cli/bin/susegad.mjs add progress toast field-note
```

Component items are named after their folder. `add` brings `core-component`, `core`, `tokens` and anything else each one needs. On the page, link the component's CSS and import its module:

```html
<link rel="stylesheet" href="src/lib/susegad/components/progress/progress.css">
<script type="module" src="src/lib/susegad/components/progress/progress.js"></script>
```

The list below is generated from `registry/registry.json` by `node tools/skill-inventory.mjs` (never hand-edited; `--check` catches it going stale): the current, complete set, not an example few.

<!-- inventory:component:start -->
- **accordion** -- FAQ accordion built on native details and summary: each summary is a native toggle supporting Tab, Enter, and Space, and items sharing a name form an exclusive group. Adopts the host name attribute for unnamed children and tracks open item counts. Quiet uses hairline rules and a thin chevron; warm renders the marker in the handwritten style with a soft slide; playful sets questions in the handwritten style and flips a seeded glyph with a spring.
- **action-menu** -- Button with popovertarget paired with a popover menu of links and buttons that opens, closes, and activates items natively without JS. When JavaScript loads, adds the ARIA APG menu-button keyboard model (roving tabindex, arrow keys, Home/End, typeahead) and a teental-staggered entrance. Quiet is a ruled list; warm is ink-ruled; playful is stamped.
- **badge** -- Short status label where text carries meaning alongside a distinct per-tone shape and colour. Quiet sets text inside a hairline rule; warm draws a hand-inked outline in the tone colour; playful adds a tinted chip with a kolam flower corner motif. Busy badges breathe or rotate, pausing in quiet and under reduced motion.
- **banner** -- Page-top announcement banner ('Closed for the monsoon, back 1 October'). Markup lives inside the element so content renders with JavaScript disabled. Dismissals persist per visitor in localStorage (wrapped in try/catch), and announce() speaks new banners once per session. Supports an IST expiry date (until) and automatic localized date formatting inside empty <time datetime> tags in English or Konkani via core-intl. Quiet is a hairline strip; warm draws a seeded pencil rule; playful adds paper bunting.
- **bloom** {avatar, count, decoration, flower, greeting-card, marigold, phyllotaxis, placeholder-avatar, zendu} -- A flower head laid out with Vogel's model and rendered as SVG (starting with the zendu marigold). Each floret sits at i times the golden angle and radius sqrt(i), keeping density even without overlaps and keeping existing florets fixed as new ones are added. Each floret maps 1:1 to a count (37 people, 37 florets, with the numeric total beside it), grows floret by floret, or seeds uniquely from a name (seed-from). Quiet renders static single-ink dots. Warm renders static ruffled petals in the zendu palette. Playful animates growth outward from the center via CSS (sibling-index() with a --i fallback) and shivers the outer ring on press. Reduced motion and Save-Data show the finished head. Caps at 400 florets. Works under a strict Content-Security-Policy.
- **bubble** -- Speech, thought, and shout bubbles wrapping standard paragraphs. Quiet renders a hairline callout with a CSS tail. Warm draws a hand-inked bubble and flows text line by line into the shape via the type tier; playful adds a heavier stroke, shadow, tilt, torn shout edge, and tail pop. Text remains selectable DOM text (line spans or CSS shape-outside for reduced motion), speakers are labelled for screen readers, and oversized content grows or falls back to flow layout without clipping.
- **button** -- Native <button> or <a href> enhanced with a register-specific outline overlay: quiet draws a hairline outline; warm renders a hand-inked outline that subtly boils on hover or focus; playful presents a stamped chip that depresses and blooms an ink ring on release. Forced colours restore the browser's native control.
- **chat-thread** -- Accessible message thread rendered as a semantic list with build-time redaction for phone numbers, emails, and names. Quiet is a ruled transcript; warm uses hand-inked speech bubbles on paper; playful bounces messages in on scroll. Supports paper note messages (with left rule, source line, footer signature, and grave variant), channel-change headers, quoted replies, spoken reactions, and a multipart composer that preserves focus across htmx swaps.
- **check** -- Native checkbox wrapper with form submission, validation, and Space support with or without JavaScript. Quiet renders a hairline CSS box and tick; warm sketches four crossing pencil strokes with a hand-drawn tick; playful stamps a bold tick with ink texture. Supports indeterminate and select-all states, plus forced-colors fallback.
- **combobox** -- Text input with autocomplete suggestions. Falls back to native input list and datalist when JavaScript is disabled; when active, provides an ARIA APG editable combobox with a listbox popover, full keyboard support, and fuzzy matching across accents, legacy place names, Indic scripts, and phonetic spellings. Warm renders an ink-ruled list over the paper field; playful uses a stamped box with stamped chips.
- **connecting** -- Live connection status indicator with spoken state announcements. Quiet shows a static dot; warm and playful animate fireflies that blink independently while connecting and synchronize via Kuramoto coupling once connected, dimming when offline.
- **consent** -- DPDP-oriented consent notice for forms: states what is collected, why, retention period, contact address, withdrawal instructions, and a complaint line, ending with an unticked required checkbox. Unfilled attributes render as highlighted [placeholders] with a console warning. Includes renderConsent() for static HTML, English and Konkani (Devanagari and Romi) strings, and three registers (hairline block, pencil frame, and perforated ticket). Draft starting point; obtain legal review before production use.
- **cutout** -- Die-cut paper pop-up wrapper for transparent PNG, WebP, and inline SVG silhouettes: adds handmade paper margins, cardstock thickness edges, grounded hinge shadows, fold-flat controls, and playful pointer tilt.
- **data-table** -- Sortable, horizontally scrollable native <table> named by its <caption>. Columns marked data-sort toggle aria-sort buttons through ascending, descending, and source order; data-money cells format Indian currency grouping (125000 as ₹1,25,000, crore-aware) in tabular figures; narrow viewports scroll inside a focusable region without page overflow. Quiet uses hairline rules; warm adds a hand-drawn header rule; playful adds tinted zebra striping.
- **date-range** -- Check-in and check-out date range picker backed by two native date inputs that submit without JavaScript. When enhanced, renders a two-month APG date-grid calendar with availability, turnover days, and rate rules from the booking kernels, connects kernel validation reasons to native input validity, and draws selection ink and a season ribbon in warm and playful registers.
- **depth-photo** -- <sg-depth-photo>: renders an image and its depth map as a 3D stage while keeping the child <img> and its alt text intact for accessibility. The live three.js tier racks focus by depth with circle-of-confusion gathering, dollies with parallax, and animates masked water; the 2D fallback (quiet, reduced motion, low-memory devices, or missing WebGL) renders the same static frame with focus control. Implements the frame contract for exact-frame export.
- **dialog** -- Modal built on native <dialog>: showModal() traps focus and blocks background content, Escape dismisses, and focus returns to the trigger. Any element with data-sg-dialog opens it, falling back to a standard link when JavaScript is disabled. Quiet uses a plain dimmed backdrop; warm and playful render the full-bleed Carepa surface behind a floating card while open.
- **doodle** {divider, food, section-break, spot-art} -- Single-line marker-style food illustrations (spaghetti fork, ravioli, gnocchi, lemon, tomato, basil, whisk, rolling pin, wheat, steaming bowl) drawn in currentColor. Inline SVG with one or two unfilled strokes, plus a band mode for seeded section dividers. Quiet is a static hairline; warm draws itself in on scroll with a gentle boil; playful uses a bolder stroke and wiggles on interaction. Works under strict Content-Security-Policy.
- **drawer** -- Edge-sliding panel (start, end, top, or bottom) built on the native <dialog> showModal() contract so focus is trapped, Escape dismisses, and focus returns to the trigger. Quiet is a hairline panel; warm renders a deckled-edge paper panel over the Carepa surface; playful adds brighter contrast and times the slide to the Teental cycle's first beat.
- **empty** -- Displays an empty state with a heading, context on what will appear here, and a primary action, exposed as a named region. Quiet shows a hairline drawing; warm sets the Paus rain scene beside the text, drifting slowly; playful makes the scene interactive. The scene loads only when rendered in warm or playful.
- **erratum** {correction, correction-slip, erratum, pinned-notice, revision-note} -- A pinned correction slip overlaid on a page showing the previous statement, corrected text, reason, impact, issuer, and date. Clicking Mark as read collapses the slip to one summary line while preserving the original content and full correction in the DOM. Uses role=status with one-time announcement on initial render, plus a static variant="public" for printed pages without a toggle button. Readable in place without JavaScript via native <dl> markup, using flat paper styling with no border radius, shadow, or animation (warm and playful apply a static transform tilt that stays unchanged under reduced motion).
- **event-card** -- Event card for a workshop, class, supper club, or pop-up: kind, title, date and time, venue, itinerary, price per person, and booking link. Reads the clock in the venue's time zone and displays whether the event is upcoming, today, live, or ended; shows seats left only when seats-left is set, sold out when 0, and removes the booking link once ended. Quiet is a ruled card; warm is a perforated ticket with a stub; playful tilts the stub slightly on hover or focus.
- **event-list** -- Calendar of event cards that stays sorted by time: upcoming events appear at the top (soonest first), past events move into a collapsed Past events drawer (native details), and an empty calendar displays a message beside your call to action. A single visibility-aware timer moves cards automatically as events end. Quiet is a ruled list; warm renders the empty state as a blank ticket; playful uses the handwritten display style.
- **field** -- Ruled input, textarea, and select wrapper built over native form controls with full typing, autofill, validation, and submission without JavaScript. Quiet uses a hairline rule over a writing well; warm draws a seeded pencil rule that inks across on focus and tracks text length, with a laterite margin on textareas; playful animates accent ink on twos while typing. Announces maxlength counts near the limit and supports look="paper" for borderless paper styling.
- **field-note** -- Validation, hint, and blank-state note rendered beneath form controls. Syncs with Constraint Validation (or displays server messages), defers errors until blur or submit, manages aria-describedby and aria-invalid, and focuses the first invalid control on submit. Quiet shows compact danger text; warm sets a margin note with a seeded pencil arrow; playful adds a wavy underline. Also supports tone="blank" for unconfirmed values without error styling.
- **file-drop** -- Native file input enhanced with drag-and-drop, accept/size/count validation, a file list with Remove buttons, and polite status announcements. Falls back to the browser file input without JavaScript. Quiet draws a ruled drop zone; warm animates a letter entering a pillar post box; playful drops it in with a spring thunk.
- **folio-diagram** -- Text-to-SVG diagrams compiled at build time from a compact line syntax (`Guest -> Portal: books`). Renders static SVG with an accessible text description generated from the same source so diagrams read and print without JavaScript. Automatically routes back-edges around nodes and pairs edge labels or numbered step badges cleanly. `<sg-diagram>` adds edge draw-in animations, moving flow dots, keyboard step-through, live register switching, and responsive portrait layout below ~12 px text scale (`quiet` uses hairlines; `warm` and `playful` render hand-inked strokes).
- **form** -- Native form wrapper that wires field notes, summarizes validation errors, focuses the first invalid control, and tracks async submission via sg-submit or fetch. Announces sending, sent, and failed states in a polite live region. Quiet renders text only; warm and playful add a loader and stamp on submit, plus an error toast on failure. Falls back to native browser validation and submission without JavaScript.
- **gallery** -- Consent-first photo gallery: slots with consent="pending" render a corner-framed placeholder, caption, and count ("2 photos, coming soon") without loading the image; consented photos open larger in a native dialog. Quiet uses hairline frames; warm draws seeded hand-ruled photo corners; playful gives each slot a slight seeded tilt.
- **hand** -- Authorship and tone styling (`printed`, `pencil`, `ink`) via a `hand` attribute on any element with zero JavaScript required: `printed` is upright and attributed, `pencil` is grey italic and signed, and `ink` is dark and upright. The `<sg-hand-line>` element enforces an immutable text signature on pencil lines, flags mixed hands within one line, and supports optional muted source attribution. Warm register adds a subtle pencil hatch solely to pencil lines.
- **holdup** {full-screen, fullscreen-dialog, holdup, present-document, show-someone} -- Full-screen presentation modal for a document. A button opens a native modal dialog filling the viewport and moves the child element in and back without cloning: numerals scale to 24 px or larger on high-contrast paper and ink, with no chrome, no motion in any register, and no sound. Tapping the backdrop, pressing Escape, or pressing Enter or Space on the dialog closes it and returns focus to the button, while links inside the child remain clickable. Respects safe areas, locks page scroll, and restores the page unchanged. With JavaScript disabled, no controls are created and the child remains readable in place.
- **issue-card** -- A sealed public document rendered from JSON using the consumer's data shape: displays the current level and any listed windows ('no figure' in faint ink when absent), a source line under each row, pending items, a title band between two rules, a footer with the code, verification address, and seal, plus slots for custom artwork. Rejects second-person wording and caller-specified forbidden words, uses no border radius, shadow, or motion, holds 7:1 contrast, and formats for A6 or A4 print or a 1080 x 1350 image.
- **kaavad** -- Hinged storytelling cabinet whose nested lacquered wooden doors swing open layer by layer to reveal inner wings and a central sanctum, with flat accessible fallback in quiet and reduced motion.
- **lang** {hreflang, i18n, konkani, language, language-switcher, multilingual, translate} -- Language switcher rendered as a row of links to localized pages (English, कोंकणी, Konknni), with hreflang, lang, and aria-current. Works with JavaScript disabled for SEO and screen readers; when active, fills missing markup and optionally remembers the last selected language without redirecting. Includes helpers for head hreflang links and localized URLs. Quiet uses hairline dividers; warm adds a handwritten pencil underline; playful styles links as stamped tabs.
- **ledger-statement** {double-underline, key-figure, ledger-statement, ruled-lines, statement, total} -- A statement formatted as a ledger line item: one sentence per ruled line, with the key figure set in the display face and double-underlined like a totalled column, replacing a large KPI number above a small label. The double underline is painted as the figure's background in em units rather than a border, so it wraps with the figure and keeps consistent thickness, spacing, and baseline alignment at 200% zoom. The figure slot accepts preformatted text or numbers (formatted with Indian grouping and rupee signs). Screen readers read plain sentences with no table semantics or duplicate announcements. Renders as static HTML without JavaScript and has no border radius, shadow, or motion.
- **leporello** -- Concertina Z-fold pleated brochure and panoramic map: alternates mountain and valley facets with directional crease shading, drag-to-unfold interaction, and flat accessible fallback in quiet and reduced motion.
- **link** -- Wraps a native <a href> with a register-specific underline: quiet uses a hairline underline; warm animates an ink stroke on hover or focus; playful draws a continuous kolam wave with a knotted loop. Forced colours restore the browser default underline.
- **loader** -- Polite live status region announcing what is loading beside a compact indicator: three pulsing dots in quiet, a light tracing a kolam in warm, and a spinning bambaram in playful. Never estimates percentage completion.
- **margin-figure** {aside-drawing, figure-beside-text, margin-figure, margin-illustration, side-picture} -- A small illustration and caption positioned in the page margin alongside a target block. On wide screens it renders in the margin level with the `for` block's top, out of normal flow so body text does not shift; on narrow viewports or without margin space it renders inline as a strip without overlapping text. `absent` suppresses rendering entirely with zero reserved space. Limited to one active instance per page: subsequent instances render nothing and log one console warning. Decorative (`alt=""`, `aria-hidden`) unless given explicit `alt` text. Static across all registers with no blend modes, requiring artwork with a genuine alpha channel.
- **menu** -- Mobile-ready menu and price list for food businesses. Renders a semantic HTML dish list with Indian rupee formatting, units, dietary tags, and availability status that works without JavaScript; adding orderable attaches native quantity steppers, a polite live total bar, and sg-change events. Quiet sets a typeset list with leader dots and tabular figures; warm adds a hand-ruled double frame and script headings; playful renders dish cards with price pills, tag chips, and animated count settles.
- **month-grid** {bookings-by-month, counts-by-month, jobs-by-month, month-grid, orders-by-month, year-and-month-table} -- Monthly counts across years rendered as a semantic HTML table: one row per year, one column per month, one numeric count per cell, and 'No figure' where the count is null. Displays exact input values without computed totals, averages, trend lines, shading, or default captions. On narrow viewports, month headers shorten to single letters visually while keeping full month names in visually hidden text for screen readers. Figures use tabular numerals and Indian grouping. Oversized grids scroll horizontally inside a focusable container. Renders as static HTML without JavaScript and has no motion in any register.
- **notice** {correction, dated-notice, notice, notice-slip, why-you-are-seeing-this, withdrawn-notice} -- A dated notice slip showing issue date, effective date, summary, source with date, and a perforated 'Why you are seeing this' section built from the user's own settings. Static paper layout with no badge, count, or dismiss button. A withdrawn slip stays full-size with strikethrough text, a Withdrawn stamp and date, and sits directly beneath the correction that withdrew it, alongside a short note on what changed. New notices added to an existing tray are announced once through a polite status region; redraws, attribute updates, and corrections inserted above an existing slip stay silent. Renders as static HTML without JavaScript and has no border radius, shadow, or motion.
- **now-note** -- Short dated status note with an availability badge, relative timestamp, and an automatic out-of-date warning once past its stale-after threshold. Quiet is a dated line; warm is a handwritten sticky note; playful is a framed café chalkboard.
- **ornament** {calm-state, foot-border, hairline, loading-mark, ornament, section-rule} -- A rule, repeating border, or still loading/status mark that renders custom SVG or image artwork, falling back to a plain 1 px hairline when no artwork is provided or loading fails. `kind="rule"` centres a motif on a hairline; `kind="border"` tiles whole motifs flush across the container width without clipping and recalculates on resize; `kind="still"` reveals once on first intersection in at most 1.2 s without looping, or renders static immediately under `prefers-reduced-motion` and `quiet` (subsequent still instances in the same view stay static). Purely decorative (`aria-hidden="true"`, non-focusable) with no bundled artwork.
- **otp** -- One-time passcode input. Falls back to a single native input with autocomplete="one-time-code" and numeric keypad when JavaScript is disabled. When active, the input sits transparently over aria-hidden digit boxes supporting overwrite, backspace navigation, and digit-only paste across Latin and Indic numerals. Quiet uses plain boxes; warm uses double-frame stamp boxes; playful tilts each digit stamp.
- **outcome** {chips, log-entry, one-tap, outcome, radio-group} -- One-tap outcome chips built on a native radio <fieldset> with a <legend>, 48 px targets, native arrow-key navigation, and form submission without JavaScript. Accepts options as text (newline or pipe separated) or authored markup. A designated quiet option is marked via data-quiet without visual distinction: every chip shares identical colours in both unselected and selected states across all registers, palettes, and themes. Labels render as plain text, and registers adjust corner radius and border weight only.
- **pata** -- Unrolling painted narrative scroll held between turned wooden rollers whose thicknesses transfer physically with progress, with curl shading, drag-to-unroll, and vertical chapter fallback in quiet.
- **person-card** -- Profile card displaying a member's name, role, current project, and link. Renders initials derived by person.core.js unless a consented photo is explicitly supplied in markup. Quiet uses a hairline card with a plain disc; warm uses a soft card with handwritten initials; playful seeds the disc colour and tilts slightly on hover or focus.
- **plate** -- Living photo and artwork plate: applies paper grading, seeded deckled edges, an ink-to-wash colour reveal, and transparent atmosphere overlays (sunbeam, rain, steam) over authored photography.
- **player** -- The Susegad player: enhances a native video or audio element with a drawn scrubber, captions in our type, a poster that is a scene's still, WebGL video treatments (ink, halftone, duotone, riso) and timed ink annotations on the moving frame. Content sound plays only on its own play press.
- **popover** -- Trigger and native [popover] where popovertarget handles open, close, focus, and light-dismiss regardless of JavaScript. Quiet is a hairline card; warm is an inland-letter card with a folded corner; playful adds a dashed postmark. Uses CSS anchor positioning where supported with a pure placement() fallback.
- **postcard** -- Project showcase card displaying title, location and year with status badge, one-line problem summary, build notes, and outcome. Stretching the heading link across the card gives a single tab stop without nesting. Status stamps are opt-in via status-style="stamp". Quiet is an index card; warm is the back of a deckled picture postcard with a postage square and optional postmark; playful tilts and flips on hover or focus (lying flat on touch and reduced motion).
- **progress** -- Enhances a native progress element. Quiet styles the bar as a pencil hairline; warm traces a kolam proportional to the value, closing at 100%; playful fills a cutting-chai glass with tea. Updates only when the value changes, and displays status text when indeterminate.
- **qr** {payment, qr, ticket, upi, wifi} -- Zero-dependency QR code encoder and renderer (numeric, alphanumeric, and UTF-8 byte modes, versions 1-40, levels L-H, all eight masks) paired with selectable fallback text such as a UPI link, ticket ID, or Wi-Fi password. Renders a single SVG path on a high-contrast light plate in dark mode and forced colours. Quiet uses a white plate; warm draws a hand-ruled paper frame; playful adds block-print studs and animates the frame once.
- **quote** -- Pull-quote or testimonial inside a native <figure> displaying quote text, attribution, role, business, and an optional source link. Quiet pairs text beside a hairline rule with small-caps attribution; warm renders a handwritten margin note with a pencil bracket; playful enlarges the quote beneath a hand-drawn quotation mark that inks in once.
- **radio** -- Native radio group inside a <fieldset> with standard arrow-key navigation, single selection per name, and form validation with or without JavaScript. Quiet draws hairline CSS circles; warm draws pencil circles and circles the selection in a leaning ink oval; playful renders a four-petalled kolam flower. Supports forced-colors fallback and look="pill" for equal-weight 48 px pill targets.
- **reach** -- Contact block wrapping an <address> with email and WhatsApp links (via mailtoLink and waLink), a progressive copy-number button that mounts only when the Clipboard API is available and announces status text, and optional response-hour notes. Quiet uses ruled lines; warm renders an inland airmail card that stays light at night; playful adds a tilted rubber-stamped double border.
- **receipt** {back-pages, balance, credits, deletion-receipt, purchase-receipt, receipt, statement-of-account} -- A chronological ledger of grants, purchases, and usage with a balance summary line, plus a single time-stamped receipt layout for individual transactions such as deletions or purchases. Structured as an ordered list with hairline-separated date columns and right-aligned tabular numerals rather than a multi-column pricing table. Entry kind labels (Granted, Bought, Used) alone distinguish additions from deductions without colour, signs, or icons. Timestamps include full seconds and explicit time zones so values stay identical across client time zones; counts use Indian digit grouping and currency uses rupee formatting. Nothing is computed from entries. Renders as static HTML without JavaScript and has no border radius, shadow, or motion.
- **scroll-section** -- Viewport-driven scroll progress section following the Ghat plate's scroll arithmetic. Uses IntersectionObserver plus a scroll safety net for fast jumps to update CSS progress and child <sg-scene> attributes; includes a CSS-only reveal layer (.sg-scroll-reveal) powered by animation-timeline: view() where supported. Quiet and reduced motion skip scrubbing and show the scene's static frame.
- **seal** {date-stamp, seal, sealed-document, stamp, verify} -- An SVG date-stamp seal marking verified documents: document name along the top arc, formatted date in the centre, document number below, and truncated verification hash along the bottom arc. Uses measured typography (tightening letter-spacing, stepping down font size, and truncating with an ellipsis while preserving the full name in `<title>`) in laterite ink on cream, static across all registers. Enforces input caps (120 characters for names, 40 for numbers), rejects bare numeric timestamps, and sanitizes `idPrefix` values. Also exports 512 px square plain and maskable icon rendering.
- **select** -- Native <select> wrapper preserving keyboard navigation, ARIA combobox semantics, and form submission. Where customizable select is supported, CSS styles the trigger, caret, and picker: quiet draws a hairline box and panel; warm sets the control over the field's hand-drawn pencil rule and underlines selected values; playful adds a stamped box with an accent caret and stamped option chips.
- **series-row** -- A dated metric row for lists: displays a label, unit-formatted value, change with arrow, sign, and spoken text since a date, source attribution with retrieval date, and either a follows link or 'No public source yet'. Rises and falls share identical styling, numerals are tabular, and values support hand attributes. Server-rendered markup remains readable without JavaScript. Quiet uses a hairline, warm adds a dotted leader, and playful adds a laterite dot and tinted value, with zero motion.
- **signature** -- Hand-drawn and typed signature input enhancing a native text field. Submits the typed name without JavaScript; when enhanced, captures touch, pen, or mouse strokes with pressure- and speed-sensitive ink width and submits the rendered ribbon as SVG path data in a hidden input, with Undo and Clear buttons. Quiet renders a hairline pen; warm models a broad nib drying on paper; playful adds a decorative flourish.
- **site-footer** -- Closing site footer enhancing a native <footer> with sign-off line, navigation links, and small print; degrades cleanly to static HTML and advances the copyright year forward only when needed. Quiet renders a ruled display footer; warm draws a fitted pencil rule beneath handwritten sign-off text; playful sets links as stamped chips with a slight hop.
- **site-nav** -- Zero-JS-capable site header placing page links inside a native <details> disclosure that collapses behind a Menu button on narrow viewports and lays out inline on wide screens with aria-current active marking. Quiet uses plain links over a hairline rule; warm adds handwritten styling and a pencil underline; playful styles links as stamped tabs.
- **skeleton** -- Loading placeholder managing aria-busy and visually hidden status announcements while content loads and once it arrives. Quiet renders flat recessed blocks; warm draws a pencil sketch whose outlines ink in on arrival; playful adds colour washes and a subtle waiting wobble.
- **slip** {print-a7, public-figure, sealed-line, slip, verify} -- Print-ready A7 verification slip for a single line from a public figures card. Renders the figure, two change windows (arrow, sign, and words with identical styling for rises and falls), source attribution, a seal line with check code, verification link, and QR code, the parent issue, and 'Standard verification slip.'. Uses flat static styling with no border radius, shadow, or motion in any register, tabular numerals, and AAA text contrast. Rejects second-person wording (you, we, our, us): production sets data-invalid and renders a single fallback line, while development mode throws without rendering.
- **sound-switch** -- Site-wide sound toggle wrapping a native role="switch" checkbox. Checking the box provides the user gesture needed to resume AudioContext and play a confirmation cue; without JavaScript, an explanatory note remains visible. Quiet renders a hairline switch; warm draws a speaker icon with a slash or arcs; playful gently animates the arcs while active.
- **stamp** -- Status stamp confirming completed actions (held, received, paid) inside a role="status" live region announced once on placement. Quiet draws a ruled rectangle; warm renders a tilted block print with seeded ink texture and an off-register ghost; playful presses down with an ink-spread animation.
- **stat** -- Displays a labelled figure with its unit and as-at date in tabular numerals formatted with British units. The paired <sg-stat-pair> layout renders two stats side by side at identical size, weight, and colour without dividers, arrows, comparative text, or computed deltas, rejecting pairs that introduce extra nodes or comparison wording. Quiet uses a hairline, warm a short laterite bar, and playful a faint tint, with no motion.
- **stepper** -- Multi-step form pattern that renders every step as a visible fieldset by default and upgrades to Back/Next navigation with focus on each step's legend, spoken progress, and preserved field values. Quiet uses numbered stations; warm plots a path across a survey map with A*; playful adds footprints.
- **strike** {correction, dated-change, revision, strike, struck-through} -- A struck-through line with a dated correction below it. The original text remains legible (4.5:1 contrast across all surfaces, palettes, and themes, verified from token values) without inline editing. Requires an ISO date on the corrected text; missing dates set data-invalid and display a visible notice. Screen readers hear 'Previous: ... Corrected: ...'. Uses static flat styling with no border radius, shadow, or motion in any register.
- **tabs** -- ARIA APG tabs component built from a semantic table of contents. By default every section is visible and each link jumps to its heading; JavaScript upgrades it to automatic-activation tabs with an active underline (static hairline in quiet, eased ink line in warm, eased line plus travelling bead in playful) and same-document View Transitions where supported.
- **thumb-dock** {bottom-bar, docked-actions, mobile-action-bar, primary-actions-on-phone, sticky-actions, thumb-dock} -- Persistent mobile bottom action bar holding up to two native `<button>` or `<a href>` actions. Below 640 px with JavaScript, fixes to the viewport bottom with `calc(var(--sg-dock-offset, 0px) + env(safe-area-inset-bottom, 0px))` padding above any existing bottom bar and home indicator, inserting a resize-tracked flow spacer so page content is never obscured. On wider screens or without JavaScript, renders inline in document flow. Hides automatically while the on-screen keyboard is open (via `visualViewport` or `virtualKeyboard`) without layout shift, hides any third or extra actions, maintains >= 48 px touch targets, and animates only on button press.
- **ticket** {confirmation, event, registration, ticket} -- Event registration ticket displaying attendee name, event title, IST time, a device-generated alphanumeric ID (omitting 0, O, 1, I, L), and a matching QR code. Exportable as a light-paper PNG via packages/export/png.js in the page language, stored locally in localStorage (omitting email) for offline access, and announced once on issue before moving focus to the heading. Quiet is a hairline card; warm is a pencil-ruled paper ticket; playful adds notched edges and a perforated tear.
- **tile-band** {border, divider, section-break} -- Hand-painted Goan azulejo and majolica tile border or section divider rendered once on canvas at any DPR. Four geometric and floral motifs (rosette, quatrefoil, quarter-circle corners, vine) laid deterministically from a seed, horizontal or vertical. Quiet draws a flat cobalt hairline; warm paints glazed tiles with brush variation and crackle; playful rotates touched tiles a quarter turn and settles.
- **toast** -- Non-focus-stealing toast notification stack with polite and alert live regions. New messages sit in front while older ones peek above and fan out on hover or focus. Timing follows WCAG 2.2.1 (reading time, no timeout for errors or actions, pause on hover/focus/hidden tab). Quiet is a ruled note; warm unfolds like an inland letter; playful adds a dated postmark.
- **toggle** -- Native switch wrapping <input type="checkbox" role="switch"> for form submission and Space key support even without JS. Quiet draws a CSS track and thumb; warm slides a Goan brass tower bolt into its keeper; playful lights a clay diya whose flame flickers only while lit and visible. Forced colours revert to the system control.
- **tooltip** -- Trigger and accessible description linked via aria-describedby so assistive technology always receives the text. Quiet is a plain small label; warm uses the handwritten style; playful adds a pencil leader line. With JavaScript disabled, CSS reveals it via opacity on hover and focus. Enhanced with popover positioning (hint where supported, else manual), preferring above the trigger and flipping below via placement().
- **tumble** {heading, headline, hero, section-heading} -- Animated heading entrance that preserves a single selectable, translatable text node while animating an aria-hidden letter overlay once fonts load. Quiet stays still; warm slides lines in from alternate sides; playful drops and bounces each letter. Renders safely on initial paint, on error, and with JS disabled; CSP-strict safe.
- **unfold** -- Carousel pop-up book hosting live Susegad scenes on its folding spreads: fans walls around a spine, flattens a diagonally creased floor at 90 degrees, reveals colour from monochrome ink, and falls back to an accessible chapter-card deck in quiet or reduced motion.
- **veranda-stage** -- <sg-veranda-stage>: the drawn veranda staged in 3D through <sg-depth-photo>, with the page's words on a frosted pane inside it. The words stay real text; drag the grip (core's movable) to move the pane across the picture, PageUp and PageDown or the wheel to bring it forward or send it back, and things in front of it, read from the exact depth map, hide it. Focus follows the pane's depth, and the pane keeps itself readable and clear of every other set of words (the notes, the pot's pane) on release and whenever the camera, the lens or a note changes what is in front. Three.js loads only when the picture will move, from the smaller vendored build. In playful the pane becomes a lens on the veranda in the monsoon or at dusk. Notes stick to places (the door, the seat, the lamp), follow the camera and are found by the depth map under a drop; scrolling can walk the camera down the veranda, stopping at each note. A paragraph marked data-flow sits on its own glass pane at a clay pot that three.js turns on the balcao, the lines set round the pot's silhouette, painted as textured quads beside the pot with the DOM spans staying the real words (spans alone on the 2D tier; a CSS shape-outside hug, nothing measured, in quiet and under reduced motion). Quiet and narrow screens keep the words flat.
- **voice-note** -- Voice message player with play/pause button, seekable waveform, duration, and an always-visible transcript. Enhances a native audio element and plays only on explicit button press. Uses measured build-time loudness peaks or a deterministic stand-in marked data-waveform="stand-in". Quiet is a hairline row with square bars; warm adds pencil bars and an inked ring; playful is a bright pill with a springy button.
- **wa-order** -- WhatsApp order composer for small food businesses that converts a menu selection into a formatted WhatsApp message. Collects fulfilment date (with hour-based lead notice), time slot, delivery or pickup, area, customer name, and notes, previews the exact message, and syncs the Send link's wa.me URL. Preserves the fallback wa.me anchor for no-JS use and explicitly clarifies that users send the message in WhatsApp. Quiet uses ruled fields and a bordered preview; warm sets the preview on ruled paper; playful renders a speech bubble with a spring-press button.
<!-- inventory:component:end -->

### Which one to use

| The person needs to know | Use |
|---|---|
| how far along some work is, and you have a real number | `<sg-progress>` |
| that something is loading, when you have no number | `<sg-loader>` |
| that a region's content is on its way, keeping its shape | `<sg-skeleton>` |
| that something just happened, without being interrupted | `<sg-toast>` in an `<sg-toast-region>` |
| that something real is done: held, received, paid | `<sg-stamp>` |
| what a place will hold, before it holds anything | `<sg-empty>` |
| the status of a thing, in a word or two | `<sg-badge>` |
| what is wrong with a form field and how to fix it | `<sg-field-note>` |
| whether a live connection is up | `<sg-connecting>` |

### Which form part to use

| The person gives you | Use |
|---|---|
| a line of text, or a longer message | `<sg-field>` round an `<input>` or a `<textarea>` |
| one choice from a short, fixed list | `<sg-select>` round a `<select>` |
| a value from a long list, or one that isn't on it (a city, a name) | `<sg-combobox>` round an `<input list>` |
| agreement, or any number of items from a set | `<sg-check>` round a checkbox |
| one of a few choices they should see side by side | `<sg-radio-group>` round a `<fieldset>` of radios |
| something switched on or off | `<sg-toggle>` round a checkbox with `role="switch"` |
| an arrival and a departure | `<sg-date-range>` round two date inputs |
| a long form, one step at a time | `<sg-stepper>` round the form's `<fieldset>`s |
| files | `<sg-file-drop>` round an `<input type="file">` |
| a signature | `<sg-signature>` round a typed-name `<input>` |
| a one-time code from a message | `<sg-otp>` round one `<input>` |
| the whole form: checking it, sending it, and saying what happened | `<sg-form>` round the `<form>` |

### What every form part does

- **The native control is the component.** It submits with the form, takes the keyboard, autofill and password managers, and validates with `required`, `pattern`, `min` and the rest, with or without JavaScript. Write `<label for>` yourself, so the page without JavaScript is labelled too.
- **Problems are said in words** by `<sg-field-note validate>` beside the control. `<sg-form>` adds a note to any field that has none.
- **One drawing language.** Quiet is hairlines and the native look, and moves only as state needs. Warm writes on the paper: a pencil rule drawn by hand under the control, inked as far as your words go (field, select and combobox share it, from `field/rule.js`). Playful stamps things in accent ink, a little tilted, with an off-register ghost.
- **A problem shows in the drawing too.** A field the note marks invalid turns its rule, box or digits to the danger colour in every register, and the note says what is wrong in words.
- **Send with POST.** A form that carries a name, a number or a signature must never put them in the address bar, the history or a server's logs.

### What every component does

- **Registers.** Each reads the register like a scene does, from `data-register` on an ancestor or its own `register` attribute, and loads only that register's skin. A quiet page never downloads the warm or playful drawing. Quiet is the native element with hairline rules and tokens, and moves only as state needs (under 200 ms). Warm adds hand-drawn detail and slow motion. Playful adds motifs, colour and spring.
- **Reduced motion.** Every skin shows its finished state with nothing moving. All animation pauses off screen.
- **`hidden`.** Each component has its own `display` rule, which would beat the browser's `[hidden]` rule, so core adds `tag[hidden] { display: none !important }` for every component and each stylesheet repeats it. Setting `hidden` on any `sg-*` component hides it. Use `hidden`, not your own class, to take one out of view.
- **Events.** `sg-skin` fires when a register's drawing has loaded (`detail: { register, motion }`). Component events bubble and cross shadow roots.

### Progress that follows the work

- A determinate indicator moves only when its value changes. Set `<sg-progress>` from the work itself (bytes sent, rows imported), never from a timer or an estimate.
- If you have no number, say what is happening in words: `<sg-progress>` with no value, or `<sg-loader label="…">`. Nothing may suggest an amount it does not have.
- A skeleton's ink-in and a stamp's landing happen only when the real thing happens: `busy` removed, `stamp()` called.
- Fireflies fall into step only when `state="connected"`. Change the state from your connection code; the component never guesses.
- Empty states are weather. They never suggest that something is loading.

### Progress

```html
<sg-progress id="upload" label="Uploading photos">
  <progress value="0" max="1">0%</progress>
</sg-progress>
<script type="module">
  const bar = document.getElementById('upload');
  xhr.upload.addEventListener('progress', e => { bar.value = e.loaded / e.total; });
  bar.addEventListener('sg-complete', () => { /* the work reached 100% */ });
</script>
```

`label` names the bar for screen readers and shows above it. `value` (property) sets the native element; `null` makes it indeterminate. `max` on `<progress>` works as usual. `sg-complete` fires once at the maximum. Quiet is a pencil hairline, warm a small kolam drawn exactly as far as the value, playful a cutting-chai glass filling with tea.

### Loader

```html
<sg-loader label="Loading your bookings"></sg-loader>
<sg-loader>Checking the calendar for 14 to 18 October</sg-loader>
```

A polite `role="status"` region: the words are read out, and a change of `label` is read again. Without words it says "Loading" (quiet), "Getting things ready" (warm) or "Spinning up" (playful). Never a number. Quiet shows three pulsing dots, warm a light walking a kolam's line, playful a spinning top.

### Skeleton

```html
<sg-skeleton id="guests" busy shape="list" lines="3" label="your guests"></sg-skeleton>
<script type="module">
  const sk = document.getElementById('guests');
  sk.innerHTML = renderGuests(await fetchGuests()); // content first
  sk.busy = false;                                   // then it steps aside
</script>
```

`shape` is `text`, `card`, `list` or `media`; `lines` is 1 to 12; `label` is a lower-case noun phrase ("Loading your guests", then "Your guests loaded"); `seed` fixes the bar widths. While busy the region is `aria-busy` and its content is hidden. `sg-loaded` fires when `busy` goes.

### Toast

```html
<sg-toast-region></sg-toast-region>
<script type="module">
  import { toast } from './src/lib/susegad/components/toast/toast.js';
  toast('Your changes are saved.', { tone: 'success', title: 'Saved' });
  toast('The photo was deleted.', { action: { label: 'Undo', onAction: restore } });
</script>
<!-- or from a server, appended to the region -->
<sg-toast tone="error"><strong class="sg-toast-title">Couldn't save</strong> Check your connection and try again.</sg-toast>
```

Put one region on the page. `tone` is `info`, `success`, `warning` or `error`. Toasts never take focus. Errors are spoken as alerts and, like any toast with an action, stay until dismissed. The rest stay for their reading time: at least 5 s, and the clock stops while the pointer or focus is on them or the tab is hidden. Region attributes: `max` (default 3), `layout` (`pile` or `list`), `position` (`bottom-end`, `bottom-center`, `top-end`, `top-center`), `duration` (`0` turns every timeout off), `hotkey` (default `Alt+T`), `label`. Methods: `region.show(options)`, `region.hold(on)`, `toastElement.dismiss()`. Event: `sg-toast-dismiss` with `{ reason, id }`.

### Stamp

```html
<sg-stamp id="held" tone="success" pending>
  <p role="status"><strong>Held</strong> <span>12 to 15 Oct, for 20 minutes</span></p>
</sg-stamp>
<script type="module">
  await holdDates();                            // the real work
  document.getElementById('held').stamp();      // lands, and is announced once
</script>
```

`tone` is `accent`, `success`, `warning`, `danger`, `info` or `neutral`. `pending` keeps it hidden and silent; `stamp()` lands it, `lift()` hides it again, `stamped` says which. `sg-stamp` fires on landing. Keep the `<strong>` to one or two words. Mark Indian-language text with `lang`: Latin gets capitals and letter spacing, Devanagari and Kannada keep their natural spacing.

### Empty state

```html
<sg-empty scene="paus" scene-intensity="0.5">
  <h2>No bookings yet</h2>
  <p>When a guest books a room, their stay shows up here with the dates and what they asked for.</p>
  <a href="/share">Share your listing</a>
</sg-empty>
```

Write a heading that says what is empty, one sentence about what will appear, and the one action that moves things on. The element becomes a region named by the heading. `scene` picks the scene (default `paus`); `scene-<param>` passes a param through. Quiet draws a small hairline picture and never downloads the scene. Warm puts the scene beside the words (above them when narrow, never behind), and playful lets people play with it.

### Badge

```html
<p>Your booking is <sg-badge tone="success">Confirmed</sg-badge>.</p>
<sg-badge tone="info" busy>Checking payment</sg-badge>
```

The word is the meaning. `tone` (`neutral`, `accent`, `success`, `warning`, `danger`, `info`) adds a distinct shape and colour. `busy` means the thing is still happening, and the words must say so. A badge is never a button: put a real button beside it if the status needs an action.

### Field note

```html
<label for="email">Email</label>
<input id="email" type="email" required>
<sg-field-note for="email" validate></sg-field-note>

<sg-field-note for="phone" validate data-pattern-mismatch="Use 10 digits, like 98220 12345."></sg-field-note>
<sg-field-note for="dates">Those dates are booked. The next free nights start on 16 October.</sg-field-note>
```

With `validate` it follows the browser's constraint validation and words the first problem ("Enter your email.", "Use at least 8 characters. You have 5."). `data-<check>` attributes (`data-value-missing`, `data-pattern-mismatch` and so on) give your own wording. Without `validate` it shows its own text, for server messages. `tone="hint"` is a note that never marks the field invalid. It stays silent while someone types their first try, shows when they leave a changed field or submit, and goes as soon as the value is right. It manages `aria-describedby` and `aria-invalid` on the field. Methods: `setMessage(text)`, `check()`. Event: `sg-field-note` with `{ shown, message, field }`.

### Connecting

```html
<sg-connecting id="live" state="connecting" label="Live updates">
  <span role="status">Live updates: connecting</span>
</sg-connecting>
<script type="module">
  const live = document.getElementById('live');
  socket.addEventListener('open', () => { live.connection = 'connected'; });
  socket.addEventListener('close', () => { live.connection = 'offline'; });
</script>
```

`state` (or the `connection` property) is `connecting`, `connected` or `offline`, and a server can swap the attribute. A picture of a state that should not speak, such as a gallery of stills, takes `role="none"`: the words still show, but not as a live region. The words are the same in every register and are read out politely when they change. Quiet shows a still dot, a different shape per state. Warm and playful show fireflies that blink out of step and fall into step within about three seconds of `connected`.

### Form

```html
<sg-form>
  <form action="/enquire" method="post">
    <sg-field><label for="name">Your name</label><input id="name" name="name" required autocomplete="name"></sg-field>
    <sg-field><label for="contact">Phone or email</label><input id="contact" name="contact" required></sg-field>
    <button>Send</button>
  </form>
</sg-form>
<script type="module">
  document.querySelector('sg-form').addEventListener('sg-submit', e => e.detail.respondWith(
    fetch('/enquire', { method: 'POST', body: e.detail.formData }).then(r => {
      if (!r.ok) throw new Error(`the server answered ${r.status}`);
      return { message: 'Sent. We will write back within a day.', stamp: 'Sent' };
    })));
</script>
```

Leave `novalidate` out: the element sets it when it runs, so the page without JavaScript keeps the browser's own checks. A valid submit fires `sg-submit` with `{ formData, submitter, respondWith(promise) }`. Resolve with `{ message, stamp, detail, tone, reset }`, all optional, or reject with an `Error` whose message says what happened in plain words. The `fetch` attribute posts to `action` and stays on the page instead; with neither, the browser submits as usual. The states, said once in one polite line: invalid ("Check 2 fields: Your name, Phone or email.", focus on the first), sending (a Loader, only after 150 ms), sent (the message, and a Stamp) and failed (an error toast; the words typed stay). `data-summary-name` on a field gives the summary a short name when the label is a whole sentence. Link the CSS for field, field note, loader, stamp and toast too. **Quiet** uses plainer words ("Sending.", "Sent.") and draws nothing; **warm** and **playful** add the Loader and the Stamp.

### Field

```html
<sg-field>
  <label for="phone">Phone</label>
  <p class="hint" id="phone-hint">We only call about this booking.</p>
  <input id="phone" name="phone" autocomplete="tel" aria-describedby="phone-hint">
</sg-field>
<sg-field>
  <label for="msg">Anything else</label>
  <textarea id="msg" name="message" rows="4" maxlength="600"></textarea>
</sg-field>
```

One label and one `<input>` or `<textarea>`; the element takes only `register`. Hints go between the label and the control. With a `maxlength`, a count appears in the last fifth and is read aloud only at 20, 10 and 0 left. **Quiet:** a hairline rule under a faint writing strip, a textarea ruled like a notebook. **Warm:** written on the paper itself, with no grey well; a seeded graphite pencil rule drawn a little past both ends, inked over as far as your words go, a laterite margin down a textarea, and the focused rule inks in over 560 ms. **Playful:** the same in accent ink with a thicker nib and a double margin; the ink wobbles while you type and settles 0.6 s after you stop.

### Select

```html
<sg-select>
  <label for="guests">Guests</label>
  <select id="guests" name="guests">
    <option>1</option><option selected>2</option><option>3</option>
  </select>
</sg-select>
```

The `<select>` stays native: its keyboard, its listbox, `<optgroup>`, `required`. It adds no events of its own; listen to the select's `change`. Mark an error the server sent back with `aria-invalid="true"`: it looks the same as the browser's `:user-invalid`. Browsers without customizable select show their own, with the hairline border. **Quiet:** a hairline box, a plain chevron, a checkmark on the chosen option. **Warm:** the field's pencil rule and a pencilled caret; a choice inks the rule as far as the chosen words. **Playful:** a stamped box and stamped option chips; a choice lands with a small press.

### Combobox

```html
<sg-combobox>
  <label for="from">Travelling from</label>
  <input id="from" name="from" list="cities" autocomplete="off">
  <datalist id="cities">
    <option value="Mumbai" data-aliases="Bombay, मुंबई">Maharashtra</option>
    <option value="Panaji" data-aliases="Panjim, पणजी">Goa</option>
  </datalist>
</sg-combobox>
```

Without JavaScript it is the browser's own `<input list>`; with it, the ARIA editable combobox. The value is whatever the person types, and the list only suggests. `data-aliases` finds older names, other spellings and other scripts; accents are ignored on Latin letters, never on Indic vowel signs. Put `lang` on an option whose value isn't English. `sg-choose` fires with `{ value }`. A server's error takes `aria-invalid="true"`, as on a select. **Quiet:** a hairline input and a raised list. **Warm:** the field's pencil rule, inking as you type; a list ruled in pencil, the highlighted name underlined in ink. **Playful:** a stamped box and stamped suggestion chips.

### Check

```html
<sg-check>
  <label><input type="checkbox" name="rules" value="yes" required> I have read the house rules</label>
</sg-check>
<sg-check controls="x-breakfast x-pickup">
  <label><input type="checkbox" id="x-all"> All extras</label>
</sg-check>
```

One checkbox and its label. `controls` makes a "select all" of the listed checkboxes, with the mixed state; give that one no `name`, and leave it out of a page that must work without scripts. `indeterminate` sets the mixed state yourself. **Quiet:** a hairline box and a crisp tick. **Warm:** a box sketched in four pencil strokes whose corners cross, and a heavy pencil tick drawn in. **Playful:** a rubber-stamp block, and a bold stamped tick that overprints its edge through the Wave 1 stamp's ink texture, pressing past flat and settling.

### Radio group

```html
<sg-radio-group>
  <fieldset>
    <legend>Arriving by</legend>
    <label><input type="radio" name="arrive" value="car" required> Car</label>
    <label><input type="radio" name="arrive" value="train" required> Train to Thivim</label>
  </fieldset>
</sg-radio-group>
```

Always give the group a `<legend>`: it is the question the radios answer. `orientation` is `column` or `row`; the `value` property gets or sets the choice. **Quiet:** hairline circles and a crisp dot. **Warm:** pencil circles, and the choice circled in ink as a pen circles an answer. **Playful:** bold inked circles, and the choice blooms into a four-petalled kolam flower.

### Toggle

```html
<sg-toggle>
  <label><input type="checkbox" role="switch" name="reminder" value="whatsapp"> A WhatsApp reminder the day before</label>
</sg-toggle>
```

A screen reader calls it a switch. Off sends nothing, like any checkbox, so read it on the server as "present means on". The state is always a shape as well as a colour. **Quiet:** a track and thumb. **Warm:** a brass tower bolt, home in its keeper when on. **Playful:** a clay diya, lit when on.

### Date range

```html
<sg-date-range prices open-from="2026-09-24">
  <fieldset>
    <legend>Your dates</legend>
    <label>Arrival <input type="date" name="arrival" required></label>
    <label>Departure <input type="date" name="departure" required></label>
  </fieldset>
</sg-date-range>
<script type="module">
  const range = document.querySelector('sg-date-range');
  range.blocks = await fetch('/api/taken').then(r => r.json()); // [{ arrival, departure, kind }]
  range.rates = myRateCard;                                    // redraws prices, ribbon and season table
</script>
```

Two native date inputs are the component; the calendar writes into them and sets their validity with the booking kernels' reasons, in a guest's words. `blocks` and `rates` are setters: assign a new value and the calendar redraws, with no other nudge. `open-from` is the first night guests can pick, for a site that takes enquiries before bookings open: every night after the notice period can be picked, and the season ribbon keeps the rate card's own opening flag. Limits the element fills in on the inputs follow both; limits you write are never moved. **Quiet:** hairline cells, the ends outlined and the nights between tinted. **Warm:** the ends looped in pool-blue ink, the nights underlined, and a season ribbon above. **Playful:** the same in laterite ink, bolder and looser.

### Stepper

```html
<form action="/book" method="post">
  <sg-stepper>
    <fieldset><legend>Your dates</legend> … </fieldset>
    <fieldset><legend>Who is coming</legend> … </fieldset>
    <fieldset><legend>Your details</legend> … </fieldset>
    <button type="submit">Send the request</button>
  </sg-stepper>
</form>
```

Each step is a `<fieldset>` with a `<legend>`, a direct child; the one submit button goes last. Next checks the step with the form's own validation and focuses the first problem; focus moves to each new step's legend ("Step 2 of 3"). Hidden steps still submit, and without JavaScript every step shows, numbered. `next()`, `go(i)`, `index`, and `sg-step` with `{ index, from }`. **Quiet:** numbered stations on a hairline. **Warm:** a small survey map of the walk, the road inked as far as you have come. **Playful:** the map in accent ink, with footprints.

### File drop

```html
<sg-file-drop max-size="5 MB">
  <label for="id">Photo ID <span>One photo, JPG or PNG, up to 5 MB</span></label>
  <input type="file" id="id" name="id" accept="image/jpeg,image/png" required>
</sg-file-drop>
```

Everything about what may be sent lives on the input (`accept`, `multiple`, `required`), and the form needs `enctype="multipart/form-data"`. Say the limits in the label too. Files that don't fit are turned away with a sentence; each kept file gets a Remove button named for it. It says "chosen", never "uploaded", because nothing leaves until the form is sent; for uploading as files arrive, use `handoff` and the file-upload recipe. `sg-files` fires with `{ files, messages }`. **Quiet:** a dashed zone that turns solid under a dragged file. **Warm:** a pillar post box whose letter lifts to the slot, and is posted when files are kept. **Playful:** the letter drops in with a thunk.

### Signature

```html
<sg-signature>
  <label for="sig">Type your full name to sign</label>
  <input id="sig" name="signature" autocomplete="name" required>
</sg-signature>
```

The typed name is the whole control without JavaScript and the keyboard way to sign with it. With JavaScript, a pad appears with Undo last stroke and Start again; drawing or typing both count. The form receives `signature` (the typed name) and `signature-path` (the drawn ink as SVG path data in a 600 by 200 box). Show a drawn one again with `<svg viewBox="0 0 600 200"><path fill="currentColor" d="…"/></svg>`, or `toSVG(colour)`. **Quiet:** a plain signing line and a plain pen. **Warm:** a pencilled line and a broad nib at 35 degrees whose ink dries into the paper. **Playful:** as warm in accent ink, with a flourish under the name, never submitted.

### One-time code

```html
<sg-otp>
  <label for="code">Enter the 6-digit code we sent to 98220 12345</label>
  <input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required>
</sg-otp>
```

Say in the label how many digits and where the code went. Keep `autocomplete="one-time-code"`, `inputmode="numeric"` and the `pattern`: they bring the phone's code suggestion, the number pad and native validation. Pasting a whole message keeps only the digits, and digits in any Indian script are read as ASCII. Nothing submits by itself when the last digit arrives. `webotp` also asks Android Chrome for the code from the SMS. **Quiet:** plain boxes with a hairline. **Warm:** stamp boxes whose carved frames ink as each digit arrives. **Playful:** a stamp per digit, each at its own tilt, pressed in.
