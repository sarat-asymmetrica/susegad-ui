# Studio home

*Home page for an independent software studio: introduction, current availability, selected work, client feedback, and contact details.*

## Prompt

Build a static home page for a small software studio from Susegad UI components, styled by the active register. Include a site navigation bar with the home link marked current; an introduction paired with a now note showing an availability badge and last-updated date; a grid of project postcards (each a single link, with location, year, and a Live, Shipped, or Experiment badge); a client quote linking directly to the voice note it came from, alongside the build-time-redacted chat thread containing that voice note; and a contact block with build-time email and WhatsApp links. Include one clear sample banner at the top marking the layout as sample content to replace. The page must read cleanly without JavaScript, pass axe in every register and theme, never play audio before user interaction, and avoid horizontal overflow on a 390 px viewport.

## Words to code

| Requirement | Component / helper |
|---|---|
| Site nav with home marked current | `sg-site-nav`, `aria-current="page"` |
| Now note with availability badge and date | `sg-now-note`, `sg-badge` |
| Project postcards with single link and status badge | `sg-postcard`, `sg-badge` on `.sg-postcard-where` |
| Client quote linking to the voice note | `sg-quote`, `a.sg-quote-source href="#voice"` |
| Redacted chat thread containing the voice note | `renderThread()`, `sg-chat-thread`, `sg-voice-note` |
| Build-time email and WhatsApp contact links | `waLink()`, `mailtoLink()`, `sg-reach` |
