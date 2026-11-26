# File upload

*Progress bars complete only after server confirmation, never prematurely on client-side byte counts.*

Multi-file uploader for bookings and enquiries: select photos or PDFs, track real upload progress, retry failed transfers, and stamp completion once all files arrive.

## The prompt

Build a framework-free multi-file upload flow composed from Susegad UI components. Start with a native `<input type="file">` paired with a visible label and format/size hint linked via `aria-describedby`. When empty, display `<sg-empty>` explaining what will appear alongside a **Choose files** button triggering the input. Validate selected files in a pure function: reject oversized files or unsupported MIME types and display clear corrective errors in `<sg-field-note>` naming the file, size limit, and fix. Render one `<sg-progress>` wrapping a native `<progress>` per accepted file, driven exclusively by reported transport events from a pure, seeded mock transport (`transport.js`) that simulates latency, variable chunk rates, server-side verification delay, and mid-transfer failures. Poll the transport in `requestAnimationFrame` only while `transport.busy()` is true. Set each progress bar's `max` to `file.size + 1` so reaching 100% of uploaded bytes shows `"verifying on server"` at ~99%, completing (and closing the kolam in `warm`) only when the server returns `done`. On failure, hold progress at the last reported byte count, label the row `"upload failed"`, attach a file-named **Try again** button, and display an error toast whose action retries the transfer and dismisses the toast. Once every queued file finishes, show a single success toast and land a **Received** `<sg-stamp>` showing file count and total size, lifting it again if new files are added. Support `quiet`, `warm`, and `playful` skins automatically via `data-register` and show completed states under `prefers-reduced-motion`. Centralise all user-facing strings in `STRINGS` inside `upload.core.js`.

## Words to code

| Requirement | Technique | Implementation |
|---|---|---|
| Pure file validation | Client-side vetting | `vet()` separates accepted files from oversized/wrong-type files and formats error copy in Node-testable pure code. |
| Deterministic upload simulation | Seeded mock transport | `createUploadTransport()` plans chunk timestamps and failures from a seed so unit tests run deterministically on a virtual clock. |
| Animation loop tied to network activity | Conditional RAF loop | `requestAnimationFrame` runs only while `transport.busy()` is true and stops immediately once all uploads settle. |
| Progress completes only on server ack | `file.size + 1` ceiling | Reserving 1 unit beyond `file.size` holds bars just short of completion until the server emits `done`. |
| Preserve state on failure | Partial progress retention | Dropped uploads keep their last `loaded` value and display inline + toast retry controls. |
| Auto-dismiss stale error toasts | Toast handle tracking | Retrying a failed file dismisses its tracked error toast immediately. |
| Receipt confirmation stamp | State-driven `<sg-stamp>` | Starts `pending` and lands only when all queued files reach `done`, lifting if new files are added. |
| Register-driven styling | Component skins | Each component reads `data-register` and lazy-loads only its active skin module. |
| Centralised copy | `STRINGS` dictionary | `upload.core.js` exports `STRINGS` with every label, hint, validation error, and toast message. |
