# Copy standards, the done checklist and the gates

*Reference file for [`SKILL.md`](../SKILL.md), split out in rung 7 of docs/requests/2026-09-28-open-the-door.md so the top file stays short. Content moved verbatim; nothing here is new.*

## 11. Copy standards

Use sentence case, plain numbers, and active voice across every surface, with zero em dashes (U+2014, U+2015, U+2012) and zero filler phrases announcing candour or accuracy. Errors state what failed and how to recover without blaming the user. The Humane Register Doctrine (`C:\Projects\kernel-eval\docs\HUMANE_REGISTER_DOCTRINE.md`) informs reader-facing copy, while children's narrative inside `story/` keeps its storytelling register.

- **Screen and UI microcopy:** Short, scannable, verb-led (5 to 12 words), crisp everyday adult wording, zero repetitive disclaimers.
- **Website, Folio, and document prose:** Warm, sharp, peer-to-peer Goan founder voice with active verbs, unhurried rhythm, and Indian commercial grounding (Rs/₹ lakhs and crores, GST, IST, WhatsApp). Zero storybook passivity, contrast clichés, inline bold sentence-headers, or telegraphic fragments.
- **Developer docs, CLI, and MCP:** Direct technical prose using standard engineering nouns (`component`, `registry`, `dependencies`, `prefers-reduced-motion`, `user`) and natural contractions, with zero first-person CLI anthropomorphism.

| Do | Don't |
|---|---|
| The file did not upload. Check your connection and try again. | An error occurred. |
| No bookings yet. New bookings appear here with dates and payment status. | No data found. |
| Save changes | SAVE CHANGES, or Save Changes |
| 3 of 5 photos uploaded | Uploading... please wait! |
| Our lowest tariff runs from June to September. | Unbeatable monsoon deals, don't miss out! |
| The glass clears as the upload finishes. | To be transparent, this shows real progress. |
| Your card was declined. Try another card, or call your bank. | Oops! Something went wrong 😢 |

The same moment in each register (a file failed to upload):

- **quiet:** "The file did not upload. Check your connection and try again."
- **warm:** "That file didn't go through. Check your connection and try again."
- **playful:** "That file missed the turn. Check your connection and try again."

High-stakes moments (payments, errors, deadlines) stay calm and direct across all three registers.

## 12. Before you say "done"

Run every check below. Mark any unexecuted check as "not run", never as passed.

- [ ] The register fits the context, and the component renders cleanly in quiet, warm, and playful registers across light and dark themes.
- [ ] Reduced motion shows a finished still, not a blank or a half-drawn frame.
- [ ] Keyboard navigation and screen readers work end to end, and every visual state has a text equivalent.
- [ ] axe reports zero violations in every register and theme.
- [ ] Motion reflects real state: `progress` advances only when work advances, with no fake progress or infinite decorative loops.
- [ ] Colours come from tokens, and text meets 4.5:1 (3:1 for focus rings and control borders).
- [ ] Layouts work at 390 px width with zero horizontal overflow and accurate tap targets.
- [ ] Fallbacks hold without JavaScript, WebGL, custom fonts, or audio, leaving the page usable and readable.
- [ ] Byte budget and frame time are measured directly, with frame time within 10% of the Paus baseline from the same run.
- [ ] Animated scenes and components pause when scrolled off screen.
- [ ] Indian-language text includes `lang` attributes, renders in the right face, and is reviewed by a native speaker; currency uses ₹ with lakh and crore grouping where expected.
- [ ] Zero tracking and zero outbound requests to third-party servers.
- [ ] Motifs respect their tier (pan-Indian, shared practice, local, sacred). Sacred motifs only when the client leads. Traditions and artisans are credited.
- [ ] The generation prompt and words-to-code map ship with the component, with matching parameter values.
- [ ] All copy follows section 11.
- [ ] No console errors or page errors in any matrix cell.

## 13. Gates and tools

Every tool starts its own server and headless Chromium. Output goes to `.shots/` unless you pass `--out`. On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `--url /...`.

```sh
npm test                                            # every unit test: engine, core, tokens, scenes, tools, CLI, registry
node tools/serve.mjs 5173                           # then open /tools/harness/scene.html?name=paus&register=playful&theme=dark
node tools/shot.mjs paus 1 3 --register playful     # screenshots at 1 s and 3 s; exits 1 on console errors
node tools/matrix.mjs --scene paus --content        # 15 cells: 3 registers x desktop and phone x light and dark, plus reduced motion
node tools/axe.mjs --scene paus --content           # WCAG 2.2 AA in every register and theme; exits 1 on any violation
node tools/matrix.mjs --url /packages/components/toast/demo.html   # a component: every tool takes its demo page
node tools/perf.mjs --scene tollem                  # mean, p95 and worst frame time and JS bytes, next to the Paus baseline
node registry/build.mjs --check                     # manifests, files, dependencies and budgets; fails if the index is stale
node packages/cli/e2e.mjs scene-paus                # add to a fresh project outside the repo, load it, pass on sg-ready and a clean console
node apps/docs/build.mjs && node apps/docs/check.mjs  # build the docs site, then check screenshots, axe, overflow, and Expand
```

- The matrix writes a contact sheet at `.shots/matrix/<target>/index.html`. Open it and look. Generating screenshots is not the same as seeing them.
- Headless Chromium caps frames at 60 Hz and draws WebGL on the CPU. Read perf as a ratio to Paus measured in the same run, and use `--uncapped` to see the real cost of a frame.
- `--param key=value` sets a scene attribute in any tool; `--content` slots a sample heading and paragraph so you can check the scrim and calm zone.
- `tools/README.md` has every flag.
