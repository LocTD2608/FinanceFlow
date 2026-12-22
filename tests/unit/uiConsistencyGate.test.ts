import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { transformSync } from '@babel/core';
import {
  COLORS,
  RADIUS,
  SPACING,
  TYPOGRAPHY,
  MOTION,
  AURORA_PALETTE,
  SYSTEM_CATEGORY_PALETTE,
  HAIRLINE_WIDTH,
  SHADOWS,
  ICON_MAP,
  resolveIcon,
  BUDGET_ICON_POOL,
  BUDGET_COLOR_POOL,
  fmtVND,
  fmtUSDT,
  getInitials,
  THEME,
} from '../../src/constants/theme';

type AuditResult = {
  filesScanned: number;
  hexViolations: Array<{ file: string; line: number; value: string }>;
  radiusViolations: Array<{ file: string; line: number; value: number }>;
  missingThemeImports: string[];
  hasReducedMotionCore: boolean;
  perFile: Record<string, unknown>;
};

function loadGateModule() {
  const gatePath = path.resolve(__dirname, '../../scripts/ui-consistency-gate.mjs');
  const rawSource = fs
    .readFileSync(gatePath, 'utf8')
    .replace(/\bimport\.meta\.url\b/g, JSON.stringify(pathToFileURL(gatePath).href));
  const transformed = transformSync(rawSource, {
    filename: gatePath,
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const mod = { exports: {} as Record<string, unknown> };
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', transformed?.code ?? '');
  fn(require, mod, mod.exports, gatePath, path.dirname(gatePath));
  return mod.exports as {
    auditProject: (root: string) => AuditResult;
  };
}

describe('Design System Tokens (src/constants/theme.ts)', () => {
  it('preserves all existing backward-compatible exports', () => {
    expect(COLORS.bgApp).toBe('#FAF8FC');
    expect(COLORS.plumDark).toBe('#2D2235');
    expect(COLORS.plumAccent).toBe('#5E3D7A');
    expect(COLORS.plumSoft).toBe('#6E4B8E');
    expect(COLORS.white).toBe('#FFFFFF');
    expect(HAIRLINE_WIDTH).toBe(0.75);
    expect(SHADOWS.glassCard).toBeDefined();
    expect(ICON_MAP.coffee).toBeDefined();
    expect(typeof resolveIcon).toBe('function');
    expect(BUDGET_ICON_POOL.length).toBeGreaterThan(0);
    expect(BUDGET_COLOR_POOL.length).toBeGreaterThan(0);
    expect(fmtVND(1000)).toBe('1.000');
    expect(fmtUSDT(12.5)).toBe('12.50');
    expect(getInitials('Finance Flow')).toBe('FF');
    expect(THEME.colors.primary).toBe('#2D2235');
  });

  it('exposes extended semantic surface, glass, dark plum, status, and brand tokens in COLORS', () => {
    expect(COLORS).toMatchObject({
      surface: '#FFFFFF',
      surfaceMuted: '#F7F5FA',
      surfaceSubtle: '#F3EFF8',
      surfaceGlass: 'rgba(255, 255, 255, 0.88)',
      surfaceGlassStrong: 'rgba(255, 255, 255, 0.96)',
      surfaceGlassBorder: 'rgba(255, 255, 255, 0.85)',
      plumTint: 'rgba(45, 34, 53, 0.06)',
      plumTintStrong: 'rgba(94, 61, 122, 0.12)',
      surfaceDark: '#16111D',
      surfaceDarkElevated: '#221A2D',
      surfaceDarkCard: '#2A2038',
      surfaceDarkBorder: 'rgba(255, 255, 255, 0.12)',
      textOnDark: '#FAF8FC',
      textOnDarkMuted: '#B7ACC8',
      overlay: 'rgba(24, 20, 30, 0.52)',
      overlayStrong: 'rgba(24, 20, 30, 0.72)',
      info: '#4F5D95',
      infoSoft: '#EEF1FA',
      greenBorder: '#BBF7D0',
      redBorder: '#FECACA',
      amberBorder: '#FDE68A',
      infoBorder: '#C7D2FE',
      walletCash: '#15803D',
      walletBank: '#5E3D7A',
      walletSavings: '#B45309',
      brandGoogle: '#4285F4',
      brandFacebook: '#1877F2',
      brandApple: '#18141E',
    });
  });

  it('exposes exact RADIUS and SPACING scales', () => {
    expect(RADIUS).toEqual({
      xs: 6,
      sm: 10,
      md: 14,
      lg: 18,
      xl: 24,
      pill: 999,
    });
    expect(SPACING).toEqual({
      xs: 4,
      sm: 8,
      md: 12,
      lg: 16,
      xl: 20,
      xxl: 24,
    });
  });

  it('exposes TYPOGRAPHY scale including tabularNum', () => {
    expect(TYPOGRAPHY.display).toBeDefined();
    expect(TYPOGRAPHY.h1).toBeDefined();
    expect(TYPOGRAPHY.h2).toBeDefined();
    expect(TYPOGRAPHY.h3).toBeDefined();
    expect(TYPOGRAPHY.body).toBeDefined();
    expect(TYPOGRAPHY.bodyMuted).toBeDefined();
    expect(TYPOGRAPHY.caption).toBeDefined();
    expect(TYPOGRAPHY.label).toBeDefined();
    expect(TYPOGRAPHY.tabularNum).toEqual({ fontVariant: ['tabular-nums'] });
  });

  it('exposes exact MOTION presets', () => {
    expect(MOTION).toEqual({
      springSnappy: { tension: 260, friction: 22 },
      springGentle: { tension: 170, friction: 20 },
      springTab: { tension: 240, friction: 24 },
      pressScale: 0.965,
      durationFast: 150,
      durationNormal: 230,
      durationSheet: 270,
    });
  });

  it('exposes AURORA_PALETTE and 10-color SYSTEM_CATEGORY_PALETTE', () => {
    expect(AURORA_PALETTE.backdropGradient).toEqual([
      '#D5CAE8',
      '#E5DDF1',
      '#F5ECF0',
      '#FAF8FC',
    ]);
    expect(AURORA_PALETTE.blobs).toMatchObject({
      lavenderMist: '#AFA0D6',
      lilacPearl: '#CBB5DF',
      blushIvory: '#F5DAE4',
      periwinkleMist: '#B9B5E6',
    });
    expect(AURORA_PALETTE.authWaves.welcome).toEqual(['#B9A4E6', '#D4C5EE', '#EEDCE5']);
    expect(AURORA_PALETTE.authWaves.signup).toEqual(['#6E4B8E', '#9E7EC8', '#DFBFD3']);
    expect(AURORA_PALETTE.authWaves.setup).toEqual(['#4A3659', '#7B589E', '#C7B8EA']);
    expect(AURORA_PALETTE.authWaves.login).toEqual(['#5E3D7A', '#8F6AB2', '#D7BFE5']);

    expect(Array.isArray(SYSTEM_CATEGORY_PALETTE)).toBe(true);
    expect(SYSTEM_CATEGORY_PALETTE).toHaveLength(10);
    for (const hex of SYSTEM_CATEGORY_PALETTE) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});

describe('UI Consistency Gate (scripts/ui-consistency-gate.mjs)', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-ui-gate-'));
    fs.mkdirSync(path.join(tmpDir, 'src', 'screens'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'src', 'components'), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('flags BadScreen.tsx and ignores GoodScreen.tsx + allowlisted Mascots.tsx while detecting Motion.tsx reduced-motion support', () => {
    const { auditProject } = loadGateModule();

    fs.writeFileSync(
      path.join(tmpDir, 'src', 'screens', 'BadScreen.tsx'),
      [
        "import React from 'react';",
        "import { View, StyleSheet } from 'react-native';",
        'export const BadScreen = () => <View style={styles.card} />;',
        'const styles = StyleSheet.create({',
        "  card: { backgroundColor: '#123456', borderRadius: 13 },",
        '});',
      ].join('\n'),
      'utf8'
    );

    fs.writeFileSync(
      path.join(tmpDir, 'src', 'screens', 'GoodScreen.tsx'),
      [
        "import React from 'react';",
        "import { View, StyleSheet } from 'react-native';",
        "import { COLORS, RADIUS } from '../constants/theme';",
        'export const GoodScreen = () => <View style={[styles.card, styles.avatar]} />;',
        'const styles = StyleSheet.create({',
        '  card: { backgroundColor: COLORS.surface, borderRadius: 14 },',
        '  avatar: { width: 40, height: 40, borderRadius: 20 /* circle */ },',
        '});',
      ].join('\n'),
      'utf8'
    );

    fs.writeFileSync(
      path.join(tmpDir, 'src', 'components', 'Mascots.tsx'),
      [
        "import React from 'react';",
        "import { View } from 'react-native';",
        "export const Mascots = () => <View style={{ backgroundColor: '#FFE4E6' }} />;",
      ].join('\n'),
      'utf8'
    );

    fs.writeFileSync(
      path.join(tmpDir, 'src', 'components', 'Motion.tsx'),
      [
        "import { useEffect, useState } from 'react';",
        "import { AccessibilityInfo } from 'react-native';",
        "import { MOTION } from '../constants/theme';",
        'export function useReducedMotion(): boolean {',
        '  const [reduced, setReduced] = useState(false);',
        '  useEffect(() => {',
        '    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);',
        '  }, []);',
        '  return reduced;',
        '}',
      ].join('\n'),
      'utf8'
    );

    const report = auditProject(tmpDir);

    expect(report.filesScanned).toBe(4);
    expect(report.hasReducedMotionCore).toBe(true);

    expect(report.hexViolations).toEqual([
      {
        file: 'src/screens/BadScreen.tsx',
        line: 5,
        value: '#123456',
      },
    ]);

    expect(report.radiusViolations).toEqual([
      {
        file: 'src/screens/BadScreen.tsx',
        line: 5,
        value: 13,
      },
    ]);

    expect(report.missingThemeImports).toEqual(['src/screens/BadScreen.tsx']);
    expect(report.perFile).toBeDefined();
    expect(report.perFile['src/screens/BadScreen.tsx']).toBeDefined();
    expect(report.perFile['src/screens/GoodScreen.tsx']).toBeDefined();
  });

  it('reports hasReducedMotionCore = false when Motion.tsx lacks useReducedMotion or isReduceMotionEnabled', () => {
    const { auditProject } = loadGateModule();

    fs.writeFileSync(
      path.join(tmpDir, 'src', 'components', 'Motion.tsx'),
      [
        "import { View } from 'react-native';",
        "import { MOTION } from '../constants/theme';",
        'export const Motion = () => <View />;',
      ].join('\n'),
      'utf8'
    );

    const report = auditProject(tmpDir);
    expect(report.hasReducedMotionCore).toBe(false);
  });
});
