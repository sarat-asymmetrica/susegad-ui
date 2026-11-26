# Saving footer

An auto-saving form footer that saves after the user pauses typing and displays clear transport state: `"Saving"`, `"Saved at 14:32"`, or `"Couldn't save. Check your connection and try again."` During an outage, the footer displays the connection status (fireflies in `warm` and `playful`) and retries automatically once connectivity returns.

It composes four library components:

| Component | Role |
|---|---|
| `<sg-loader>` | Busy indicator shown strictly while a save request is in flight |
| `<sg-badge>` | Settled status label: `"No changes yet"`, `"Changes not saved yet"`, `"Saved at 14:32"`, `"Not saved"` |
| `<sg-toast-region>` | Persistent error toast with a **Try again** button, plus a recovery toast once changes are saved |
| `<sg-connecting>` | Connection state indicator while offline, reconnecting, and for 4 seconds after recovery |

## Files

| File | Role |
|---|---|
| `transport.js` | Pure, seeded mock network transport simulating latency, outages, and reconnect handshakes. Swap for your `fetch` or WebSocket client. |
| `footer.core.js` | Pure state machine, view selector, copy dictionary (`STRINGS`), and `createSession` coordinating edits, debounce pauses, and transport polling. |
| `recipe.css` | Layout rules and `[hidden]` visibility handling for footer children; status text uses `.sg-vh` from `tokens.css`. |
| `recipe.js` | DOM wiring: `mountSavingFooter(form, { transport, toasts })`, `renderFooter`, and `stillFooter` for static previews. |
| `index.html` | Interactive demo with a live form, offline toggle, and static state gallery. Works standalone in downstream projects. |
| `recipe.test.js` | Virtual-clock unit tests for the mock transport and state machine. |

## Adding to a page

Add a `<footer class="saving-footer"></footer>` inside your form and mount it:

```html
<link rel="stylesheet" href="susegad/tokens/fonts.css">
<link rel="stylesheet" href="susegad/tokens/tokens.css"> <!-- tokens + .sg-vh for the status line -->
<link rel="stylesheet" href="susegad/components/loader/loader.css">
<link rel="stylesheet" href="susegad/components/badge/badge.css">
<link rel="stylesheet" href="susegad/components/toast/toast.css">
<link rel="stylesheet" href="susegad/components/connecting/connecting.css">
<link rel="stylesheet" href="susegad/recipes/saving-footer/recipe.css">

<form id="notes">
  <!-- form fields -->
  <footer class="saving-footer"></footer>
</form>
<sg-toast-region></sg-toast-region>

<script type="module">
  import { mountSavingFooter } from './susegad/recipes/saving-footer/recipe.js';
  import { createTransport } from './susegad/recipes/saving-footer/transport.js';
  await customElements.whenDefined('sg-toast-region');
  mountSavingFooter(document.getElementById('notes'), {
    transport: createTransport(),            // replace with your real transport
    toasts: document.querySelector('sg-toast-region'),
  });
</script>
```

The CLI also copies `index.html`, which links tokens via relative paths and reads `?register`, `?theme`, and `?palette`.

## Integrating a real server

`createSession` requires a transport implementing `request(at, bytes)` (returning an ID) and `poll(now)` (returning `{ type: 'saved' | 'failed', id, at }` and `{ type: 'link', state: 'down' | 'reconnecting' | 'up', at }` events). Wrap `fetch` so completed requests queue `saved`, failed requests queue `failed`, and `online`/`offline` or reconnect events queue `link` transitions.

## Behaviour & guarantees

- Footer state updates strictly from transport events rather than optimistic timers: `<sg-loader>` stays visible only while a save is in flight, and `"Saved at"` reflects the completion timestamp reported by the transport.
- Edits typed while a save is in flight are queued for the next flush and never dropped.
- Only one error toast appears per outage regardless of retry count; once back online, the footer retries automatically, dismisses the error toast, and announces recovery.
- The typing debounce (1.2 s) schedules when a save begins without faking upload progress.

## Accessibility

- A single visually hidden `role="status"` element announces settled outcomes while `<sg-loader>` and `<sg-badge>` sit inside `aria-hidden="true"` so screen readers do not double-announce.
- `<sg-connecting>` exposes its own status line (`"Connection: offline"`, `"Connection: connecting"`, `"Connection: connected"`).
- Error toasts announce via the alert region and stay open until dismissed or resolved, with a native **Try again** button.
- **Save now** is a standard submit button, alongside `Ctrl+S` / `Cmd+S`.
- Frequent pause-saves announce `"Saved at…"` after each pause; for long-form editors, consider increasing the debounce or announcing failures only.

## Verify

```sh
node --test packages/recipes/saving-footer/recipe.test.js
MSYS_NO_PATHCONV=1 node tools/matrix.mjs --url /packages/recipes/saving-footer/index.html --jobs 1
MSYS_NO_PATHCONV=1 node tools/axe.mjs --url /packages/recipes/saving-footer/index.html
```
