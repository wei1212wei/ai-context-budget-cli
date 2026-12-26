#!/usr/bin/env node
// CLI entrypoint for ai-context-budget-cli (zero dependencies, Node 18+, MIT)

import { auditDirectory, formatReport } from '../src/audit.mjs';

function parseArgs(argv) {
  const opts = {
    dir: '.',
    markdown: false,
    json: false,
    failOnSecret: false,
    maxTokens: 0,
    maxRulesTokens: 0,
    topN: 10,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--markdown') opts.markdown = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--fail-on-secret') opts.failOnSecret = true;
    else if (a === '--max-tokens' && argv[i + 1]) opts.maxTokens = Number(argv[++i]) || 0;
    else if (a === '--max-rules-tokens' && argv[i + 1]) opts.maxRulesTokens = Number(argv[++i]) || 0;
    else if (a === '--top' && argv[i + 1]) opts.topN = Number(argv[++i]) || 10;
    else if (!a.startsWith('-')) opts.dir = a;
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const audit = auditDirectory(opts.dir, { topN: opts.topN });

if (opts.json) {
  console.log(JSON.stringify(audit, null, 2));
} else {
  console.log(formatReport(audit, { markdown: opts.markdown }));
}

let failed = false;
if (opts.maxTokens > 0 && audit.totalTokens > opts.maxTokens) {
  console.error(`\nFAIL: Total repo tokens (~${audit.totalTokens}) exceeded --max-tokens ${opts.maxTokens}.`);
  failed = true;
}
if (opts.maxRulesTokens > 0 && audit.agentRulesTokens > opts.maxRulesTokens) {
  console.error(`\nFAIL: AI agent rule tokens (~${audit.agentRulesTokens}) exceeded --max-rules-tokens ${opts.maxRulesTokens}.`);
  failed = true;
}
if (opts.failOnSecret && audit.secretFindings.length > 0) {
  console.error(`\nFAIL: Found ${audit.secretFindings.length} potential secret leak(s).`);
  failed = true;
}

process.exit(failed ? 1 : 0);
