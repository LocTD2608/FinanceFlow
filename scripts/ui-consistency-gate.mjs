import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STANDARD_RADII = new Set([6, 10, 14, 18, 24, 999]);

export const HEX_ALLOWLIST = new Set([
  'src/constants/theme.ts',
  'src/components/Mascots.tsx',
  'src/components/auth/SocialIcons.tsx',
]);

const HEX_LITERAL_REGEX = /(['"`])(#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8}))\1/g;
const BORDER_RADIUS_REGEX = /\bborderRadius\s*:\s*(\d+(?:\.\d+)?)\b/g;
const CIRCLE_COMMENT_REGEX = /\/\*\s*circle\s*\*\//;
const THEME_IMPORT_REGEX =
  /(?:from\s+['"][^'"]*constants\/theme['"]|require\(\s*['"][^'"]*constants\/theme['"]\s*\))/;

function collectTsxFiles(dirPath, rootPath, acc = []) {
  if (!fs.existsSync(dirPath)) {
    return acc;
  }
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectTsxFiles(fullPath, rootPath, acc);
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      acc.push(fullPath);
    }
  }
  return acc;
}

function stripLineComment(line) {
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  for (let i = 0; i < line.length - 1; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (prev === '\\') continue;
    if (ch === "'" && !inDouble && !inTemplate) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && !inTemplate) inDouble = !inDouble;
    else if (ch === '`' && !inSingle && !inDouble) inTemplate = !inTemplate;
    else if (ch === '/' && line[i + 1] === '/' && !inSingle && !inDouble && !inTemplate) {
      return line.slice(0, i);
    }
  }
  return line;
}

/**
 * Audits `src/screens/**\/*.tsx` and `src/components/**\/*.tsx` under `projectRoot`
 * for hardcoded hex colors, non-standard borderRadius literals, missing theme imports,
 * and reduced-motion support in `src/components/Motion.tsx`.
 */
export function auditProject(projectRoot) {
  const resolvedRoot = path.resolve(projectRoot);
  const scanRoots = [
    path.join(resolvedRoot, 'src', 'screens'),
    path.join(resolvedRoot, 'src', 'components'),
  ];

  const files = [];
  for (const dir of scanRoots) {
    collectTsxFiles(dir, resolvedRoot, files);
  }

  const hexViolations = [];
  const radiusViolations = [];
  const missingThemeImports = [];
  const perFile = {};

  for (const absFile of files) {
    const relFile = path.relative(resolvedRoot, absFile).replace(/\\/g, '/');
    const content = fs.readFileSync(absFile, 'utf8');
    const lines = content.split(/\r?\n/);
    const isAllowlisted = HEX_ALLOWLIST.has(relFile);
    const hasThemeImport = THEME_IMPORT_REGEX.test(content);

    const fileHex = [];
    const fileRadius = [];

    for (let idx = 0; idx < lines.length; idx++) {
      const lineNum = idx + 1;
      const rawLine = lines[idx];
      const codeLine = stripLineComment(rawLine);

      if (!isAllowlisted) {
        HEX_LITERAL_REGEX.lastIndex = 0;
        let hexMatch;
        while ((hexMatch = HEX_LITERAL_REGEX.exec(codeLine)) !== null) {
          const item = { file: relFile, line: lineNum, value: hexMatch[2] };
          fileHex.push(item);
          hexViolations.push(item);
        }
      }

      if (!CIRCLE_COMMENT_REGEX.test(rawLine)) {
        BORDER_RADIUS_REGEX.lastIndex = 0;
        let radMatch;
        while ((radMatch = BORDER_RADIUS_REGEX.exec(codeLine)) !== null) {
          const num = Number(radMatch[1]);
          if (!STANDARD_RADII.has(num)) {
            const item = { file: relFile, line: lineNum, value: num };
            fileRadius.push(item);
            radiusViolations.push(item);
          }
        }
      }
    }

    if (!isAllowlisted && !hasThemeImport) {
      missingThemeImports.push(relFile);
    }

    perFile[relFile] = {
      allowlisted: isAllowlisted,
      hasThemeImport,
      hexViolations: fileHex,
      radiusViolations: fileRadius,
    };
  }

  const motionPath = path.join(resolvedRoot, 'src', 'components', 'Motion.tsx');
  let hasReducedMotionCore = false;
  if (fs.existsSync(motionPath)) {
    const motionSrc = fs.readFileSync(motionPath, 'utf8');
    hasReducedMotionCore =
      /\buseReducedMotion\b/.test(motionSrc) &&
      /\bisReduceMotionEnabled\b/.test(motionSrc);
  }

  return {
    filesScanned: files.length,
    hexViolations,
    radiusViolations,
    missingThemeImports,
    hasReducedMotionCore,
    perFile,
  };
}

function formatSummary(result) {
  const lines = [
    '=== FinanceFlow UI Consistency Gate ===',
    `Files scanned        : ${result.filesScanned}`,
    `Hex violations       : ${result.hexViolations.length}`,
    `Radius violations    : ${result.radiusViolations.length}`,
    `Missing theme import : ${result.missingThemeImports.length}`,
    `Reduced-motion core  : ${result.hasReducedMotionCore ? 'OK' : 'MISSING'}`,
  ];

  const offenders = Object.entries(result.perFile)
    .filter(
      ([file, info]) =>
        info.hexViolations.length > 0 ||
        info.radiusViolations.length > 0 ||
        (!info.allowlisted && !info.hasThemeImport) ||
        false
    )
    .map(([file, info]) => ({
      file,
      hex: info.hexViolations.length,
      radius: info.radiusViolations.length,
      themeImport: info.allowlisted ? 'allowlisted' : info.hasThemeImport ? 'yes' : 'NO',
    }));

  if (offenders.length > 0) {
    lines.push('');
    lines.push('File                                              | Hex | Rad | Theme');
    lines.push('--------------------------------------------------+-----+-----+------');
    for (const row of offenders) {
      const name = row.file.padEnd(49).slice(0, 49);
      const hex = String(row.hex).padStart(3);
      const rad = String(row.radius).padStart(3);
      lines.push(`${name} | ${hex} | ${rad} | ${row.themeImport}`);
    }
  }

  return lines.join('\n');
}

function runCli() {
  const args = process.argv.slice(2);
  const isStrict = args.includes('--strict');
  const projectRoot = process.cwd();
  const result = auditProject(projectRoot);

  console.log(formatSummary(result));

  if (isStrict) {
    const failed =
      result.hexViolations.length > 0 ||
      result.radiusViolations.length > 0 ||
      result.missingThemeImports.length > 0 ||
      !result.hasReducedMotionCore;
    process.exitCode = failed ? 1 : 0;
  } else {
    process.exitCode = 0;
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runCli();
}
