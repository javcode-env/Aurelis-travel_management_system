# Aurelis design system

The global stylesheet imports `_tokens.scss`, `_themes.scss`, `_glass.scss`, and `_forms.scss` from `src/app/shared/theme`. Tokens centralize font stacks, text scale, spacing, radii, motion timing, layout widths, palette, surface colors, border colors, focus rings and shadows.

`data-theme="dark"` and `data-theme="light"` override the CSS custom properties. `ThemeService` persists the user selection and applies it to the document root; `ThemeToggleComponent` is shared by authentication and workspace layouts.

Reusable classes include `.aurelis-glass`, `.aurelis-glass-subtle`, `.aurelis-card`, `.aurelis-btn`, `.aurelis-alert`, `.aurelis-spinner`, and the `.aurelis-field`/`.aurelis-input-wrap`/`.aurelis-input` form primitives. Global table styles, focus states, reduced-motion support and responsive layout rules are in `src/styles.scss`. Feature-local styling is reserved for layout unique to each screen.

The visual direction is restrained navy and indigo glass surfaces with a complementary light theme. Focus visibility, semantic colors, reduced motion, flexible cards, responsive forms, mobile navigation drawer behavior and narrow-screen list layouts are included in the foundation.
