# Allika specs

Everything decided about Allika lives here. Read it before building anything.

| File | What it holds |
| --- | --- |
| [product.md](product.md) | What Allika is, who uses it, what is in and out of scope |
| [phases.md](phases.md) | The build plan, phase by phase, with what "done" means for each |
| [screens.md](screens.md) | Every screen, described, with its mockup image and source |
| [caption-engine.md](caption-engine.md) | How the AI writes, remembers and learns captions |
| [platforms.md](platforms.md) | The 10 channels, their limits, and the API access each needs |

Mockups:

- `screens/img/*.png`: one picture per screen. Open them; they are the target look.
- `screens/source/*.dc.html`: the mockup source. Inline styles hold the exact
  colours, sizes and copy. They are not runnable on their own (they need the
  design tool's runtime), so read them as markup.

The mockups were drawn on top of Postiz's look (dark theme, purple accent,
Plus Jakarta Sans). Use the app's existing Tailwind tokens and components to
get that look; don't copy the mockup's inline colours. Small "NEW" badges in
the mockups only marked what was new versus Postiz: don't build them.

If a spec and the code disagree, or a spec is unclear, stop and ask.
