import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export async function buildGames({ silent = false } = {}) {
  const gamesEntrySrc = path.join(ROOT_DIR, 'src/games/index.ts');
  const wdEntrySrc = path.join(ROOT_DIR, 'src/games/word-defense/index.ts');
  const outRoot = path.join(ROOT_DIR, 'frontend/games');
  const outDist = path.join(outRoot, 'dist');

  if (!fs.existsSync(gamesEntrySrc) || !fs.existsSync(wdEntrySrc)) {
    throw new Error('Missing src/games entrypoints for build_games.mjs');
  }

  fs.mkdirSync(outDist, { recursive: true });

  // Bundle Word Defense (PixiJS v8 + TS engine + UI + CSS + 36-locale i18n) as an isolated lazy chunk
  await esbuild.build({
    entryPoints: [wdEntrySrc],
    outfile: path.join(outDist, 'word-defense.bundle.js'),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['chrome100', 'es2022'],
    minify: true,
    treeShaking: true,
    legalComments: 'none',
    charset: 'utf8',
    loader: {
      '.css': 'text',
    },
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });

  // Bundle tiny Games shell entry (dynamically imports ./dist/word-defense.bundle.js on Play)
  await esbuild.build({
    entryPoints: [gamesEntrySrc],
    outfile: path.join(outRoot, 'index.js'),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['chrome100', 'es2022'],
    minify: true,
    treeShaking: true,
    legalComments: 'none',
    charset: 'utf8',
    external: ['./dist/word-defense.bundle.js'],
    loader: {
      '.css': 'text',
    },
  });

  const files = [
    path.join(outRoot, 'index.js'),
    path.join(outDist, 'word-defense.bundle.js'),
  ];

  const report = {};
  for (const filePath of files) {
    execSync(`node --check "${filePath}"`, { stdio: 'pipe' });
    const buf = fs.readFileSync(filePath);
    const gz = zlib.gzipSync(buf, { level: 9 });
    const rel = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
    report[rel] = { rawBytes: buf.length, gzipBytes: gz.length };
    if (!silent) {
      console.log(`🎮 Built ${rel}: raw ${formatKb(buf.length)} | gzip ${formatKb(gz.length)}`);
    }
  }

  return report;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  buildGames().catch((err) => {
    console.error('❌ Failed to build games:', err);
    process.exit(1);
  });
}
