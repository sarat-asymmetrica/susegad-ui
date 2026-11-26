# susegad-mcp

The Susegad UI MCP server exposes five stdio tools to agent harnesses: `search` the registry, `info` for full item metadata and agent prompts, `preview` for poster URLs, `add` to copy items into a project, and `diff` to inspect local changes. `add` and `diff` invoke `@susegad/cli` directly so outputs, SHA-256 verification, and `susegad.json` lockfile tracking match `susegad` CLI behavior.

Requires Node 22 or later and `@susegad/cli`. Run with `npx @susegad/mcp` (0.1.0 on npm) or from a repo clone. Start the server with its working directory set to the target project.

## Running manually

```sh
node packages/mcp/bin/susegad-mcp.mjs
```

Without `--registry`, the server reads the local checkout index when run inside the repo, or falls back to `https://susegad.asymmetrica.ai/registry/registry.json`. Override the registry location via `--registry` or the `SUSEGAD_REGISTRY` environment variable:

```sh
node packages/mcp/bin/susegad-mcp.mjs --registry https://susegad.asymmetrica.ai/registry/registry.json
node packages/mcp/bin/susegad-mcp.mjs --registry ../some-project     # repo directory containing registry/
```

## Tools

| Tool | What it does |
|---|---|
| `search` | Search by query words, `kind` (`package`, `scene`, `surface`, `component`, `recipe`, `adapter`, `template`), and `register` (`quiet`, `warm`, `playful`). Returns name, title, type, description, version, and stability, or an empty list when no items match. |
| `info` | Return full details for an item: target file paths, dependencies, registers, stability, budget, prompt path, and prompt contents. |
| `preview` | Return live-site poster URLs across registers and themes so a harness can preview scenes and items that ship a demo page. |
| `add` | Copy items and their dependencies via `@susegad/cli` `add`. Options: `dir` (default `src/lib`), `cwd` (default server working directory), `dryRun`, `overwrite`, `registry`. |
| `diff` | Compare copied files against the registry via `@susegad/cli` `diff`. Checks all items in `susegad.json` when `items` is omitted; `patch: true` includes line diffs. |

Tool failures return `isError: true` along with the CLI error text (such as unknown item suggestions) without crashing the server or writing partial files.

## Harness setup

Replace `<repo>` with your Susegad UI checkout path (use forward slashes on Windows). Each snippet follows the harness's official documentation.

### Claude Code

`claude mcp add --transport stdio susegad -- node <repo>/packages/mcp/bin/susegad-mcp.mjs`

Or in `.mcp.json` / `~/.claude.json`:

```json
{ "mcpServers": { "susegad": { "type": "stdio", "command": "node", "args": ["<repo>/packages/mcp/bin/susegad-mcp.mjs"] } } }
```

Source: Claude Code docs, "Connect Claude Code to tools via MCP" (https://code.claude.com/docs/en/mcp).

### Codex

`codex mcp add susegad -- node <repo>/packages/mcp/bin/susegad-mcp.mjs`

Or in `~/.codex/config.toml` / `.codex/config.toml`:

```toml
[mcp_servers.susegad]
command = "node"
args = ["<repo>/packages/mcp/bin/susegad-mcp.mjs"]
```

Source: OpenAI Codex MCP docs (https://developers.openai.com/codex/mcp/).

### Hermes

`hermes mcp add susegad --command node --args <repo>/packages/mcp/bin/susegad-mcp.mjs`, or in `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  susegad:
    command: "node"
    args: ["<repo>/packages/mcp/bin/susegad-mcp.mjs"]
    cwd: "<your-project>"   # target project directory
```

Source: Hermes Agent MCP docs (https://hermes-agent.nousresearch.com/docs/user-guide/features/mcp/).

### OpenCode

In `opencode.json`:

```json
{ "mcp": { "susegad": { "type": "local", "command": ["node", "<repo>/packages/mcp/bin/susegad-mcp.mjs"] } } }
```

Source: OpenCode MCP docs (https://opencode.ai/docs/mcp-servers/).

### Verification notes

These configurations were verified against each harness's documentation on 3 October 2026:

- **Working directory (`cwd`):** Hermes and OpenCode document `cwd` in their MCP server schemas. Claude Code and Codex also document `cwd`, though cross-project examples are limited; either launch the MCP entry from your project directory or pass `cwd` in `add` and `diff` calls.
- **Package vs. clone:** `@susegad/mcp` 0.1.0 is published on npm, so `npx @susegad/mcp` can replace `node <repo>/packages/mcp/bin/susegad-mcp.mjs`. Repo paths are shown here for contributors testing local changes.

## Tests

```sh
node --test packages/mcp/mcp.test.js
```

The test suite runs offline against the `registry/fixtures/good` fixture served locally via `tools/serve.mjs`. It tests stdio framing (`initialize`, `notifications/initialized`, `tools/list`, `tools/call`), error responses (empty search results, unknown items, unknown tools, malformed JSON), and pure helpers (`searchItems`, `needsOf`, `posterSet`).
