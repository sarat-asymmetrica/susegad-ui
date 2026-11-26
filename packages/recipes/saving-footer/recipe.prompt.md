# Saving footer

*Auto-saving form footer whose UI state tracks real transport completion rather than optimistic timers.*

## The prompt

Build an auto-saving form footer composed from Susegad UI's Loader, Badge, Toast, and Connecting components. Keep the state logic pure and testable: a reducer taking user edits and transport events and returning the next state plus side effects, paired with a pure view selector producing footer copy and status flags. Drive all transitions from a seeded mock transport (`transport.js`) that simulates request latency, mid-flight disconnects, and reconnect handshakes. Show `"Saving"` with `<sg-loader>` strictly while a request is in flight, then `<sg-badge>` displaying `"Saved at HH:MM"` from the transport's completion timestamp. On failure, display `"Not saved"`, show a single persistent error toast (`"Couldn't save. Check your connection and try again."`) with a **Try again** button, and surface `<sg-connecting>` (`offline`, then `connecting` during handshake). When connectivity recovers, retry automatically, clear the error toast, announce `"You're back online. Your changes are saved."`, and keep `<sg-connecting state="connected">` visible for 4 seconds before hiding. Queue edits made during an in-flight save for immediate follow-up. Expose one visually hidden `role="status"` region announcing settled outcomes (`Saved at`, `Not saved`), keep visual loader/badge elements inside `aria-hidden="true"`, and wire a **Save now** submit button plus `Ctrl+S` / `Cmd+S`. Let `data-register` drive component skins (`quiet`, `warm`, `playful`) and disable motion under `prefers-reduced-motion`. Include a static gallery showing all footer states on the demo page.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Pure edit/transport state machine | Reducer + effects | `reduce(state, event)` returns `{ state, effects }` without touching DOM or timers, verified with a virtual clock in Node. |
| Deterministic simulated latency and outages | Seeded RNG | Latency and handshake durations derive from seeded `rng()` keyed by seed and recovery timestamp. |
| Fail mid-flight when connection drops | Span intersection | `failure()` checks request spans against outage intervals so mid-flight drops fail at the drop timestamp. |
| Loader tied strictly to in-flight request | Transport truth | `view.busy` reflects `state.phase === 'saving'`, cleared only on transport `saved` or `failed` events; verified at 50 ms steps. |
| Accurate 24-hour save timestamp | Transport timestamp | `"Saved at"` formats `saved` event timestamps in 24-hour time rather than `Date.now()` at render time. |
| Single-toast outage + automatic recovery | `failedOnce` flag + `link` handler | Emits one error toast per outage and triggers a retry when `link` transitions to `up`. |
| Register-driven component visuals | Skin delegation | `<sg-loader>`, `<sg-badge>`, `<sg-toast-region>`, and `<sg-connecting>` load skins directly from `data-register`. |
| Single screen-reader announcement | Visually hidden `role="status"` | `.saving-footer__said` announces outcomes while visual `<sg-loader>` and `<sg-badge>` stay inside `aria-hidden="true"`. |
