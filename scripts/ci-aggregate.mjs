// Hosted aggregate steps. Run as `node scripts/ci-aggregate.mjs <plan|freshness|require>`.
// The classifier and success rule stay in ci-plan.mjs; this file only reads the
// GitHub event and environment and writes step outputs.
import { appendFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { aggregateSuccess, plan } from './ci-plan.mjs';

const env = process.env;
const readEvent = () => JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
const changedPaths = (range) => execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', range], { encoding: 'utf8' }).split('\0').filter(Boolean);

function selectChecks() {
  const event = readEvent();
  let paths = [];
  let head = env.EVENT_SHA;
  let base = '';
  if (env.EVENT_NAME === 'pull_request') {
    head = event.pull_request.head.sha;
    base = event.pull_request.base.sha;
    paths = changedPaths(`${base}...${head}`);
  } else if (env.EVENT_NAME === 'push') {
    base = env.EVENT_BEFORE || '';
    if (base && !/^0+$/.test(base)) paths = changedPaths(`${base}..${head}`);
  }
  const result = plan({ event: env.EVENT_NAME, draft: event.pull_request?.draft === true, paths });
  appendFileSync(env.GITHUB_OUTPUT, `tier=${result.tier}\nchecks=${JSON.stringify(result.checks)}\nrun_heavy=${result.run_heavy}\nhead=${head}\nbase=${base}\n`);
  console.log(`Selected ${result.tier}: ${result.checks.join(', ') || 'no application checks'}`);
}

function readCandidate() {
  const event = readEvent();
  let head = '';
  let base = env.EXPECTED_BASE || '';
  if (env.EVENT_NAME === 'pull_request') {
    const pull = JSON.parse(execFileSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}/pulls/${event.number}`], { encoding: 'utf8' }));
    if (pull.state !== 'open' || pull.draft) throw new Error('PR is not open and ready for verification.');
    head = pull.head.sha;
    base = execFileSync('gh', ['api', `repos/${pull.base.repo.full_name}/commits/${pull.base.ref}`, '--jq', '.sha'], { encoding: 'utf8' }).trim();
  } else {
    head = execFileSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}/commits/${event.ref.replace('refs/heads/', '')}`, '--jq', '.sha'], { encoding: 'utf8' }).trim();
  }
  appendFileSync(env.GITHUB_OUTPUT, ['head=' + head, 'base=' + base, ''].join(String.fromCharCode(10)));
}

function requireCandidate() {
  const selected = JSON.parse(env.CHECKS || '[]');
  const results = { docs: env.DOCS_RESULT, fast: env.FAST_RESULT, verify: env.VERIFY_RESULT };
  const expectedBase = env.EXPECTED_BASE || env.EXPECTED_HEAD;
  const actualBase = env.ACTUAL_BASE || expectedBase;
  if (!aggregateSuccess(selected, results, env.EXPECTED_HEAD, env.ACTUAL_HEAD, expectedBase, actualBase)) throw new Error('Required checks are not all successful for the current candidate and base.');
  console.log(`CI tier ${env.TIER} passed for current candidate.`);
}

const steps = { plan: selectChecks, freshness: readCandidate, require: requireCandidate };
const step = steps[process.argv[2]];
if (!step) {
  console.error(`usage: node scripts/ci-aggregate.mjs <${Object.keys(steps).join('|')}>`);
  process.exit(64);
}
step();
