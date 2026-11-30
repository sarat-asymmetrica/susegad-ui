# 0032: the engine may import the type tier's pure core

*Karigar for the Sutradhar, 19 October 2026, closing DEBT row 6. Follows decisions
0019 (the type tier is lazy) and 0029 (Pretext is a measurement oracle); the
oracle boundary itself is `packages/type/boundary.test.js`. Raised by Rasika's
review of `layout.around.js` (`docs/reviews/2026-10-19-graduation-layout.md`).*

## What was true, and what was written

Decision 0019 point 3 said the engine never imports the type tier, and the type
README said the same ("Core, the engine, tokens and components never import it").
That stopped being true when the engine's carrier text kit
(`packages/engine/src/carrier-text.js`) took `createLayout` and `rect` from
`type/layout.core.js` so that a carrier could lay words in its own flat
coordinates. The dependency is narrow and guarded, but it had no record.

## The decision

1. **The engine may import `packages/type/layout.core.js`, and only files of the
   type tier that import nothing.** Today that is exactly one file. The reason is
   the one decision 0029 gave: the core is pure geometry, it imports nothing, and
   it runs in Node without Pretext or a canvas.
2. **The oracle stays out.** The engine, components, tokens and every `*.core.js`
   never reach `measure.js`, `index.js`, the operators' live door or Pretext, by
   any chain of imports. `boundary.test.js` fails the build if one does. A caller
   passes an oracle in; in Node, `oracle.fake.js` is that oracle.
3. **What the test checks, and what it does not.** The test walks import chains
   to the oracle and to Pretext. It does not check that the type file is one that
   imports nothing: a type file that imports only other pure files (today,
   `layout.around.js` imports `layout.core.js`) would pass it. So the rule in
   point 1 is held by review of the diff and not by the test; tightening the test
   to an allow-list of `layout.core.js` is a small change left for when a second
   file is wanted.
4. **Everything else in 0019 stands.** A scene or a recipe that sets words in the
   world still loads the tier lazily, `index.js` still binds `createLayout` to the
   Pretext oracle, and nothing pays for Pretext until words are about to be seen.

## The cost, and the option left for later

`engine` declares `dependencies: ['type']` in its registry entry, and `type`
declares `pretext`. If the CLI copies a whole item, an engine-only install
carries the type tier's files, including Pretext's vendored build (about 112 KB
minified), which it never loads. The dependency is honest, because the engine does
import a type file, but it is wider than the import.

The option: a small `type-core` registry item holding `layout.core.js` (16 KB)
and nothing else, which `engine` depends on, and which `type` depends on in turn.
That removes the vendored bytes from an engine-only install and makes this
decision's rule a fact of the registry rather than of a test. It is not done
today: it moves a file between items, changes every `type` consumer's dependency
list and costs a registry entry, for a saving that no install has asked for yet.
Do it the first time an engine-only install is measured to matter, or when a
second pure file wants the same treatment.

## Consequences

- The type README (line 5) and decision 0019 point 3 are reworded to say this.
- Reversible: if the engine stops importing `layout.core.js`, point 1 lapses and
  0019 point 3 reads as it did.
