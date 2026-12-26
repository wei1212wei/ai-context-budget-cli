// Core Zero-Dependency Repo Token Budget, Agent-Rule Bloat & Secret Leak Auditor (MIT)

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_IGNORE_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', '.next', '.nuxt', '.svelte-kit',
  'coverage', '__pycache__', '.venv', 'venv', 'target', 'vendor', '.idea',
]);

const DEFAULT_IGNORE_FILES = new Set([
  'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'Cargo.lock', 'poetry.lock',
]);

const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz', '.tar',
  '.woff', '.woff2', '.ttf', '.eot', '.mp3', '.mp4', '.mov', '.exe', '.dll', '.so', '.wasm', '.sqlite', '.db',
]);

const AGENT_RULE_RE = /(?:^|\/)(?:AGENTS\.md|CLAUDE\.md|\.cursorrules|SKILL\.md|[^/]+\.mdc)$/i;

const SECRET_PATTERNS = [
  { id: 'ANTHROPIC_KEY', rx: /\bsk-ant-[a-zA-Z0-9_-]{20,}\b/ },
  { id: 'OPENAI_KEY', rx: /\bsk-(?!ant-)(?:proj-|svcacct-)?[a-zA-Z0-9_-]{20,}\b/ },
  { id: 'GITHUB_TOKEN', rx: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/ },
  { id: 'AWS_ACCESS_KEY', rx: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: 'STRIPE_SECRET', rx: /\b(?:sk_live|rk_live|whsec)_[0-9a-zA-Z]{16,}\b/ },
  { id: 'DB_CREDENTIALS_URL', rx: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s"'`]+:[^@\s"'`]+@[^\s"'`]+/i },
];

// Public per-1M input token list rates (USD) for rough full-context cost orientation
export const INPUT_RATES_PER_1M = [
  { model: 'Claude Sonnet 4', usdPer1M: 3.00 },
  { model: 'GPT-4.1', usdPer1M: 2.00 },
  { model: 'Gemini 2.5 Pro', usdPer1M: 1.25 },
  { model: 'DeepSeek V3', usdPer1M: 0.27 },
];

export function estimateTokens(text) {
  const s = String(text || '');
  const cjk = (s.match(/[\u3000-\u9fff\uf900-\ufaff]/g) || []).length;
  const other = Math.max(0, s.length - cjk);
  return Math.ceil(cjk * 1.4 + other / 3.8);
}

function loadSimpleGitignoreNames(rootDir) {
  const extra = new Set();
  const giPath = path.join(rootDir, '.gitignore');
  if (!fs.existsSync(giPath)) return extra;
  const lines = fs.readFileSync(giPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('!')) continue;
    const clean = line.replace(/^\/+|\/+$/g, '');
    if (clean && !clean.includes('*') && !clean.includes('/')) {
      extra.add(clean);
    }
  }
  return extra;
}

export function auditDirectory(rootDir, options = {}) {
  const absRoot = path.resolve(rootDir);
  const maxFileBytes = Number(options.maxFileBytes) || 512 * 1024;
  const topN = Number(options.topN) || 10;
  const gitignoreNames = loadSimpleGitignoreNames(absRoot);

  const files = [];
  const agentRuleFiles = [];
  const secretFindings = [];
  let skippedLargeOrBinary = 0;

  function walk(currentDir, relPrefix) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const ent of entries) {
      const name = ent.name;
      if (ent.isDirectory()) {
        if (DEFAULT_IGNORE_DIRS.has(name) || gitignoreNames.has(name)) continue;
        walk(path.join(currentDir, name), relPrefix ? `${relPrefix}/${name}` : name);
        continue;
      }
      if (!ent.isFile()) continue;
      if (DEFAULT_IGNORE_FILES.has(name) || gitignoreNames.has(name)) continue;

      const ext = path.extname(name).toLowerCase();
      if (BINARY_EXTS.has(ext)) {
        skippedLargeOrBinary += 1;
        continue;
      }

      const fullPath = path.join(currentDir, name);
      const stat = fs.statSync(fullPath);
      if (stat.size > maxFileBytes) {
        skippedLargeOrBinary += 1;
        continue;
      }

      const relPath = relPrefix ? `${relPrefix}/${name}` : name;
      let text;
      try {
        const buf = fs.readFileSync(fullPath);
        // Quick NUL-byte binary heuristic
        if (buf.includes(0)) {
          skippedLargeOrBinary += 1;
          continue;
        }
        text = buf.toString('utf8');
      } catch {
        skippedLargeOrBinary += 1;
        continue;
      }

      const tokens = estimateTokens(text);
      const lines = text ? text.split(/\r?\n/).length : 0;
      const isAgentRule = AGENT_RULE_RE.test(relPath);
      const rec = { path: relPath, bytes: stat.size, lines, tokens, isAgentRule };
      files.push(rec);
      if (isAgentRule) agentRuleFiles.push(rec);

      for (const pat of SECRET_PATTERNS) {
        if (pat.rx.test(text)) {
          secretFindings.push({ path: relPath, type: pat.id });
        }
      }
    }
  }

  walk(absRoot, '');
  files.sort((a, b) => b.tokens - a.tokens);
  agentRuleFiles.sort((a, b) => b.tokens - a.tokens);

  const totalTokens = files.reduce((s, f) => s + f.tokens, 0);
  const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
  const agentRulesTokens = agentRuleFiles.reduce((s, f) => s + f.tokens, 0);
  const costEstimates = INPUT_RATES_PER_1M.map((m) => ({
    model: m.model,
    fullPassUsd: Number(((totalTokens / 1_000_000) * m.usdPer1M).toFixed(4)),
    per100TurnsRulesUsd: Number((((agentRulesTokens * 100) / 1_000_000) * m.usdPer1M).toFixed(4)),
  }));

  return {
    root: absRoot,
    fileCount: files.length,
    skippedLargeOrBinary,
    totalBytes,
    totalTokens,
    agentRuleFiles,
    agentRulesTokens,
    topFiles: files.slice(0, topN),
    secretFindings,
    costEstimates,
  };
}

export function formatReport(audit, { markdown = false } = {}) {
  const num = (n) => Math.round(n).toLocaleString('en-US');
  if (markdown) {
    const lines = [
      `# AI Context Budget Audit`,
      '',
      `- **Files scanned:** ${audit.fileCount} (skipped binary/large: ${audit.skippedLargeOrBinary})`,
      `- **Total est. tokens:** ~${num(audit.totalTokens)}`,
      `- **AI Agent Rule files (${audit.agentRuleFiles.length}):** ~${num(audit.agentRulesTokens)} tokens`,
      `- **Potential secret leaks:** ${audit.secretFindings.length}`,
      '',
      '## Top Files by Token Weight',
      '',
      '| File | Lines | Est. Tokens | Share |',
      '| :--- | :---: | :---: | :---: |',
    ];
    for (const f of audit.topFiles) {
      const pct = audit.totalTokens > 0 ? ((f.tokens / audit.totalTokens) * 100).toFixed(1) : '0.0';
      lines.push(`| \`${f.path}\` | ${f.lines} | ~${num(f.tokens)} | ${pct}% |`);
    }
    if (audit.secretFindings.length) {
      lines.push('', '## Secret Leak Findings', '');
      for (const s of audit.secretFindings) {
        lines.push(`- **${s.type}** in \`${s.path}\``);
      }
    }
    return lines.join('\n');
  }

  const lines = [
    `AI Context Budget Audit: ${audit.root}`,
    `Files: ${audit.fileCount} (skipped ${audit.skippedLargeOrBinary}) | Total: ~${num(audit.totalTokens)} tokens | Agent Rules (${audit.agentRuleFiles.length}): ~${num(audit.agentRulesTokens)} tokens | Secrets: ${audit.secretFindings.length}`,
    '',
    'Top Files by Token Weight:',
  ];
  const maxTok = audit.topFiles[0]?.tokens || 1;
  for (const f of audit.topFiles) {
    const barLen = Math.max(1, Math.round((f.tokens / maxTok) * 20));
    const bar = '#'.repeat(barLen).padEnd(20, '.');
    const pct = audit.totalTokens > 0 ? ((f.tokens / audit.totalTokens) * 100).toFixed(1).padStart(5) : '  0.0';
    lines.push(`  [${bar}] ${pct}%  ~${num(f.tokens).padStart(7)} tok  ${f.path}${f.isAgentRule ? '  [AGENT RULE]' : ''}`);
  }
  lines.push('', 'Est. Input Cost (Full Repo 1x / Agent Rules x100 turns):');
  for (const c of audit.costEstimates) {
    lines.push(`  - ${c.model.padEnd(16)} $${c.fullPassUsd.toFixed(4)} full  |  $${c.per100TurnsRulesUsd.toFixed(4)} / 100 rule turns`);
  }
  if (audit.secretFindings.length) {
    lines.push('', 'SECRET LEAK WARNINGS:');
    for (const s of audit.secretFindings) {
      lines.push(`  ! ${s.type} -> ${s.path}`);
    }
  }
  return lines.join('\n');
}
