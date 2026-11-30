# Runbook: how a run works here

*Standing method for every run. A goal file (`docs/GOAL-*.md`) holds only its ladder: build order and each rung's exit gate. Where `GOAL-OCTOBER.md` §1 and §3 to §6 or `GOAL-OCTOBER-RESUME.md` §2 differ, this file takes precedence.*

**Active post-0.2.0 campaign (owner's word, 27 November 2026): Scene polish & kernel v0.11** on `run/scene-polish` (elevating `taverna`, `posta`, `dar`, `pahat`, `vahi`, `nod`, and `ferry` to the visual standard of `paus`, `khazan`, `mankurad`, `vad`, `tollem`, `abri`, `mosaico`, `vel`, and `themb`, under the Atelier Head + Fast Worker pattern). Release 0.2.0 shipped on 26 November 2026 (`efe5804`). Prior ladder notes: **Interleaved (10 November 2026): `docs/GOAL-WRIGHT-PIECES.md`** on `run/wright-pieces`, **then `docs/GOAL-RICHER-CAPTURE.md`** on `run/richer-capture`, each cut from `main` in bench2 after the preceding branch merges, both on the experimental lane ahead of the graduation rigour day. `docs/GOAL-ALMANAC-PIECES.md` (8 November) ran on `run/almanac-pieces` and merged on 10 November. `docs/GOAL-HTMX.md` (6 November) ran first on `run/htmx` and merged on 8 November. **Previous goal: `docs/GOAL-RIGOUR.md`** (rigour as machinery, on `run/rigour`, from the rigour audit of 17 October). Deferred verification lives in `docs/DEBT.md`. `docs/GOAL-GRADUATION.md` is built on `run/graduation` (`a9f380b`); its rigour day runs on this goal's machinery. Next is `docs/GOAL-GRADUATION-2.md` (owner's ruling of 17 October). A fresh Sutradhar picks up from `docs/GOAL-RIGOUR.md`'s "State at handover". The Conclave postcard (`docs/GOAL-POSTCARD.md`) was parked on 14 October 2026; its backlog is `docs/requests/2026-10-14-postcard-parked.md`, and its branch is `run/postcard` at `a9d2aa5`. The following goal comes from the owner's brainstorm on displaying the library at the event. The math pass, text tier, and bake-and-reflow are closed (`docs/LEDGER.md`). The conclave run remains parked at `run/conclave` (`a189ca4`).

## 1. Read first, once

1. `C:\Projects\AGENTS.md`, then this repository's `AGENTS.md`.
2. `docs/CHARTER.md`: library architecture and contracts.
3. This file, then the active goal.
4. Your kernel in `.claude/agents/` (Sutradhar also reads the other three).
5. `docs/LEDGER.md`, from the last "Run start" entry to the end.

Read requests, research, and reviews on demand when a rung cites them.

## 2. Who does what

| Seat | Who | Owns |
|---|---|---|
| Owner | Sarat | Rulings, real devices, anything public |
| Command center | Opus session in home (`C:\Projects\susegad-ui`), on `main` | Merging into `main`, deploying on the owner's approval, maintaining the two benches (§3), owner communication, writing goals and requests |
| Sutradhar | Fresh session per goal, in bench2 (`C:\Projects\susegad-bench2`) | The goal's ladder end to end on its integration branch |
| Karigar | Subagent | Implementation within a slice boundary |
| Rasika | Subagent | Review at the slice's tier |
| Kathakar | Subagent | User-facing and documentation copy |

## 3. Where you work

### Two benches, no other checkouts

Defined in decision 0032 (from AsymmFlow's rule of 1 November, `C:\Projects\AGENTIC_SWARM_PROTOCOL.md` § Two Benches). Before 5 November, each slice used its own branch and worktree, reaching 25 trees, a shared `node_modules` junction behind the worst incidents in §10, and a shared stash stack. On four cores, extra worktrees added setup overhead and risk without speedups.

- **Home:** `C:\Projects\susegad-ui`, on `main`. Reserved for the command center; no other agent writes there while a run is active.
- **Bench2:** `C:\Projects\susegad-bench2`, a single persistent second checkout with its own `npm ci`. Sutradhar executes the active goal there on the goal's integration branch (e.g., `run/graduation`). Re-point it with `git switch` once the previous run commits; never delete and recreate it.
- **Single integration branch per run:** Sutradhar workers share bench2 and its integration branch using disjoint write boundaries. A slice's boundary is the item's folder (its demo, docs, and copy), matching AsymmFlow's `pkg/<domain>` convention. Shared ground (§4a) allows one worker at a time. Generated files, the registry index, and `SKILL.md` belong to Sutradhar alone.
- **Commit slices directly by path:** Builders commit only their assigned paths via `git add <paths>` and `git commit -m "…" -- <paths>`. Never use `git add -A`, `.`, `-u`, or `commit -a`, and never run `switch`, `checkout`, `restore`, `reset`, `rebase`, or `merge`. If a commit hits `index.lock`, wait a few seconds and retry; never delete the lockfile. `gate-tier --enforce` tracks each direct commit as its own unit (`Slice: commit <hash>`), so a shared-ground fix round lands as one commit cited in the re-review.
- **Scoping `--changed` in a shared tree:** `--changed` picks up edits from concurrent workers, widening the check scope rather than narrowing it. Set `SG_BASE` to the run's head at brief time and run the broader checks rather than modifying gate tooling (amber, and frozen under §4a).
- **Branch switching:** Belongs to Sutradhar, only when no worker is active. Never switch a dirty tree: commit `wip(<branch>): …` by path first (never stash), and squash at merge.
- **Exclusive bench ownership:** Never run two orchestrators on the same bench. A second concurrent campaign (e.g., lab work) uses home only when the command center is idle and the owner approves; otherwise it waits. Maximum two active campaigns per repo.
- **No extra checkouts:** Zero slice worktrees, review scratch trees, `isolation: "worktree"` agent calls, or checkouts under scratchpad or `Temp`. The shell guard blocks `git worktree add` outside bench2, and a hook blocks worktree-isolated agent calls. Reviewers needing `main` read it via `git show main:<path>` or `git diff main...HEAD`. Baseline runs of `main` happen in home with command center approval, or via `ci/` (§6).
- **Post-switch refresh:** Run `node registry/build.mjs` only if registry inputs changed, and `npm ci` only if `package-lock.json` changed.
- **Rung-start sync:** At the start of each rung, Sutradhar merges `main` into the integration branch in bench2.
- **Generated files:** Rebuild `registry/registry.json`, `custom-elements.json`, and `references/` rather than hand-merging them. Run `node registry/build.mjs`, then `npm run gates`.
- **Ledger merges:** `docs/LEDGER.md` uses union merge (`.gitattributes`), preserving both sides without conflict. If ordering drifts, reorder entries; never drop one.
- **Dependencies:** Each bench keeps its own standalone `node_modules` from `npm ci`. Never create links or junctions between checkouts (§10).

## 4. The machine

The owner's machine has **4 cores and 16 GB RAM**. In rung 3 of October, up to twelve concurrent agents launched browsers, causing reviews to take 2-3x their targets, perf checks to fail on `main`, and every failure to require standalone re-runs.

Operating limits:

- **Browser slot limit:** `tools/lib/slots.mjs` caps concurrent browser processes at two (`SG_BROWSER_SLOTS`). Slots are FIFO: a waiter holds its queue position ahead of later callers, including runners releasing and re-acquiring a slot. Never override the limit to 0.
- **Agent concurrency limit:** Cap active subagents at four; a fifth adds pure queueing overhead.
- **Check scope:** Individual slices run `npm run check -- --changed`; full three-engine runs execute in the `ci/` lane once on the merged integration branch (§6).
- **Quiet baselines:** Record timings and perf measurements on an idle machine with load noted; measurements under load are unreliable.
- **Harness rules:** `.claude/settings.json` sets a one-hour prompt cache for subagents, 10-minute default foreground timeout (30-minute max), compaction near 400k tokens, and hooks blocking `git worktree remove --force`, bare `git stash`, `git worktree add` outside bench2, and `isolation: "worktree"`. Work within these constraints.
- **Single-round agents:** Each build, fix round, and re-review runs in a fresh agent handed context via the commit and report. Between 1 and 11 October, long-lived contexts reached 950k tokens and spent ~57% of token cost re-reading history (`docs/runs/2026-10-12-harness-review/`).
- **Screenshot inspection:** Every image read remains in context for all subsequent turns. Builders inspect their contact sheet once; Sutradhar asks what appears in named cells rather than re-reading images.

## 4a. Two lanes: rigour at promotion (decision 0031)

Every registry item carries a `stability` label governing verification requirements:

- **Experimental lane:** Slices confined to `experimental` items (their folders, demos, docs, and copy) owe the slice gate in §5.3 in Chromium (plus WebKit for interactive components), Sutradhar's diff and contact-sheet inspection, and owner review. Rasika tiers, Kathakar passes, three-engine suites, and DEBT rows are deferred until promotion.
- **Shared ground:** Changes touching `packages/core`, the engine, tokens, type, export, the server, the check harness, outcome-deciding files, any item above `experimental`, **any path unowned by a registry item**, or **any experimental item depended on by another item** follow the full slice path in §5 (`laneOf` in `tools/gate-tier.core.js` decides).
- **Promotion (`experimental` to `beta` or higher):** Full verification is settled once at promotion across all promoted items: three-engine CI (§6), Rasika at `gate-tier`'s tier (Full for new scenes, components, or recipes), Kathakar plus native-reader sign-off for Indian languages, and idle-machine perf. `stabilityReason` cites the review file and `ci/` run.
- **Public pages:** Experimental items exposed publicly (deployments, events, client work) require a Standard Rasika pass on visible output and a Kathakar copy pass before release, even if internals stay `experimental`. The goal assigns this as a rung gate and the command center verifies the canonical line before deploy.
- **Local engine scope:** Local runs cover Chromium, plus WebKit for interactive work in hand. Three-engine sweeps run only in `ci/`.
- **Machinery freeze:** Hold off adding new gates, tier rules, or registers until scene checks are faster.

## 5. How a slice goes

Slices on the experimental lane (§4a) execute steps 1 to 3 and 7 below; steps 4 to 6 wait until promotion.

1. **Brief:** Sutradhar supplies each agent with:
   - the absolute checkout path (bench2), branch head at brief time (`SG_BASE`), and write boundary;
   - the slice scope and required gate;
   - the verbatim shared-checkout notice: `"You share this checkout and branch with other workers. Edit and commit only your own paths (`git commit -- <paths>`). Do not revert, restore or reformat anyone else's files, and do not switch, reset, rebase, merge or stash."`;
   - the specific contact-sheet cells to describe.

   Agents ignore "Environment update" directory notices triggered by Sutradhar's own moves. The registry index and `SKILL.md` belong solely to Sutradhar.
2. **Build:** Karigar implements a complete Susegad component or scene:
   - a pure core with Node unit tests;
   - all three registers and a reduced-motion still;
   - compliance with the touch contract (`docs/contributing/touch-contract.md`) and conformance table (`docs/contributing/conformance.md`);
   - generation prompt, docs, registry entry, byte budget, and demo page.

   New checks must fail against a broken fixture before counting. Planted faults patching files (`--break` rows, `patch` pairs, `.replace` on served responses) must use a literal needle detectable by `tools/lib/mutants.test.mjs` (`npm test`), or be listed with a reason in `tools/lib/mutants.allow.json`.
3. **Slice gate:** Builders run `node tools/rigour.mjs --scope=slice` before reporting, executing `npm run gates:slice`, `npm run check -- --changed`, `npm run smoke -- --changed` (zero errors, axe clean, zero horizontal overflow at 390 px), and `gate-tier`, outputting one JSON summary. Add `--engines chromium,webkit` for interactive changes. In addition:
   - run axe on open overlay states (dialog, drawer, popover, menu) via the component check or `npm run smoke -- --open`;
   - record accessibility tree baselines for new demo pages (`npm run smoke -- --record-a11y --page <path>`) so reviewers can inspect `tools/a11y-baseline/*.aria.yml`;
   - run `node tools/review-pack.mjs --changed`, inspect the contact sheet, and cite the pack path and commit.
4. **Review:** Run at the tier reported by `node tools/gate-tier.mjs` (requests marked `gate: full` raise the tier; nobody lowers it). Tiers bind on shared ground (§4a) under every goal; experimental slices defer review to promotion. `gate-tier --enforce` validates only the canonical line (`.claude/agents/rasika.md` §11): `Rasika: <pass | pass with notes | changes needed | blocked>. Tier: <tier>. Slice: <branch> (<hash>)`, one per unit in `docs/reviews/`. Direct commits form their own unit (`Slice: commit <hash>`). `changes needed` does not satisfy a tier.
   - **Light:** No review agent; Sutradhar reviews the diff and evidence pack.
   - **Standard:** Rasika reviews from the pack, inspecting one motion strip if animated, keyboard paths if interactive, and all new strings against copy standards.
   - **Full:** Rasika runs its complete kernel review.
   - `gate-tier` classifies `tools/` and `*.check.mjs` as Light, except outcome-deciding files (`tools/checks.mjs`, `tools/smoke.mjs`, `tools/lib/{flakes,changed,harness,smoke,component-check}*`, `docs/BROWSERS.md`), which require Standard+. Any slice altering check assertions must declare `Gate: standard` (or `Gate: full`) on its own line in the merge commit message (`--enforce` only raises tiers).
   - **Re-reviews:** Inspect prior findings and modified files at Standard, unless fixes touched a shared primitive. Fixes confined to Node-tested pure logic (zero rendering, CSS, or shared primitives) drop to Light (Sutradhar reviews the diff and red-first tests). Browser lifecycle fixes (loading, teardown, contexts, fonts) remain Standard.
5. **Copy:** Kathakar writes all strings in Full-tier slices, all Indian-language copy (flagged for native review), and all public-facing landing pages. Light-slice strings are checked by `copy-lint` (`npm run gates`); Standard-slice strings are checked by Rasika during review.
6. **Deferrals (`docs/DEBT.md`):** Unverified gates, suites, engines, or rulings require a DEBT row specifying location, date, and source; ledger bullets alone fail the gate. Experimental-lane deferrals (§4a) are tracked automatically as `owed at promotion` by `gate-tier --enforce`; copy that summary line into the rung's ledger entry.
7. **Integration commit:** Builders commit directly on the integration branch (§3). Sutradhar inspects `git show <hash>`, rebuilds generated files, commits them by path, and runs `npm run gates`. Fix mistakes with follow-up commits rather than reverting neighbouring work. Note: `npm test` alone misses stale registries (on 12 October, a `packages/core` merge passed `npm test` with a stale `registry/registry.json`, caught first by public snapshot CI). Record one line per slice in the rung's ledger entry (§8).

## 6. A rung's exit gate

1. Every rung-specific exit criterion in the active goal.
2. **Full suite on the merged integration branch:**
   - **Local:** `node tools/rigour.mjs --scope=rung --base <rung-base>` (gates, `gate-tier` across merges, plus smoke and `npm run check` on changed items in Chromium). Pass `--full` only on an idle machine when nobody is waiting.
   - **Three-engine CI (`ci/` lane):** Runs Linux checks across all three engines in ~30 minutes off the local 4 cores. From a public-repo clone: run `node tools/publish/export.mjs --ci-branch <clone>`, rename the branch to include the head hash (`ci/<branch>-<sha>` to avoid force-pushes: DEBT 65), push, and open a draft PR. Sutradhar and the command center are permitted to push `ci/*` branches and open draft PRs only; close the PR and delete the branch once results are recorded.
   - **Baseline comparison:** Compare **per check and engine** against a `ci/` baseline of the rung's base (never per shard).

   Failures matched by an unexpired row in `docs/BROWSERS.md`'s known-flake table (marked `known`) are recorded without re-running. Any other failure is new: fix it, or open a DEBT row and add a reproduced flake row (`tools/until-fail.mjs`) documenting the cause. Baseline-shared failures still receive rows.
3. Handover (§8).

Gates that did not run are recorded as "not run" and never marked passed.

## 7. Authority zones (standing; goals may add)

- **Green (pre-approved):**
  - everything in this repo and bench2 except home's working tree;
  - branches and commits outside `main` (across the two benches only, §3);
  - dev dependencies whose current stable version has been verified;
  - scratch projects and cloned public repos under the session scratchpad.
- **Amber (allowed with ledger justification and tight diff):**
  - runtime dependencies for any item (default: reject);
  - changes to gate tooling;
  - edits to `tools/publish/export.mjs`'s `PRIVATE` list or `DENY` pattern;
  - promoting a browser engine to a required CI gate.
- **Red (prohibited; log as a blocker for the owner and proceed):**
  - merging into `main`, pushing to remotes, or pushing tags;
  - publishing to npm or public registries;
  - deploying the docs site (requires the §4a public-page canonical line first);
  - creating or signing into accounts, or touching live stores/payments;
  - contacting external parties;
  - editing outside this repo, rewriting git history, or altering global config.

## 8. The ledger and the handover

- **Run start and run stop:** One entry each, noting system time (`date`) and the commit heads of `main` and the integration branch.
- **Per-rung entry (written at the rung exit gate):**
  - one line per slice: commit hash, tier, Rasika canonical line, and timings;
  - per-engine suite counts, local and `ci/` (with run IDs);
  - baseline-shared failures and DEBT rows opened or closed;
  - `gate-tier --enforce` summary line, listing items owed at promotion;
  - pending owner gates;
  - residual risks;
  - next action;
  - agent cost summary from `node tools/loopcost.mjs --since <run start>`;
  - Sutradhar's evidence block (below).

  Add mid-rung entries only for incidents (lost work, broken gates, dropped agents) or closed owner threads.
- **`docs/runs/<goal>/rung-N.md`:** Notes for the command center covering priority review items, goal deviations, and merge notes.
- **Evidence block (required for every seat):** Every report, review, delivery, and rung ledger entry ends with this prose block (never JSON):

  ```
  ran:     each gate or command, the commit it ran at, and its last line (pass counts, axe, perf with its baseline and CPU busy)
  looked:  what you looked at yourself, by name (cells, pages, files, diffs), and what is in it
  not run: each gate, engine or path that did not run, and why; a deferral names its DEBT row, or `owed at promotion` on the experimental lane (§4a)
  ```

  Each seat's kernel defines what its `looked` line must cite. Missing evidence invalidates the gate: report the gap explicitly.
- **Independent cadence:** The command center merges rung by rung on its own schedule. Proceed to the next rung unless blocked on an owner ruling.

## 9. Owner rulings

Goals list required rulings alongside a **default**. Build to the default and tag it `"default, awaiting owner"` in the run doc. Rulings arriving later apply as targeted updates. Never stall a rung waiting on a ruling that already has a default.

## 10. Running agents: operational lessons

Lessons paid for in prior runs apply across all four kernels:

- **Never junction or symlink `node_modules` into a worktree:** On Windows, worktree removal traverses junctions and symlinks and deletes their targets even without `--force` (on 6 October, the main checkout lost `node_modules` and 34 tracked files; on 12 October, a reviewer's `ln -s ../../node_modules` caused `git worktree remove` to wipe `packages/cli` and `packages/mcp` workspace links). The shell guard blocks creating `node_modules` links and removing worktrees containing any link. Remove existing junctions with `cmd //c rmdir` first. Since 5 November, scratch worktrees are banned (§3); each bench runs its own `npm ci`.
- **Never use `git stash`:** `list` and `show` are read-only and safe, but every worktree shares one stash stack (on 12 October, a `stash`/`stash pop` pair injected edits across worktrees). Save in-progress work with `git commit -m "wip(<branch>): …" -- <paths>` and squash at merge. Never run `git reset --soft` in a shared bench. Read `main` via `git show main:<path>` or request a baseline run in home (§3).
- **Wait on background runs with one blocking call, never poll:** Ending a turn while a background task runs leaves an agent idle indefinitely. Run checks under 10 minutes in the foreground; for longer runs, block on a single `Monitor` call or wait-until-done command rather than looping `sleep; tail`. Commit WIP before starting long runs.
- **Kill only your own processes by PID:** Never kill by executable name or command line (`tools/checks.mjs`, `node`, `chrome`), as concurrent agents run identical binaries (on 9 October, pattern-killing `tools/checks.mjs` risked terminating two sibling runs).
- **Handle overlapping messages safely:** Check `git log` before nudging an agent, include `"if this crossed with your reply, ignore it"`, and confirm an explicit stop before touching files another agent may edit.
- **Do not message finished builders:** Sending a follow-up to an agent that already reported wakes it inside its former tree (on 13 October, two builders collided in the same tree). Send mid-build corrections only while `git log` confirms active work; otherwise route fixes to the next round's brief.
- **Resume dropped agents from their commits:** Agents hitting usage limits or `ECONNRESET` preserve committed work. Inspect the diff and resume with `"your work is at <hash>, carry on"`.
- **Delegate blocked merges to Sutradhar:** If the auto-mode classifier blocks a worker's `git merge`, Sutradhar executes the merge.
- **Request specific coordinates and cell contents:** Ask `"name the cell"` or `"report the pixel gap"` rather than `"did you look?"`, which invites unverified yes answers.
- **Doubt the instrument first:** Before diagnosing anomalous numbers, verify page load, matching viewport sizes, and matching parameters. Perf ratios require a Paus baseline from the same run.
- **Check consent logic in every fallback:** `"When X fails, do Y"` branches can inadvertently trigger autoplay.
- **Require a flake row for known failures:** Baseline comparison across ~50 tries found zero new reds (rigour audit, 17 October); expiring per-clause rows in `docs/BROWSERS.md` replace baseline guesswork. Reproduce flakes with `tools/until-fail.mjs` before adding a row.
- **Fix broken gates the same day with a test:** Known-false gates train agents to bypass verification.
- **Update kernels after every rung:** Record seat-specific lessons in that seat's kernel and log the change in `docs/kernels/CHANGELOG.md`; record cross-seat rules here.
