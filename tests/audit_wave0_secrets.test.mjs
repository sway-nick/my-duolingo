import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();

test('Wave 0 Secrets Guard: no keystores, keystore info, or hardcoded admin passwords tracked in git', () => {
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  for (const pat of ['*.jks', '*.keystore', 'keystore.properties', '*KEYSTORE_INFO*']) {
    assert.ok(gitignore.includes(pat), `.gitignore must include ${pat}`);
  }

  const trackedKeystores = execSync('git ls-files "*.jks" "*.keystore" "*KEYSTORE*" "*keystore.properties*"', {
    encoding: 'utf8',
    cwd: ROOT,
    maxBuffer: 16 * 1024 * 1024,
  })
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);

  assert.deepEqual(trackedKeystores, [], `Keystore or keystore info files must never be tracked in git: ${trackedKeystores.join(', ')}`);

  const scriptFiles = execSync('git ls-files "scripts/"', {
    encoding: 'utf8',
    cwd: ROOT,
    maxBuffer: 16 * 1024 * 1024,
  })
    .trim()
    .split(/\r?\n/)
    .filter((f) => /\.(m?js|cjs|ts)$/i.test(f));
  const hardcodedPassRe = /\b(?:FS_)?ADMIN_PASS\s*[:=]\s*['"][^'"]{4,}['"]/;
  for (const f of scriptFiles) {
    const content = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(
      !hardcodedPassRe.test(content),
      `Hardcoded admin password detected in tracked script: ${f}`
    );
  }
});
