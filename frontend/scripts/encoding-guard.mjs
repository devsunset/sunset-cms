#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const PROJECT_ROOT = resolve(process.cwd());

const TEXT_FILE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.md',
  '.css',
  '.scss',
  '.yml',
  '.yaml',
  '.xml',
  '.java',
  '.sql',
  '.properties',
  '.env',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
]);

const MOJIBAKE_PATTERNS = [
  /\uFFFD/,
  /\?쒕|\?묒|\?곹|\?뚰|諛쒗|議곌|誘몄|肄섑|遺덈윭/,
];

function getArg(flag) {
  return process.argv.includes(flag);
}

function getExt(filePath) {
  const normalized = filePath.toLowerCase();
  const idx = normalized.lastIndexOf('.');
  return idx >= 0 ? normalized.slice(idx) : '';
}

function isTextFile(filePath) {
  const ext = getExt(filePath);
  return TEXT_FILE_EXTENSIONS.has(ext);
}

function toPosix(pathText) {
  return pathText.split(sep).join('/');
}

function isGitTrackedTextPath(pathText) {
  const normalized = toPosix(pathText);
  // This script contains the mojibake patterns themselves; scanning it
  // would always self-match.
  if (normalized.endsWith('scripts/encoding-guard.mjs')) {
    return false;
  }
  if (
    normalized.includes('/node_modules/') ||
    normalized.includes('/.next/') ||
    normalized.includes('/dist/') ||
    normalized.includes('/build/') ||
    normalized.includes('/out/')
  ) {
    return false;
  }
  return isTextFile(normalized);
}

function getStagedFiles() {
  const output = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
  });
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter(isGitTrackedTextPath);
}

function getAllTrackedFiles() {
  const output = execFileSync('git', ['ls-files'], {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
  });
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter(isGitTrackedTextPath);
}

function hasInvalidUtf8(buffer) {
  const decoded = buffer.toString('utf8');
  const roundtrip = Buffer.from(decoded, 'utf8');
  return !buffer.equals(roundtrip);
}

function hasMojibakeText(text) {
  return MOJIBAKE_PATTERNS.some((pattern) => pattern.test(text));
}

function checkFile(pathText) {
  const absolute = resolve(PROJECT_ROOT, pathText);
  let stats;
  try {
    stats = statSync(absolute);
  } catch (error) {
    const code = error && typeof error === 'object' ? error.code : '';
    if (code === 'ENOENT') {
      // The path may be deleted in the working tree during refactors.
      return null;
    }
    throw error;
  }
  if (!stats.isFile()) {
    return null;
  }
  const buffer = readFileSync(absolute);
  if (hasInvalidUtf8(buffer)) {
    return {
      file: pathText,
      reason: 'not valid UTF-8',
    };
  }
  const text = buffer.toString('utf8');
  if (hasMojibakeText(text)) {
    return {
      file: pathText,
      reason: 'contains suspicious mojibake text',
    };
  }
  return null;
}

function main() {
  const stagedOnly = getArg('--staged');
  const allFiles = getArg('--all');
  if (!stagedOnly && !allFiles) {
    console.error('Usage: node scripts/encoding-guard.mjs --staged | --all');
    process.exit(2);
  }

  const targets = stagedOnly ? getStagedFiles() : getAllTrackedFiles();
  if (targets.length === 0) {
    console.log('[encoding-guard] no target files');
    return;
  }

  const failures = [];
  for (const file of targets) {
    const result = checkFile(file);
    if (result != null) {
      failures.push(result);
    }
  }

  if (failures.length > 0) {
    console.error('[encoding-guard] failed:');
    for (const failure of failures) {
      console.error(` - ${failure.file}: ${failure.reason}`);
    }
    process.exit(1);
  }

  console.log(`[encoding-guard] passed (${targets.length} files)`);
}

main();
