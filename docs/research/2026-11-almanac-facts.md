# Facts for the Almanac pieces and richer capture (checked 8 November 2026)

Two kinds of answer below. "Measured" means I read the shipped file. "Reported" means a web source; where a source is secondary or old I say so. I had no device to test on, so anything about iOS behaviour needs a phone check before it is relied on.

## 1. Mukta and `tnum`

Measured. All three shipped Mukta Latin files (400, 500, 600) carry `tnum` in GSUB. They do not carry `lnum` or `pnum`. The Mukta Devanagari files have no GSUB feature for digits and no Latin digits. Mukta's default figures are NOT tabular. Default advance widths for 0 to 9 at 400 (1000 units per em) are 575, 364, 483, 490, 536, 517, 524, 495, 505, 517, so "1" is far narrower than "0". With `tnum` on, every digit becomes 510 wide at 400, 525 at 500 and 540 at 600. So `font-variant-numeric: tabular-nums` works and is needed.

Other faces: Castoro (both latin files) has `lnum` but no `tnum`, and its default digits are proportional (372 to 581). Kalam latin has neither, with proportional digits (314 to 608). Kalam Devanagari, Tiro Devanagari Marathi, Tiro Kannada and Noto Sans Kannada have neither feature and no Latin digits.

Sources: local read of every `.woff2` under `C:\Projects\susegad-ui\packages\tokens\fonts\` (fontTools 4.58.5, GSUB FeatureList and `hmtx`; the `tnum` substitution glyphs were followed and their widths read). Checked 8 November 2026. The library already uses `tabular-nums` in data-table, otp, progress, player, voice-note and others.

What this means for the piece: set `font-variant-numeric: tabular-nums` on issue-card and series-row numerals in Mukta (it is real, not synthesised); never put numerals in Castoro or Kalam if columns must align.

## 2. Web Share with files (issue-card PNG export)

Needs a secure context (HTTPS) and transient user activation (a click or tap), and is gated by the `web-share` permissions policy (an iframe needs `allow="web-share"`). Call `navigator.canShare({ files })` first; it returns false if file sharing is unsupported. Permitted types are limited to audio, image, PDF, video and text families, and `image/png` is within them. Browser support for file sharing per web.dev: Chrome 128 (desktop), Edge 93, Safari 14, Firefox only behind a flag; Chrome on Android has supported files for much longer. Desktop is patchy: Windows and macOS Safari/Edge work, Chrome desktop only from 128, Firefox desktop no, so keep a download fallback. Title and text alongside files: reported dropped or ignored on iOS (WebKit bug 251500, February 2023, "cannot share image AND text"; forum reports of sharing to WhatsApp needing a blank title). I found nothing confirming this is fixed on iOS 18 or 26, so treat it as unknown and test on a device. File size limits: unknown; I found no published number for either platform.

Sources:
- https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share (MDN, last modified 16 July 2026)
- https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare (MDN, last modified 23 June 2025)
- https://web.dev/articles/web-share (undated)
- https://bugs.webkit.org/show_bug.cgi?id=251500 (reported February 2023)

What this means for the piece: share `{ files: [png] }` only, from a tap handler, after `canShare` says yes; put the words in the image, send no `title` or `text`, and fall back to a download link.

## 3. Native `<dialog>` full-bleed on iOS Safari (holdup)

Partly unknown; I could not find a source that tests your exact CSS. What I found: on iOS 26 the `::backdrop` did not extend under Safari's translucent address bar (WebKit bug 300965, reported 17 October 2025, marked fixed 21 October 2025). The reporter disputed the fix on 23 to 26 November 2025 and filed bug 303167 for what remained; the related viewport and safe-area issue is bug 301108. I did not read their final status. Separately, `100dvh` has had mis-sizing bugs on iOS (bug 281063, iOS 18, reported fixed by some users in 18.2 beta; bug 261185, `svh` and `dvh` equal when the toolbar state changes), and the on-screen keyboard shrinks `dvh`. `env(safe-area-inset-*)` is only non-zero with `viewport-fit=cover` in the page's viewport meta (standard behaviour; not re-verified in a source today). `dialog.requestClose()` arrived in Safari 18.4 (WebKit blog). `showModal()` itself makes the page behind inert; it does not stop the page scrolling on iOS, so lock scroll yourself. I found no 2025 to 2026 WebKit bug specifically about focus return after a dialog closes.

Sources:
- https://bugs.webkit.org/show_bug.cgi?id=300965 (October to November 2025)
- https://bugs.webkit.org/show_bug.cgi?id=281063 (iOS 18)
- https://bugs.webkit.org/show_bug.cgi?id=261185
- https://webkit.org/blog/16574/webkit-features-in-safari-18-4/ (Safari 18.4)

What this means for the piece: size the holdup with `inset:0; width:100%; height:100%` or `100dvh` plus safe-area padding on the content, paint the dialog itself (not just `::backdrop`) edge to edge, lock page scroll in script, and check on an iOS 26 phone.

## 4. `getUserMedia` and `MediaRecorder` on iOS Safari (voice capture)

Reported. Safari has recorded `audio/mp4` (AAC) since 14.1. Safari 18.4 (iOS 18.4) added WebM with Opus audio ("now supports creating WebM files using the Opus audio codec", WebKit blog), so `isTypeSupported('audio/webm;codecs=opus')` is true from 18.4 and false before. Secondary guides report `audio/mp4` is still true on 18.4 and later. Ogg Opus is reported as not working even on 18.4 (a May 2025 blog, conflicting with another guide), so do not rely on it. The default `mimeType` Safari chooses is not confirmed by any primary source; always probe. The permission prompt appears in Safari at the first `getUserMedia`. In an installed home-screen app it works but is less reliable: WebKit bug 215884 reports prompts recurring when the hash or route changes (still reported on iPhone iOS 16.6.1 in September 2024), and an Apple Developer Forums thread (August 2025, iOS version not stated) reports `MediaRecorder` recording the first time from the home screen and then not starting after reopening until the phone restarts; a WebKit engineer replied it had been unreliable in the past and no fix was posted.

Sources:
- https://webkit.org/blog/16574/webkit-features-in-safari-18-4/ (Safari 18.4)
- https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/isTypeSupported_static (MDN, no Safari table in the extract)
- https://bugs.webkit.org/show_bug.cgi?id=215884
- https://developer.apple.com/forums/thread/797987 (August 2025)
- https://www.buildwithmatija.com/blog/md/iphone-safari-mediarecorder-audio-recording-transcription (secondary, 2025)

What this means for the piece: probe in order `audio/webm;codecs=opus`, `audio/mp4`, then default; name the file by the type that was chosen; stop all tracks on finish; keep a "choose a file" fallback because standalone mode can fail on a second launch.

## 5. `<input type="file" accept="image/*" capture="environment">` (snap)

Reported, with a conflict. web.dev says that with `capture` the system camera app opens directly and, on Android, the user can no longer pick an existing picture; `"environment"` asks for the rear camera, `"user"` the front. Without `capture`, iOS Safari offers take photo, photo library or iCloud. web.dev does not say what iOS does with `capture`; other summaries say it opens the camera on iOS, but I found no primary source and I know this has varied by iOS version. Desktop browsers ignore `capture` and open an ordinary file picker. The value is a hint; the device may ignore "environment". Light DOM placement: no reason it would fail, because the attribute is read from the input element itself and a custom element's light DOM is ordinary document DOM (not verified on a device). A visually hidden input opened by a `<label>` or `.click()`: both count as user activation if they run inside the tap handler; keep the input in the layout (not `display:none` on some older browsers is a known worry, unverified here), for example use a clipped `.visually-hidden` style, and call `click()` synchronously in the handler.

Sources:
- https://web.dev/articles/media-capturing-images (undated)
- https://codeshack.io/references/html/capture (secondary)

What this means for the piece: snap should treat `capture` as a hint, accept that iOS may show its chooser, and always work with an ordinary file pick as the fallback.
