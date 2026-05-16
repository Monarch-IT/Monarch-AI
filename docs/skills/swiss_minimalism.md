# Skill: Swiss Minimalism (Non-AI Interface)

This skill is designed to create interfaces that are "COMPLETELY UNLIKE" typical AI-generated aesthetics. It draws inspiration from 1950s Swiss Graphic Design (The International Typographic Style) and modern professional-grade engineering tools.

## Visual Identity

### 1. Typography (The Foundation)
- **Primary Typeface**: `Inter` or `Geist Mono`.
- **Contrast**: High contrast between heading weights and metadata.
- **Micro-labels**: 9px - 11px, `uppercase`, `tracking-[0.2em]`, `text-white/30`.
- **Numeric Data**: Always monospaced (`font-mono`) for alignment and precision.
- **No Text Shadows**: Typography must be sharp and legible without assistance.

### 2. The Grid System
- **Hard Grids**: Use visible or implied 8px grid lines.
- **Physical Dividers**: Use `1px` borders with `rgba(255,255,255,0.05)` instead of large gaps.
- **Alignment**: Every element must be "anchored". No floating centers or irregular offsets.
- **Modular Blocks**: Content is organized into distinct, rectangular modules with zero or minimal border radius (max 4px).

### 3. Color & Material
- **The "Void" Palette**: Background is absolute black `#000000` or a very deep `#020205`.
- **Surface**: Use `rgba(255,255,255,0.02)` for containers. Avoid "frosty" or "blurred" glass if it feels too soft.
- **Borders**: Dual-tone borders. Top/Left: `rgba(255,255,255,0.1)`, Bottom/Right: `rgba(255,255,255,0.02)`. This creates a subtle "inset" or "extruded" physical feel.
- **Accent**: Use a single, high-saturation accent (e.g., International Orange `#FF4F00` or Cobalt Blue `#0047AB`) for critical status only.

### 4. Animation & Interaction
- **Linear/Cubic Transitions**: No bounce, no elasticity. Use `cubic-bezier(0.2, 1, 0.2, 1)`.
- **Instant Response**: Hover states should be immediate color/border shifts.
- **Data Streams**: Content should "appear" or "slide" into place without fading if possible (Swiss style is about structure, not ether).

## Forbidden Tropes (The "AI Look")
- **NO** Glowing "Bloom" effects.
- **NO** Rounded corners > 8px.
- **NO** Vibrant gradients (Linear/Radial).
- **NO** Pulsing circles or rings.
- **NO** Soft shadows.
- **NO** Centered, large, friendly typography.
- **NO** Decorative particles or "stars".

## Execution Strategy
When this skill is invoked:
1.  Strip all `rounded-xl` and replace with `rounded-sm` or `rounded-none`.
2.  Convert all cards to "Cells" in a table-like grid.
3.  Replace all icons with minimal, geometric variants.
4.  Switch to a high-contrast, data-dense layout.
