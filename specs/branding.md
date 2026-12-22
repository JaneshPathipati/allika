# Allika branding

## Logo (chosen 22 Dec 2026)

A rounded square (the content) overlapped by a play button (publishing it
everywhere). The overlap is deep violet. No letters in the mark.

Files in `apps/frontend/public/brand/`:

| File | Use |
|---|---|
| `allika-mark.svg` | The mark, transparent background. Source of every other size. |
| `favicon.ico` | Browser tab (16, 32, 48 px). |
| `icon-32.png` | Small PNG favicon. |
| `apple-touch-icon.png` | iPhone home screen, 180 px, white background. |
| `icon-192.png`, `icon-512.png` | App manifest icons and platform app icons (Meta, Google, X, LinkedIn). |

Colours used in the mark:

| Part | Colours |
|---|---|
| Square | gradient `#3B6CF6` → `#6D3BEA` (top-left to bottom-right) |
| Play button | gradient `#A855F7` → `#E0529C` → `#FF8A3D` |
| Overlap | `#4B24C4` |

## Rules

- Use the SVG wherever possible; never stretch it, recolour it or add effects.
- Minimum size 16 px. Keep clear space around it of at least a quarter of its width.
- Works on white and on the app's dark background as is.
- The wordmark is the word "Allika" set in the app's own font next to the mark;
  there's no separate wordmark file.
- Inline copies of the SVG must keep unique gradient and clip IDs
  (`allikaSq`, `allikaTri`, `allikaClip`) so they don't clash with other SVGs.

Design exploration (three directions and small-size checks):
https://claude.ai/artifact/21RfwMnckLzTATPHujYuHg
