# susegad

The Susegad UI command line copies components, scenes, and recipes into your project as editable local source files. Requires Node 22 or later, with zero runtime dependencies.

```sh
node packages/cli/bin/susegad.mjs list
node packages/cli/bin/susegad.mjs add scene-kolam
```

## Commands

| Command | What it does |
|---|---|
| `susegad list` | List all registry items, grouped by type. |
| `susegad info <item…>` | Show files, dependencies, registers, budget, and prompt path. |
| `susegad add <item…>` | Copy items and their dependencies into your project. |
| `susegad diff [item…]` | Show which copied files differ from the registry and why. With no items, checks every installed item. |
| `susegad check [item…]` | Run the lighter gate: diff tier, lints (motif, canvas text, copy), and evidence pack. Defaults to items touched by the current diff. Run from the susegad-ui checkout, and review the contact sheet before opening a PR. |
| `susegad create [dir]` | Scaffold a site from a template in an empty directory: template pages go at the root, and library dependencies are copied into `susegad/`. |
| `susegad skill` | Install Susegad UI's skill (`SKILL.md` and `references/`) for an agent harness. |

Options: `--dir <dir>` (default `src/lib`), `--registry <repo dir, index file, file: URL, or https:// index URL>`, `--ref <commit, branch, or tag>`, `--dry-run`, `--overwrite`, `--patch` (for `diff`), `--json` (for `list` and `info`). `susegad skill` accepts `--harness <name>` (default `claude`), `--global`, and `--dir`.

## Start a site

```sh
npx @susegad/cli create my-event-site
```

(The package is `@susegad/cli` and installs the `susegad` binary. Until it is published, run it from a clone: `node packages/cli/bin/susegad.mjs create my-event-site`.)

This scaffolds a working event site (hero scene behind a poster, agenda, speakers, venue) in `my-event-site/` in English and Konkani (Devanagari and Romi scripts), then prints the generated files and next steps. The output consists of static files that any HTTP server can serve without a build step.

| Option | Description |
|---|---|
| `[dir]` | Target directory (defaults to the current directory). Must be empty (a `.git` directory is ignored); non-empty targets abort before writing any file. |
| `--template <name>` | Template to scaffold. `event` is the built-in template; `susegad list` lists available templates. |
| `--register <name>` | Starting register: `quiet` (default, suited to institutional or audit-facing pages), `warm`, or `playful`. (`--look` is accepted as an alias.) |
| `--lang <tags>` | Languages to generate, primary language first: `en-IN,gom-Deva,gom-Latn` (default) or a subset. |
| `--site <url>` | Canonical base URL such as `https://conclave.example.in` for `hreflang` links. |
| `--yes` | Skip the confirmation prompt (non-interactive runs skip it automatically). |

A template is a registry item of type `template` (`template-event`), resolved from the local index or live registry with the same SHA-256 verification. Template files land at the target root; library items land under `susegad/` and are tracked in `susegad.json` so `susegad diff --dir .` reports local edits cleanly. `--register`, `--lang`, and `--site` update `strings.js` and regenerate HTML pages with `pages.mjs`, recording those generated outputs in `susegad.json` so `diff` isolates your later edits. When `--dir` is omitted, `add` and `diff` default to the current directory if `susegad.json` is present, or `src/lib` otherwise. `susegad add template-event` is rejected because `template-event` is a site template; run `susegad create my-site` in an empty directory instead.

## Install from a commit

```sh
node ../susegad-ui/packages/cli/bin/susegad.mjs add enquiry date-range --dir public/vendor --ref main
```

`--ref` reads the registry as committed at a git ref rather than the working tree. The CLI runs `git archive` for `registry/registry.json` and `packages/` at that commit, extracts them into a temporary directory using its built-in tar reader, executes the command, and removes the temporary directory. This prevents uncommitted work or a stale local index from affecting the install. `--ref` works with `list`, `info`, `add`, and `diff` against any git repository whose commit includes `registry/registry.json`, preserving committed file bytes without line-ending conversion.

## Over HTTP and the live registry

`add` and `diff` support `http://` and `https://` registries (`--registry https://susegad.asymmetrica.ai/registry/registry.json`), fetching files relative to the index base URL. Every file's `sha256` hash is verified against the index before any write occurs; a mismatch or missing remote file aborts the command and names the offending path. `--dry-run`, `--overwrite`, and `susegad.json` lockfile protection behave identically over HTTP.

Without `--registry`, the CLI loads `registry/registry.json` from the repo checkout when present (built via `node registry/build.mjs`), or falls back to `https://susegad.asymmetrica.ai/registry/registry.json` when installed standalone.

## The skill command

```sh
susegad skill --harness claude --global
susegad skill --harness opencode            # project skills directory
susegad skill --dir somewhere/else          # custom path, skips harness lookup
```

`susegad skill` copies `SKILL.md` and `references/` into `<skills-dir>/susegad-ui/`, leaving an existing installation untouched unless `--overwrite` is passed.

Destination paths in `src/harnesses.js` are verified against each harness's official documentation:

| Harness | Without `--global` | With `--global` | Verified against |
|---|---|---|---|
| `claude` (default) | `.claude/skills/` | `~/.claude/skills/` | https://code.claude.com/docs/en/skills |
| `opencode` | `.opencode/skills/` | `~/.config/opencode/skills/` | https://opencode.ai/docs/skills/ |
| `hermes` | `.hermes/skills/` | `~/.hermes/skills/` | https://hermes-agent.nousresearch.com/docs/user-guide/features/skills/ |
| `codex` | none | none | https://developers.openai.com/codex/guides/agents-md |

Codex reads `AGENTS.md` files instead of a skills directory, so its entry is marked unverified and `susegad skill --harness codex` prompts you to pass `--dir <dir>` instead of guessing a path. Any harness lacking a documented skills directory follows this same rule.

`susegad skill` requires `SKILL.md` and `references/` alongside the CLI (present in a repo checkout or a packaged install that ships them) and exits with a descriptive error if they are absent.

## Where files go

`packages/<path>` in the registry maps to `<dir>/susegad/<path>` in your project, preserving relative imports between items:

```
packages/scenes/kolam/render.js  ->  src/lib/susegad/scenes/kolam/render.js
packages/engine/index.js         ->  src/lib/susegad/engine/index.js
```

Import them directly on a page:

```html
<script type="module">
  import './src/lib/susegad/core/index.js';
  import './src/lib/susegad/scenes/kolam/index.js';
</script>
<sg-scene name="kolam"></sg-scene>
```

## Protecting local edits

`add` writes `<dir>/susegad.json` with each item's version and file hashes. On subsequent `add` runs:

- Unmodified files are updated to the registry version.
- Locally modified files abort the operation before any files are overwritten unless `--overwrite` is passed. Run `susegad diff <item> --patch` to inspect changes first.

Hashes normalize CRLF to LF so line-ending configuration never triggers false conflicts.

## The registry

Each registry item defines a `registry.json` alongside its source (or `<name>.registry.json` for secondary items in a shared directory, such as `core/component.registry.json`). `files`, `docs`, and `prompt` paths are relative to that manifest's directory:

```json
{
  "name": "scene-kolam",
  "type": "scene",
  "title": "Kolam",
  "description": "A threshold drawing that closes as work completes.",
  "version": "0.1.0",
  "files": ["index.js", "model.js", "render.js", "meta.js", "kolam.prompt.md"],
  "dependencies": ["core", "engine", "tokens"],
  "registers": ["quiet", "warm", "playful"],
  "budget": { "jsBytes": 40000, "frameMs": 16.7 },
  "prompt": "kolam.prompt.md"
}
```

Repo-rooted paths starting with `packages/` are still accepted with a deprecation warning. The manifest schema lives in `registry/schema.json`.

All installable items live under `packages/`, including recipes (`packages/recipes/<name>/` lands in `<dir>/susegad/recipes/<name>/`, using relative imports like `../../components/toast/toast.js`). Copied files are byte-identical to the registry without import rewriting. The registry build verifies that every relative reference (JS imports, CSS `url()` and `@import`, HTML `src` and `href`) resolves within the item or its dependencies, and warns on root-absolute paths like `/tools/...`.

`node registry/build.mjs` validates all manifests (schema, file presence, acyclic dependency graph, budgets) and writes `registry/registry.json`. The CLI reads the built index and aborts if source files are newer than the index. Pass `--check` to verify index freshness or `--strict` to promote warnings to errors.

## Through shadcn

Projects using `npx shadcn add` can install items from the registry's shadcn endpoint (generated by `registry/shadcn.mjs` into `/r/` during docs builds): `npx shadcn@latest add <site>/r/scene-paus.json`. This requires `components.json` and `jsconfig.json`, omits fonts and audio, and skips `susegad.json` lockfile tracking; see [`references/install-shadcn.md`](../../references/install-shadcn.md) for details.

## End-to-end verification

```sh
node packages/cli/e2e.mjs scene-kolam [--scratch <dir>] [--shots .shots/cli]
node packages/cli/e2e.mjs scene-dot --registry registry/fixtures/good
```

This installs the item into an isolated project outside the repo, serves it over HTTP, loads it in Chromium, and passes when `sg-ready` fires, the scene renders non-empty output, and console/network logs are clean. Screenshots are saved to `.shots/cli/<item>.png`.

## Package distribution

`packages/cli` is published as the self-contained `@susegad/cli` package (`package.json`'s `files` field includes only `bin/`, `src/`, and `README.md`, with zero external dependencies or internal repo imports).

```sh
npm pack                                     # from packages/cli/: builds susegad-cli-0.1.0.tgz
npm install /path/to/susegad-cli-0.1.0.tgz   # install from tarball in a scratch project
npx @susegad/cli list --registry https://susegad.asymmetrica.ai/registry/registry.json
```

`@susegad/cli` is awaiting initial `npm publish` by the package maintainer (`susegad`, `susegad-ui`, and `@susegad/cli` were checked as available on 28 September 2026; see `docs/ROADMAP.md`). Until published, install from a packed tarball, run from a clone (`node packages/cli/bin/susegad.mjs ...`), or install from a commit with `--ref`.
