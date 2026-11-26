# Good first components

Nine open component gaps in the library, each scoped for a first code contribution. Follow the contract in `references/building.md` and use `packages/components/event-card/` as your structural template. Pick a single component to build.

The register note in each section highlights the primary design constraint; the component's `.check.mjs` test suite defines the full acceptance bar.

## Pagination

Navigates multi-page lists such as member directories or product catalogues. Build on a native list with real `<a>` links so browser back/forward history works, with an optional form fallback for page jumps. Key constraints: announce the current page cleanly to screen readers, window long page lists so links never crowd the viewport, and preserve the page parameter in the URL for shareable links. Pay particular attention to the `quiet` register, where numbers and labels must remain legible at 390 px without visual clutter.

## Breadcrumbs

Shows the page hierarchy, such as a recipe nested under its course and kitchen. Wrap a native `<nav>` with an `aria-label`, rendering the current page as plain text rather than a self-link. Key constraints: truncate long paths without hiding intermediate steps from screen readers, and handle narrow mobile viewports cleanly. The `warm` register separator and root label should match the library's natural phrasing.

## Avatar

Displays user initials or an optional photo in member lists. Default to initials; only support photos alongside the gallery component's explicit consent model. Build on a native `<img>` with a text fallback and verify token contrast for initial backgrounds. Key constraints: scale cleanly across token size steps, extract initials safely from single-word, multi-word, Kannada, or Marathi names without guessing, and provide clear fallback text when photos are omitted. Keep `warm` register styling restrained so member badges stay readable.

## Search

Filters a local list or catalogue client-side without sending user queries to a server (matching the library's zero-tracking rule). Build on `<input type="search">` paired with an `<output>` or live region for result counts. Key constraints: write clear empty states (e.g., `"Nothing matched 'poonam'; try fewer letters"`), support Indian-language script matching, and announce result counts without interrupting typing. Search is a utility, so keep `quiet` copy and styling minimal.

## Announcement banner

Displays a single-line top-of-page notice (workshop dates, holiday closures, new releases). Use native dismiss controls and persist dismissal in `localStorage` without tracking cookies. Key constraints: avoid layout shifts on insertion or dismissal (respecting `prefers-reduced-motion`), announce the banner once rather than on every page navigation, and support a low-emphasis neutral variant. In `playful`, keep ornament light so visitors can scan the notice within three seconds.

## Pricing table

Compares rates in rupees for homestays, studios, or SaaS plans. Build on a native `<table>` with `<caption>` and `<th scope>` headers, sharing conventions with `data-table`. Key constraints: format numbers with Indian lakh/crore grouping (`1,25,000`, never `125,000`), use `font-variant-numeric: tabular-nums` for column alignment, mark highlighted columns semantically rather than by colour alone, and contain horizontal scrolling within the table at 390 px. Keep the `quiet` register crisp and unadorned for financial clarity.

## Product card

Displays a single catalogue item: image, title, price, and primary action. Wrap the card cleanly around a real link, placing a `<button>` inside only when it triggers a distinct action. Key constraints: reserve image aspect ratio before load to prevent layout shift, format rupee prices with Indian grouping, and write clear sold-out or unavailable states. Make the `warm` register inviting without crowding the price and title.

## Slider

Selects a numeric value within a range, such as guest count in a booking form. Wrap `<input type="range">` so native keyboard, touch, and screen-reader stepping work out of the box. Key constraints: display the selected value as visible text alongside the track, support non-uniform steps (such as quarter plates), and suppress motion under `prefers-reduced-motion`. Pair the `warm` value readout and label tightly so the units read naturally.

## Language switcher

Switches the site between locales such as English, Konkani (Romi), and Devanagari. Build on a native list of links or `<select>`, displaying each option in its own language and native script. Key constraints: persist user preference without tracking, handle font loading and line-length shifts cleanly across scripts, and localize the switcher's own accessible label in every supported language. Because the switcher is often the first Indic string a visitor encounters, get script typography and line height right across all registers.

## How to start

Read `CONTRIBUTING.md`, fork the repository, create a branch, and note which component you are claiming in an issue or pull request. Because a new component family requires a Full-tier review, write the generation prompt and words-to-code map with the same rigour as the implementation.
