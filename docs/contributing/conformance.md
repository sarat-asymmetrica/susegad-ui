# Conformance notes

Every component's docs file includes a conformance table listing which WCAG 2.2 Level A and AA criteria it satisfies, how each was verified, and what remains the page author's responsibility. A compliance team auditing against GIGW starts at `docs/reference/accessibility.md` (the aggregated summary) and drills down into individual components. All tables are validated by `node tools/conformance.mjs`.

## The format

Under each component's `## Accessibility` section, after its prose:

```markdown
### Conformance (WCAG 2.2 AA)

| Criterion | Status | How it was checked |
|---|---|---|
| 1.4.11 Non-text contrast | Meets | `packages/components/toggle/toggle.test.js`: "1.4.11: <palette> <theme>" asserts 3:1 for every palette, light and dark. |
| 2.5.8 Target size (minimum) | Meets with author's part | Manual test, 2026-10-06: ... |
| 3.3.1 Error identification | Not applicable | A switch has no invalid state. |

**The page author owns:**

- The label text, in the language of the page.
- `lang` on a label in another language (3.1.2).
```

- **Criterion:** The criterion number and official WCAG name, verified against the specification.
- **Status:** Must be one of four values:
  - `Meets`: The component satisfies the criterion standalone, backed by repository evidence.
  - `Meets with author's part`: Met only when the page author supplies a named requirement. Both the row and the author-owns list specify the requirement.
  - `Not applicable`: The criterion does not apply to this component type, with the reason stated.
  - `Does not meet`: A documented gap, stating what fails and how it was measured. The summary page lists all such entries under "Known gaps" until resolved. Without `Does not meet`, tables would overstate compliance.
- **How it was checked:** Cites the verification evidence. Every backticked file path must exist (resolved from the repository root, then relative to the docs file). `Meets` and `Meets with author's part` rows require at least one cited file, or a `Manual test:` entry stating the procedure, target, and date. Generic claims like `"It is fine"` fail; cite a falsifiable assertion (`*.check.mjs`, a contrast unit test, or `tools/axe.mjs` with its command and result).
- **The page author owns:** A bulleted list with at least one entry (alt text, heading hierarchy, inline `lang` attributes, custom colour overrides, sticky overlays obscuring focus).

Escape literal pipes inside table cells as `\|`. Copy follows sentence case, plain language, and zero em dashes (`node tools/copy-lint.mjs` scans these files).

## Which criteria a component must answer

Every component requires a row for every criterion in the **base** set, plus every criterion added by its **traits**. Unsupported criteria use `Not applicable` with an explanation; missing rows fail the check. Traits are declared in `KINDS` in `tools/conformance.core.js`; any unlisted component fails until its traits are assigned.

| Trait | Applies when the component | Adds criteria |
|---|---|---|
| (base, every component) | exists | 1.1.1, 1.3.1, 1.4.1, 1.4.3, 1.4.4, 1.4.10, 1.4.11, 1.4.12, 4.1.2 |
| `interactive` | accepts input (a control or composite widget) | 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11, 2.5.3, 2.5.8 |
| `field` | collects a submitted or readable value | 1.3.5, 3.2.2, 3.3.1, 3.3.2 |
| `overlay` | opens above the page (dialog, drawer, popover, tooltip, menu, toast) | 1.4.13, 2.1.2, 2.4.3, 2.4.11 |
| `live` | announces updates without moving focus | 4.1.3 |
| `motion` | animates autonomously beyond press feedback | 2.2.2, 2.3.1 |
| `drag` | supports drag interactions | 2.5.7 |
| `link` | contains navigation links | 2.4.4 |
| `media` | plays audio | 1.2.1 |

Examples: `tile-band` (no traits) answers 9 criteria; `toggle` (`interactive`, `field`, `motion`) answers 22; `tooltip` (`overlay`) answers 13; `file-drop` (`interactive`, `field`, `drag`, `live`) answers 22.

2.3.3 Animation from interactions is Level AAA; it is accepted as an informative row and never required.

Page-level criteria are excluded from component tables: 2.4.1 bypass blocks, 2.4.2 page titled, 2.4.5 multiple ways, 2.4.6 headings and labels, 3.1.1 language of page, 3.2.3 and 3.2.4 consistent navigation and identification, 3.2.6 consistent help, and 1.2.x time-based media. The summary page lists them under "Always the page author's". Components that directly affect one of these (e.g., site navigation or a media player) may add a corresponding row.

## The check

```
node tools/conformance.mjs                 validate every component; exempt entries may still be pending
node tools/conformance.mjs --strict        ignore the exempt list: every component must pass
node tools/conformance.mjs --report        list components lacking a valid table (always exits 0)
node tools/conformance.mjs --summary       regenerate docs/reference/accessibility.md from the tables
node tools/conformance.mjs --summary --check   fail if the summary page is out of date
node tools/conformance.mjs --file X.docs.md --traits interactive,field   validate one file
```

The validator fails if a table is missing, misplaced, or malformed; if a criterion ID or name is invalid or duplicated; if a status is outside the four allowed values; if "How it was checked" is empty, cites a missing file, or lacks a file path and `Manual test:`; if the author-owns list is missing or empty; if a `Manual test:` lacks a `YYYY-MM-DD` date or measured observation (`"looked fine"` fails); or if a required criterion is omitted. Two additional guards run in `npm test`: a component's `interactive` trait must match `tools/touch.check.mjs`, and `--file` rejects `--traits` that disagree with `KINDS` for an existing component.

Unit tests live in `tools/conformance.test.mjs`, backed by failure fixtures in `tools/fixtures/conformance/` (each fixture fails for its single named cause, while `good` and `known-gap` pass). They run under `npm test`.

### The exempt list

During initial table authoring, components without tables were listed in `tools/conformance.exempt.json` so checks could report `"ready to come off"` as tables landed. All tables are now complete and the list is empty (`[]` as of 7 October 2026); `npm test` fails on any component missing a valid table.

## GIGW 3.0

GIGW 3.0 (Guidelines for Indian Government Websites and Apps, third edition, NIC under MeitY) requires WCAG 2.1 Level AA. WCAG 2.2 Level AA is a superset for our scope: it adds six A/AA criteria (`2.4.11`, `2.5.7`, `2.5.8`, `3.2.6`, `3.3.7`, `3.3.8`) and removes `4.1.1` (made obsolete by modern HTML parsers). A WCAG 2.2 AA table therefore covers all active WCAG 2.1 AA criteria.

Verification scope and limits:

- The WCAG 2.1 AA requirement and IS 17802 reference come from secondary summaries (`skynettechnologies.com`, `accordcompliance.org`, and `digit.in` search summaries) rather than the primary GIGW Manual 3.0 (`guidelines.india.gov.in`), which was inaccessible at the time of writing. Confirm against the official manual before making formal claims.
- GIGW's 88 checkpoints across quality, accessibility, cybersecurity, and lifecycle (per the same secondary sources) have not been mapped one-to-one against WCAG. Mapping and non-accessibility requirements (content governance, security, lifecycle) stay with the compliance team and page author.
- GIGW certification (STQC's Certificate of Quality for Websites) applies to full websites rather than standalone components; these tables serve as audit inputs rather than certification claims.

If you hold the official manual and spot a discrepancy in these mappings, open an issue with the section reference.

## Adding a component

1. Assign traits and register the component in `KINDS` inside `tools/conformance.core.js`.
2. Author the table strictly from existing checks and tests. Use `Does not meet` or add the missing test rather than marking `Meets` without evidence.
3. Run `node tools/conformance.mjs --file packages/components/<name>/<name>.docs.md` until green, remove any exemption from `tools/conformance.exempt.json`, and run `node tools/conformance.mjs --summary`.
