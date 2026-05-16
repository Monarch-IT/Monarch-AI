# Non-AI Design Philosophy (Premium Minimalist Style)

This skill defines the "Non-AI" design aesthetic for Monarch AI. It prioritizes clarity, precision, and a "physical" feel over traditional AI-generated tropes.

## Core Principles

### 1. Typography First
- **Zero Default Fonts**: Use "Inter", "Geist", or "Outfit" with tight tracking (-0.02em).
- **Hierarchy through Weight**: Use `font-medium` (500) or `font-semibold` (600) for headers, avoid `font-bold` unless necessary.
- **Micro-type**: Labels should be small (10-11px), uppercase, and tracked out (+0.1em) for a technical, Swiss-style look.

### 2. "Organic" Glassmorphism
- **Low Opacity, High Blur**: Use `backdrop-blur-2xl` but keep the background opacity very low (e.g., `rgba(0,0,0,0.1)`).
- **Physical Borders**: Use a 1px border that is NOT a solid color. Use a linear gradient for the border: `linear-gradient(to bottom right, rgba(255,255,255,0.1), rgba(255,255,255,0.02))`.
- **Inner Glow**: A subtle `box-shadow: inset 0 1px 1px rgba(255,255,255,0.05)`.

### 3. Precision Grid
- **8px Rule**: Every margin, padding, and gap must be a multiple of 8 (or 4 for micro-spacing).
- **Alignment**: Hard-edge alignment. No "floating" elements that aren't anchored to a grid line.
- **Structured Sections**: Use thin dividers (`border-white/5`) instead of spacing to define regions.

### 4. Intentional Color
- **Muted Base**: The primary background should be deep black `#020205` or charcoal `#0A0A0C`.
- **Single Accent**: Pick ONE accent color (e.g., a specific shade of Purple `#8B5CF6`) and use it only for status indicators or active states. No rainbow gradients.
- **Text Contrast**: Use `text-white/90` for primary, `text-white/40` for secondary, and `text-white/20` for disabled/metadata.

### 5. Interaction Mechanics
- **Weighty Transitions**: Use `cubic-bezier(0.4, 0, 0.2, 1)` for transitions. Avoid "bouncy" animations.
- **Hover States**: Hover should feel like a light turning on. Subtle background shift (e.g., `bg-white/[0.03]`).
- **Active States**: Clicking should feel like "pressing down" (scale 0.98).

## What to Avoid (AI Tropes)
- Excessive glows/blooms.
- Pulsing concentric circles.
- Neon pink/blue gradients (Cyberpunk style).
- Rounded corners larger than 12px for small elements.
- Meaningless decorative particles.
