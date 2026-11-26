# File upload

Upload photos and PDFs, track per-file progress, and display a "Received" stamp once every file is confirmed by the server. Oversized or unsupported files are flagged inline beside the input; interrupted uploads retain their current progress and offer a **Try again** action.

It composes five library components:

| Component | Role |
|---|---|
| `<sg-empty>` | Initial empty state explaining the upload queue with a **Choose files** trigger |
| `<sg-field-note>` | Validation feedback beside the file input naming rejected files and fixes |
| `<sg-progress>` | Per-file progress bar bound to reported transport bytes; in `warm`, the kolam closes only upon server confirmation |
| `<sg-toast-region>` | Per-file error toast with a **Try again** action, plus a single completion toast when all queued files finish |
| `<sg-stamp>` | Displays `"Received, 3 files, 5.7 MB"` once every queued file succeeds |

## Files

| File | Role |
|---|---|
| `transport.js` | Pure, seeded mock upload transport simulating latency, variable chunk speeds, server verification delay, and configurable failures. Replace with your real transport. |
| `upload.core.js` | Pure copy (`STRINGS`), file validation rules (`vet`), and upload session state machine (`createUploadSession`). |
| `recipe.js` | DOM mounting and `requestAnimationFrame` loop (`mountFileUpload`), plus `freezeAt(t)` for deterministic gallery states. |
| `recipe.css` | Layout styles; each component manages its own register styling. |
| `index.html` | Interactive demo with sample files and three frozen states. Supports `?register=`, `?theme=`, and `?palette=`. |
| `recipe.test.js` | Unit tests for the mock transport and upload session driven by a virtual clock. |

## Integrating a real backend

Provide a transport object with three methods:

- `start(file, at)` returns a request ID and initiates the upload.
- `poll(now)` returns events since the last poll: `{ type: 'progress', id, loaded, total, at }`, `{ type: 'done', id, at }`, or `{ type: 'failed', id, at, loaded }`.
- `busy()` reports whether any upload is still active.

Wrap `XMLHttpRequest` (reading `loaded` and `total` from `upload.onprogress`) or a streamed `fetch` request, queueing `progress` events on chunk updates, `done` after server acknowledgement, and `failed` on network errors or aborts.

## Progress & state guarantees

- Progress bars display only confirmed uploaded bytes; the animation loop stops completely when `transport.busy()` is `false`.
- Each progress bar sets `max` to `file.size + 1`, reserving the final step for server verification. At 100% of bytes sent, the bar reads ~99% (`"verifying on server"`) and completes only when the server returns `done`.
- Failed uploads freeze at the last confirmed byte count rather than resetting or faking completion.
- The **Received** stamp appears only when all queued files succeed, lifting automatically if additional files are added.
- A single completion toast fires per batch; error toasts are automatically dismissed as soon as the failed file is retried.

## Accessibility

- Uses a native `<input type="file">` with a visible `<label>` and `aria-describedby` linking the format hint and validation `<sg-field-note>`.
- Each upload renders a native `<progress>` element labelled with file name, size, and status.
- Retry buttons include the file name in `aria-label` (`"Retry room-rates-2026.pdf"`), paired with an identical action in the error toast.
- Errors announce via the toast alert region; batch completion and the stamp announce politely via status regions.
- Empty state copy and the **Choose files** button sit in semantic HTML reading order.

## Running locally

Start the dev server (`node tools/serve.mjs`) and open `/packages/recipes/file-upload/index.html`. Append `?register=quiet`, `warm`, or `playful` and `&theme=dark` to inspect variants. The sample set includes an oversized 14.2 MB photo (rejected inline) and a PDF configured to drop halfway on its first attempt.
