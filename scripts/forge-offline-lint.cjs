// Runs the Forge CLI's own manifest validator and client-side source linters
// without logging in. `forge lint` requires a login; these checks do not, so
// they can run in CI or before `forge login`. Uses the globally installed
// @forge/cli (npm install -g @forge/cli).
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const cliModules = path.join(execSync('npm root -g').toString().trim(), '@forge', 'cli', 'node_modules');
if (!fs.existsSync(cliModules)) {
  console.error('Forge CLI not found. Install it with: npm install -g @forge/cli');
  process.exit(2);
}
const { validate } = require(path.join(cliModules, '@forge/manifest'));
const { lint, problemCount } = require(path.join(cliModules, '@forge/lint'));
const YAML = require(path.join(cliModules, 'yaml'));

const root = path.resolve(__dirname, '..');
process.chdir(root);

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(p);
    return /\.(js|jsx|ts|tsx)$/.test(e.name) ? [p] : [];
  });
}

(async () => {
  const schema = await validate(false);
  for (const e of schema.errors ?? []) console.log(`manifest ${e.level} line ${e.line ?? '?'}: ${e.message}`);
  const manifest = YAML.parse(fs.readFileSync('manifest.yml', 'utf8'));
  const statsig = new Proxy({}, { get: () => async () => false });
  const quiet = { info() {}, warn() {}, error() {}, debug() {}, trace() {} };
  const results = await lint(sourceFiles('src'), manifest, 'development', quiet, statsig, { linter: { mode: 'client-side' } });
  for (const r of results) for (const e of [...(r.errors ?? []), ...(r.warnings ?? [])]) console.log(`${r.file}:${e.line ?? ''} ${e.message}`);
  const counts = problemCount(results);
  console.log(`manifest: ${schema.success ? 'valid' : 'INVALID'}; lint: ${counts.errors} errors, ${counts.warnings} warnings`);
  process.exit(schema.success && counts.errors === 0 ? 0 : 1);
})().catch((e) => {
  console.error(e?.stack ?? e);
  process.exit(2);
});
