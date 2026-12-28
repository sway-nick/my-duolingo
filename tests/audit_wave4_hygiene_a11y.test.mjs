import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();

test('Wave 4 Hygiene & A11y: mapping.txt untracked, dead legacy files removed, site.webmanifest internationalized, CSS focus-visible', () => {
  const trackedMapping = execSync('git ls-files "*mapping.txt"', { encoding: 'utf8', cwd: ROOT }).trim();
  assert.equal(trackedMapping, '', 'mapping.txt must not be tracked in git');

  for (const dead of [
    'frontend/app.js',
    'frontend/main.js',
    'frontend/components/Header.js',
    'frontend/components/LessonSummary.js',
    'frontend/components/SettingsModal.js',
    'frontend/components/SkillPath.js',
    'frontend/components/VocabularyView.js',
    'frontend/components/wordList.js',
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT, dead)), false, `Dead legacy file must be removed: ${dead}`);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'frontend/site.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'English Breakfast', 'site.webmanifest name must be universal');
  assert.equal(manifest.lang, 'en', 'site.webmanifest lang must be en');

  const css = fs.readFileSync(path.join(ROOT, 'frontend/assets/css/main.css'), 'utf8');
  assert.ok(css.includes(':focus-visible'), 'main.css must define keyboard :focus-visible styles');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'main.css must respect prefers-reduced-motion');
});
