/**
 * Global Theme Tokens
 * Use these tokens throughout the app for consistency
 * Easy to export to WeWeb custom component properties
 */

export const theme = {
  // Color tokens - already defined in CSS but centralized here for JS use
  colors: {
    primary: 'hsl(var(--primary))',
    primaryForeground: 'hsl(var(--primary-foreground))',
    secondary: 'hsl(var(--secondary))',
    secondaryForeground: 'hsl(var(--secondary-foreground))',
    accent: 'hsl(var(--accent))',
    muted: 'hsl(var(--muted))',
    background: 'hsl(var(--background))',
    foreground: 'hsl(var(--foreground))',
    
    // Story-specific colors
    lilac: 'hsl(var(--lilac))',
    mint: 'hsl(var(--mint))',
    peach: 'hsl(var(--peach))',
    sky: 'hsl(var(--sky))',
  },

  // Spacing tokens (in pixels)
  spacing: {
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
    '2xl': 48,
    '3xl': 64,
  },

  // Border radius tokens
  radius: {
    sm: 12,
    md: 16,
    lg: 20,
    xl: 24,
    '2xl': 32,
    full: 9999,
  },

  // Typography scale
  fontSize: {
    xs: '0.75rem',    // 12px
    sm: '0.875rem',   // 14px
    base: '1rem',     // 16px
    lg: '1.125rem',   // 18px
    xl: '1.25rem',    // 20px
    '2xl': '1.5rem',  // 24px
    '3xl': '1.875rem', // 30px
    '4xl': '2.25rem', // 36px
    '5xl': '3rem',    // 48px
  },

  // Animation durations
  animation: {
    fast: '150ms',
    normal: '300ms',
    slow: '500ms',
  },

  // Z-index scale
  zIndex: {
    base: 0,
    dropdown: 10,
    sticky: 20,
    modal: 30,
    popover: 40,
    tooltip: 50,
  },
} as const;

export type Theme = typeof theme;
