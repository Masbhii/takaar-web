import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio, THEME_TOKENS } from './tokens';

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if ((full.endsWith('.ts') || full.endsWith('.tsx') || full.endsWith('.css')) && !full.endsWith('.test.ts') && !full.endsWith('.test.tsx')) {
      results.push(full);
    }
  }
  return results;
}

describe('D29 Design Tokens and Visual Hygiene', () => {
  it('meets WCAG AA contrast ratio (>= 4.5:1) for primary text, accent, and all stock status colors', () => {
    const { colors } = THEME_TOKENS;
    expect(contrastRatio(colors.textPrimary, colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.textPrimary, colors.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.textSecondary, colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.accentText, colors.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.accentSoftText, colors.accentSoftBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.statusSafeText, colors.statusSafeBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.statusLowText, colors.statusLowBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.statusEmptyText, colors.statusEmptyBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.statusInactiveText, colors.statusInactiveBg)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it('contains zero legacy indigo, purple, or violet utility classes in src/', () => {
    const srcDir = join(process.cwd(), 'src');
    const files = collectSourceFiles(srcDir);
    const forbiddenPalette = /\b(?:indigo|purple|violet)-\d{2,3}\b/;

    for (const file of files) {
      const content = readFileSync(file, 'utf-8');
      expect(content, `Unexpected purple/indigo class in ${file}`).not.toMatch(forbiddenPalette);
    }
  });
});
