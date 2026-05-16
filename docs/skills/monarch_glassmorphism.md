# Monarch Glassmorphism: The Non-AI Aesthetic

This skill defines the visual language for "Monarch Era" interfaces, specifically designed to look human-architected, technical, and premium, avoiding the common tropes of AI-generated UI (excessive rounding, neon bloom, and generic layouts).

## Core Principles

1. **Structural Depth (The Void)**
   - **Background**: Use a deep indigo-black (`#020205` or `#05050A`).
   - **Layers**: Instead of drop shadows, use `backdrop-filter: blur(20px)` combined with semi-transparent background colors (`rgba(10, 10, 20, 0.7)`).
   - **Dividers**: Never use solid 1px lines. Use tonal shifts or transparent borders (`border: 1px solid rgba(255, 255, 255, 0.05)`).

2. **Asymmetric Grid Logic**
   - Avoid perfectly centered hero sections.
   - Use a "Technical Sidebar" or "Data Column" approach.
   - Align elements to a strict 4px grid, but allow for unexpected negative space to create tension and visual interest.

3. **Sharp Geometry**
   - **Border Radius**: Maximum `4px`. Prefer `0px` for a crystalline, brutalist look.
   - **Buttons**: Rectangular, high-contrast. Use `0px` radius for primary actions.

4. **Typography as Structure**
   - **Primary (Headings)**: `Space Grotesk`. Bold, tight letter spacing.
   - **Secondary (Content)**: `Inter`. 
   - **Technical (Metadata)**: `JetBrains Mono` or similar monospace. Very small (10px - 11px) with high letter spacing (0.05em).
   - **Hierarchy**: Use size and weight to define blocks, not boxes where possible.

5. **Data-Dense Accents**
   - **Gold (`#E6B044`)**: Used for "Monarch" status, highlights, or premium features.
   - **Cyan (`#00F5FF`)**: Used for active data streams, code, or technical signals.
   - **Muted Gray (`#666677`)**: Use for secondary labels to keep the focus on the data.

6. **Micro-Animations (The "Clockwork" Feel)**
   - No bouncy transitions.
   - Use `cubic-bezier(0.19, 1, 0.22, 1)` for snappy, mechanical feeling movements.
   - Hover states should feel like a light being switched on or a mechanical part engaging.

## Implementation Guide (CSS)

```css
.monarch-glass {
  background: rgba(10, 10, 18, 0.75);
  backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 2px;
}

.text-technical {
  font-family: 'JetBrains Mono', monospace;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #666677;
}

.monarch-button {
  background: #E6B044;
  color: #020205;
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 700;
  padding: 12px 24px;
  border-radius: 0;
  transition: all 0.2s cubic-bezier(0.19, 1, 0.22, 1);
}

.monarch-button:hover {
  filter: brightness(1.2);
  transform: translateY(-1px);
}
```

## When to Use
Apply this skill whenever the user requests a "premium," "non-AI," or "architectural" look. It is the antithesis of the "soft and friendly" AI aesthetic.
