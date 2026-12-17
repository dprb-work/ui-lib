// Scheduled commands read the newest main CI schedules first, not PR or dispatch runs.
import { appendFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { aggregateSuccess, plan } from './ci-plan.mjs';

const env = process.env;
const maxNightlyAgeMs = 40 * 60 * 60 * 1000;
const scheduledRuns = () => JSON.parse(readFileSync(0, 'utf8')).workflow_runs;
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
  }
  let previous;
  if (env.EVENT_NAME === 'schedule') {
    previous = scheduledRuns().find(run => String(run.id) !== env.GITHUB_RUN_ID);
  }
  const result = plan({ event: env.EVENT_NAME, draft: event.pull_request?.draft === true, paths, head, previous });
  appendFileSync(env.GITHUB_OUTPUT, `tier=${result.tier}\nchecks=${JSON.stringify(result.checks)}\nrun_heavy=${result.run_heavy}\nhead=${head}\nbase=${base}\n`);
  console.log(`Selected ${result.tier}: ${result.checks.join(', ') || 'no application checks'}`);
}

function readCandidate() {
  const event = readEvent();
  let head;
  let base = env.EXPECTED_BASE || '';
  if (env.EVENT_NAME === 'pull_request') {
    const pull = JSON.parse(execFileSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}/pulls/${event.number}`], { encoding: 'utf8' }));
    if (pull.state !== 'open' || pull.draft) throw new Error('PR is not open and ready for verification.');
    head = pull.head.sha;
    base = execFileSync('gh', ['api', `repos/${pull.base.repo.full_name}/commits/${pull.base.ref}`, '--jq', '.sha'], { encoding: 'utf8' }).trim();
  } else {
    const ref = env.EVENT_NAME === 'schedule' ? 'main' : event.ref.replace('refs/heads/', '');
    head = execFileSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}/commits/${ref}`, '--jq', '.sha'], { encoding: 'utf8' }).trim();
  }
  appendFileSync(env.GITHUB_OUTPUT, ['head=' + head, 'base=' + base, ''].join(String.fromCharCode(10)));
}

function requireCandidate() {
  const selected = JSON.parse(env.CHECKS);
  const results = { docs: env.DOCS_RESULT, fast: env.FAST_RESULT, verify: env.VERIFY_RESULT };
  const expectedBase = env.EXPECTED_BASE || env.EXPECTED_HEAD;
  const actualBase = env.ACTUAL_BASE || expectedBase;
  if (!aggregateSuccess(selected, results, env.EXPECTED_HEAD, env.ACTUAL_HEAD, expectedBase, actualBase, env.TIER)) {
    throw new Error('Required checks are not all successful for the current candidate and base.');
  }
  console.log(`CI tier ${env.TIER} passed for current candidate.`);
}

function watch() {
  const [latest] = scheduledRuns();
  const recent = latest && Date.parse(latest.created_at) >= Date.now() - maxNightlyAgeMs;
  if (!recent) {
    console.error('::error::No scheduled CI run on main in the last 40 hours.');
  } else if (latest.conclusion !== 'success') {
    console.error(`::error::Nightly CI run ${latest.id} has not passed: ${latest.conclusion ?? 'unfinished'}.`);
  } else {
    console.log(`Nightly CI passed on ${latest.head_sha} (run ${latest.id}).`);
    return;
  }
  process.exitCode = 1;
}

const steps = { plan: selectChecks, freshness: readCandidate, require: requireCandidate, watch };
const step = steps[process.argv[2]];
if (!step) {
  console.error(`usage: node scripts/ci-aggregate.mjs <${Object.keys(steps).join('|')}>`);
  process.exit(64);
}
step();
