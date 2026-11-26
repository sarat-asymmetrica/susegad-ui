# 0032: two benches, not a worktree per slice

*Command center for the owner, 5 November 2026. The owner's word: adopt the method
AsymmFlow ratified on 1 November ("Two Benches", `C:\Projects\AGENTIC_SWARM_PROTOCOL.md`
§ Two Benches), and consolidate this repo's worktrees now.*

## What we found

- **25 worktrees** under `.worktrees/`, one per slice, batch or review, last touched
  between 26 September and 19 October. Ten of them held uncommitted work. There were
  also six folders left over from reviewer scratch trees, and 87 branches.
- **The shared `node_modules` junction was dangling.** `.worktrees/node_modules`
  pointed at `.worktrees/run/node_modules`, which no longer existed. The slice trees
  had been resolving their packages wherever Node's upward search found them.
- RUNBOOK §10's worst incidents (6 and 12 October: the main checkout lost
  `node_modules`, then `packages/cli` and `packages/mcp`) all went through a link
  between checkouts. The stash cross-talk of 12 October came from many trees sharing
  one stash stack.

## What carries over from AsymmFlow, and what does not

- **The speed argument mostly does not.** AsymmFlow's measured win was Go's build
  cache, which is keyed by absolute folder path: each worktree recompiled 189k lines
  cold and kept another copy of the cache (11.2 GB). This repo is npm and Node, with
  no such cache. Its heavy cost is browsers, which `tools/lib/slots.mjs` already
  limits machine-wide.
- **The safety and setup argument is stronger here.** With two real `node_modules`
  and no links between checkouts, the whole junction failure class goes away. There
  is no `npm ci` per slice, a stash has nowhere to cross, and no tree goes stale.
- **AsymmFlow's "kernel-out" isolation maps onto registry item folders.** Most slices
  are experimental-lane work inside one item's folder (decision 0031), so workers
  already write disjoint files.

## The rule (RUNBOOK §3)

- **Home** is `C:\Projects\susegad-ui`, on `main`, for the command center.
- **Bench2** is `C:\Projects\susegad-bench2`, a long-lived second checkout with its
  own `npm ci`, for the Sutradhar on the goal's branch. Its first branch is
  `run/graduation`.
- One branch per run, not per slice. Workers share it with disjoint write boundaries,
  and shared ground takes one worker at a time. A builder commits only its own paths.
- No other checkouts. The shell guard refuses `git worktree add` anywhere except
  bench2. A new Agent hook (`.claude/hooks/guard-agent.mjs`) refuses
  `isolation: "worktree"`. Both have tests in `tools/lib/guard-shell.test.mjs`, and
  the add rule was seen to go red when its check was disabled.

## What changes in the tooling, and what deliberately does not

- **`gate-tier --enforce`: no change.** It already counts a direct commit as its own
  unit (`Slice: commit <hash>`). A slice is now a commit, so a shared-ground fix round
  lands as one commit, and its re-review names that commit.
- **`--changed`: no change.** In a shared tree it also sees the neighbours' edits, so
  it picks more checks, never fewer. A path filter would change the gate tooling
  (amber, and frozen by §4a). We accept the extra checks and set `SG_BASE` per brief.
  Revisit if the extra checks cost real time.
- **`tools/loopcost.mjs`: changed.** It read only home's transcripts. A Sutradhar in
  bench2 writes its own, so the rung's cost block would have missed the run. It now
  reads both benches' project folders.

## The consolidation, 5 November

- The ten dirty trees were saved as `wip(<branch>): …` commits on their own branches.
  They are NOT gated: squash or continue them on resume. The ledger lists each one.
- The dangling junction was removed with `cmd //c rmdir`. All 25 trees were removed
  with a plain `git worktree remove`, and none refused. A scan beforehand found no
  link in any tree.
- The two non-empty leftover folders (`rasika-layout-scratch`, `rasika-r3-scratch`)
  and two `.shots-*.txt` files were moved to
  `C:\Projects\susegad-archive\2026-11-05-worktrees-leftovers\`, and four empty
  folders were deleted. **All 87 branches were kept.**
