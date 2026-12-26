import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditDirectory, formatReport } from '../src/audit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(root, 'bin', 'ctx-budget.mjs');

test('auditDirectory measures tokens, classifies AGENTS.md / SKILL.md rules, ignores node_modules, and detects synthetic secrets', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-budget-'));
  try {
    fs.mkdirSync(path.join(tmp, 'node_modules', 'pkg'), { recursive: true });
    fs.mkdirSync(path.join(tmp, '.claude', 'skills', 'demo'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'node_modules', 'pkg', 'huge.js'), 'x'.repeat(50000));
    fs.writeFileSync(path.join(tmp, 'AGENTS.md'), '# Rules\nKeep diffs small and run tests.\n');
    fs.writeFileSync(path.join(tmp, '.claude', 'skills', 'demo', 'SKILL.md'), '---\nname: demo\n---\n# Demo skill\n');
    fs.writeFileSync(path.join(tmp, 'app.js'), 'export const hello = "world 台灣";\n');

    // Assemble synthetic token at runtime so static secret scanners do not trigger false positives
    const fakeKey = ['sk', 'ant', 'api03', 'abcdefghijklmnopqrstuvwxyz123456'].join('-');
    fs.writeFileSync(path.join(tmp, 'leaked.txt'), `KEY=${fakeKey}\n`);

    const res = auditDirectory(tmp);
    assert.equal(res.fileCount, 4);
    assert.equal(res.agentRuleFiles.length, 2);
    assert.ok(res.agentRulesTokens > 0);
    assert.equal(res.secretFindings.length, 1);
    assert.equal(res.secretFindings[0].type, 'ANTHROPIC_KEY');

    const md = formatReport(res, { markdown: true });
    assert.ok(md.includes('AI Context Budget Audit'));
    assert.ok(md.includes('ANTHROPIC_KEY'));

    // CLI enforces --fail-on-secret and --max-rules-tokens
    const failSecret = spawnSync(process.execPath, [cliPath, tmp, '--fail-on-secret'], { encoding: 'utf8' });
    assert.equal(failSecret.status, 1);

    fs.unlinkSync(path.join(tmp, 'leaked.txt'));
    const passClean = spawnSync(process.execPath, [cliPath, tmp, '--fail-on-secret', '--max-rules-tokens', '500'], { encoding: 'utf8' });
    assert.equal(passClean.status, 0);

    const failRules = spawnSync(process.execPath, [cliPath, tmp, '--max-rules-tokens', '1'], { encoding: 'utf8' });
    assert.equal(failRules.status, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
