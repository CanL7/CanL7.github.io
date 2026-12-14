# CanL Blog — DESIGN.md (Apple × Liquid Glass)

## 1. Visual Theme & Atmosphere
- **Core Philosophy**: Product-gallery minimalism inspired by Apple's web presence paired with tactile Liquid Glass optical craft (`liquidglass.onemorethink.dev`). Interface chrome recedes; typography, whitespace, and light/obsidian surface alternation carry the hierarchy.
- **Content Separation (Plan B)**:
  - **Main site (`/`, `/posts`, `/moments`)**: Strictly hand-written thoughts, engineering reflections, and real moments.
  - **Knowledge base (`/notes`)**: Isolated study reference vault for Java / SSM / MySQL / Redis / Microservices / Agent notes—searchable, structured, never polluting the homepage timeline.

## 2. Color Palette & Roles
- **Light Surfaces**:
  - `#ffffff` (Pure White) — Dominant editorial canvas, hero background, reading surface.
  - `#f5f5f7` (Apple Parchment Gray) — Alternating gallery sections, bento grid canvas, notes index background, footer.
  - `#fafafc` (Pearl) — Subtle interactive pill / secondary card fill.
- **Dark Contrast Surfaces**:
  - `#000000` (Pure Obsidian) — Full-bleed featured showcase band for dramatic light/dark cadence.
  - `#161617` / `#1d1d1f` (Near-Black Tiles) — Sculptural dark bento tiles and code blocks.
- **Ink & Hierarchy**:
  - `#1d1d1f` (Near-Black Ink) — Primary headlines and body copy on light surfaces.
  - `#6e6e73` (Muted Copy) — Subtitles, metadata, captions.
  - `#86868b` (Subtle) — Timestamps, file sizes, quiet labels.
- **Deliberate Action Accent**:
  - `#0071e3` / `#0066cc` — Primary pill CTA and interactive links on light surfaces.
  - `#2997ff` — Links and optical highlights on dark surfaces.
  - **Rule**: Never introduce unrelated rainbow colors, neon gradients, or purple/violet accents.

## 3. Typography Rules
- **Display**: `"SF Pro Display", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif` with tight negative tracking (`-0.032em` to `-0.04em`), semibold (`600`).
- **Body**: `"SF Pro Text", -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`, `17px` body size in articles, `1.82` line height, `680px` max reading measure.
- **Code / Metadata**: `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`.

## 4. Liquid Glass & Tactile Craft
- **Where Liquid Glass belongs (restraint is key)**:
  1. **Floating Top Navigation Dock (`GlassTabs`)**: Optical glass capsule floating over light & dark sections with spring-physics traveling lens pill and automatic light/dark contrast adaptation.
  2. **Obsidian Feature Interaction (`GlassSlideToConfirm` / `GlassCard`)**: Draggable WebGL2/optical refracting liquid-glass slider & specular card to transition deliberately into `/notes` or key actions.
  3. **Action Controls (`GlassButton`)**: Subtle optical depth and spring press scale on primary interactive actions.
- **Where Liquid Glass does NOT belong**: Never put glass chrome behind long-form article paragraphs or busy notes tables. Reading surfaces stay pure, crisp, and flat.

## 5. Layout & Rhythm
- Full-bleed horizontal surface alternation: White Hero -> Obsidian Featured Band -> `#f5f5f7` Bento Overview -> `#f5f5f7` Footer.
- Large sculptural radii (`24px`–`28px`) for bento tiles, `9999px` pills for actions and floating dock.
- Zero cluttered sidebars, zero tag clouds, zero decorative carousels, zero fake template pages.
