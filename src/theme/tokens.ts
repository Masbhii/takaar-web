export const THEME_TOKENS = {
  colors: {
    canvas: '#F8F7F4',
    surface: '#FFFFFF',
    border: '#E7E5E0',
    textPrimary: '#1C1917',
    textSecondary: '#57534E',
    accent: '#0F766E',
    accentHover: '#115E59',
    accentText: '#FFFFFF',
    accentSoftBg: '#F0FDFA',
    accentSoftText: '#115E59',
    statusSafeBg: '#ECFDF5',
    statusSafeText: '#065F46',
    statusLowBg: '#FFFBEB',
    statusLowText: '#92400E',
    statusEmptyBg: '#FFF1F2',
    statusEmptyText: '#9F1239',
    statusInactiveBg: '#F1F5F9',
    statusInactiveText: '#475569',
  },
  typography: {
    sans: "'Inter', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
  radius: {
    sm: '0.375rem',
    md: '0.5rem',
    lg: '0.75rem',
  },
} as const;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function channelLuminance(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
