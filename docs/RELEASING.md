# Releasing

Susegad UI installs source files directly into user projects (shadcn-style), so releasing covers two paths: tagging a repository snapshot (for git tracking and `susegad add --ref <tag>`), and publishing `@susegad/cli` on npm (see `docs/ROADMAP.md` open questions regarding npm name reservation).

This document covers creating the repository release tag. It does not execute `npm publish`, `git push`, or GitHub releases; the owner performs all public publishing steps manually.

## Semver

Rules are defined in [`docs/ROADMAP.md`](ROADMAP.md#semver-for-a-visual-library):

- **Major:** Removed or renamed attribute, event, slot, CSS custom property, token, or registry field; or a changed default that alters behaviour.
- **Minor:** New components, parameters, or registers; or a visual redraw of a scene or skin (documented in the changelog with before-and-after screenshots).
- **Patch:** Bug fixes that preserve the public API and drawing composition.

## Steps

1. **Verify all checks pass:** Run `npm test`, `node registry/build.mjs --check`, `npm run docs:build` (0 failures; builds the gallery), `node tools/cem.mjs --check`, `node tools/skill-inventory.mjs --check`, and `npm run check` (every engine CI runs; see rung 4). If any check fails, halt the release until fixed.
2. **Promote Unreleased to a version:** In `CHANGELOG.md`, rename `## [Unreleased]` to `## [x.y.z] - YYYY-MM-DD` (current date, IST), add a fresh empty `## [Unreleased]` above it, and update comparison links at the bottom of the file.
3. **Bump package versions:** Update `version` in the root `package.json`, and update `packages/cli/package.json` if the CLI changed since its last release. These versions track independently: root tracks the library, while the CLI version is what npm publishes.
4. **Commit the release:** Create a single commit `"Release x.y.z"` modifying only `CHANGELOG.md` and the version bump file(s).
5. **Tag the commit:** Run `git tag -a vx.y.z -m "x.y.z"` on that commit. Leave it unpushed locally; the owner pushes tags (`git push origin vx.y.z`) when ready to publish.
6. **Export public snapshot:** Run `node tools/publish/export.mjs --out <path to the public clone>` to refresh the public snapshot from the release commit (see the script header for excluded private paths). The owner commits and pushes that clone separately, referencing this tag in the commit message.

## What this repo does not do yet

- **Automated publishing:** CI (rung 3) runs tests and checks on push and pull request; it never pushes tags, creates GitHub releases, or runs `npm publish`.
- **Manual npm publishing:** The owner publishes manually with 2FA (`@susegad/cli` and `@susegad/mcp` were published at 0.1.0 on 2026-10-06). Publish `@susegad/cli` before `@susegad/mcp`, which depends on it:
  `npm publish -w @susegad/cli -w @susegad/mcp --auth-type=web`.

## CI on a private branch

Public CI normally tracks `main` only. To run CI on a private integration branch or slice before merge, start from a clone of the public repo:

1. Run `git -C <clone> fetch origin` (the new branch starts from `origin/main`).
2. From the private branch under test, run `node tools/publish/export.mjs --ci-branch <clone>`. This commits the public tree of `HEAD` to `ci/<branch>` in the clone (`run/rigour` becomes `ci/run-rigour`) and prints the next two commands. It refuses clones with uncommitted changes, checkouts of this repo, or detached `HEAD`, applies the private list and `DENY` scan, and never pushes.
3. The owner executes the printed commands:
   `git -C <clone> push -u origin ci/<branch>`, then
   `gh pr create --draft -R sarat-asymmetrica/susegad-ui --base main --head ci/<branch> --title "..." --body "..."`.
   The workflow runs on `pull_request` under the summary heading "Private-branch run".
4. Review the PR check results, then close the PR and delete the branch.

Pushing and opening PRs are owner-only actions. For private CI on this repo if a GitHub remote is added, see `tools/publish/private-ci.yml`. The `test` job also runs `npm audit --omit=dev --audit-level=high`, failing on high-or-critical production advisories while ignoring dev-only tooling advisories.
