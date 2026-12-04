// Build check that runs without a Forge login:
//   1. bundles the backend and each UI Kit frontend with esbuild, so syntax
//      errors and unresolved imports fail here instead of at `forge deploy`;
//   2. checks that every name imported from an @forge package is a real export
//      (UI Kit component names in particular are easy to get wrong);
//   3. checks that every manifest handler points at an exported function, and
//      every manifest resource path exists.
import { build } from 'esbuild';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const fail = (msg) => {
  failures += 1;
  console.error(`FAIL ${msg}`);
};
const ok = (msg) => console.log(`ok   ${msg}`);

// 1. bundles
const frontends = readdirSync(path.join(root, 'src/frontend')).filter((f) => ['panel.jsx', 'queue.jsx', 'home.jsx'].includes(f));
try {
  await build({ entryPoints: [path.join(root, 'src/index.js')], bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent' });
  ok('backend bundles (src/index.js)');
} catch (e) {
  fail(`backend bundle: ${e.message}`);
}
for (const f of frontends) {
  try {
    await build({ entryPoints: [path.join(root, 'src/frontend', f)], bundle: true, platform: 'browser', format: 'esm', write: false, logLevel: 'silent', loader: { '.jsx': 'jsx' }, jsx: 'transform' });
    ok(`frontend bundles (src/frontend/${f})`);
  } catch (e) {
    fail(`frontend bundle ${f}: ${e.message}`);
  }
}

// 2. named imports from @forge packages
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return sourceFiles(p);
    return /\.(js|jsx)$/.test(d.name) ? [p] : [];
  });
}
// Reads a package's public export names from its TypeScript declarations, so
// packages that refuse to load outside Forge (@forge/react, @forge/bridge,
// @forge/llm) can still be checked.
function dtsExports(file, seen = new Set()) {
  const names = new Set();
  if (seen.has(file) || !existsSync(file)) return names;
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  const dir = path.dirname(file);
  const resolve = (spec) => {
    for (const candidate of [`${spec}.d.ts`, path.join(spec, 'index.d.ts')]) {
      const p = path.join(dir, candidate);
      if (existsSync(p)) return p;
    }
    return null;
  };
  for (const [, list] of text.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)) {
    for (const part of list.split(',').map((s) => s.trim()).filter(Boolean)) {
      const clean = part.replace(/^type\s+/, '');
      const alias = clean.split(/\s+as\s+/);
      names.add((alias[1] ?? alias[0]).trim());
    }
  }
  for (const [, name] of text.matchAll(/export\s+declare\s+(?:const|function|class|let|var|enum|abstract class)\s+(\w+)/g)) names.add(name);
  for (const [, name] of text.matchAll(/export\s+(?:const|function|class)\s+(\w+)/g)) names.add(name);
  for (const [, ns] of text.matchAll(/export\s+\*\s+as\s+(\w+)\s+from/g)) names.add(ns);
  for (const [, spec] of text.matchAll(/export\s+\*\s+from\s+'([^']+)'/g)) {
    const target = spec.startsWith('.') ? resolve(spec) : null;
    if (target) dtsExports(target, seen).forEach((n) => names.add(n));
  }
  if (/export\s+default|as default/.test(text)) names.add('default');
  return names;
}

const exportsOf = new Map();
function exportNames(pkg) {
  if (!exportsOf.has(pkg)) {
    const pkgDir = path.join(root, 'node_modules', pkg);
    const meta = JSON.parse(readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
    const types = path.join(pkgDir, meta.types ?? meta.typings ?? 'out/index.d.ts');
    const names = dtsExports(types);
    names.add('default');
    exportsOf.set(pkg, names);
  }
  return exportsOf.get(pkg);
}
for (const file of sourceFiles(path.join(root, 'src'))) {
  const text = readFileSync(file, 'utf8');
  const re = /import\s+(?:(\w+)\s*,\s*)?(?:\{([^}]*)\})?\s*from\s*'(@forge\/[\w-]+)'/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const pkg = m[3];
    let names;
    try {
      names = exportNames(pkg);
    } catch (e) {
      fail(`${path.relative(root, file)}: cannot load ${pkg} (${e.message})`);
      continue;
    }
    for (const raw of (m[2] ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
      const name = raw.split(/\s+as\s+/)[0].trim();
      if (!names.has(name)) fail(`${path.relative(root, file)} imports { ${name} } from ${pkg}, which does not export it`);
    }
  }
}
ok('named imports from @forge packages checked');

// 3. manifest handlers and resources
const manifest = readFileSync(path.join(root, 'manifest.yml'), 'utf8');
const indexSource = readFileSync(path.join(root, 'src/index.js'), 'utf8');
const exported = new Set([
  ...[...indexSource.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)].map((x) => x[1]),
  ...[...indexSource.matchAll(/export\s+\{\s*handler\s+as\s+(\w+)\s*\}/g)].map((x) => x[1]),
]);
for (const [, file, fn] of manifest.matchAll(/handler:\s*(\w+)\.(\w+)/g)) {
  if (file !== 'index') fail(`handler ${file}.${fn}: only src/index.js is used`);
  else if (!exported.has(fn)) fail(`manifest handler index.${fn} is not exported from src/index.js`);
}
ok('manifest handlers resolve to exports');
for (const [, p] of manifest.matchAll(/^\s+path:\s*(src\/\S+|static\/\S+)\s*$/gm)) {
  if (!existsSync(path.join(root, p))) fail(`manifest resource path ${p} does not exist`);
}
for (const [, res, file] of manifest.matchAll(/resource:(\w[\w-]*);([\w./-]+)/g)) {
  const entry = [...manifest.matchAll(/- key:\s*([\w-]+)\s*\n\s*path:\s*(\S+)/g)].find((x) => x[1] === res);
  if (!entry) fail(`resource ${res} referenced but not declared`);
  else if (!existsSync(path.join(root, entry[2], file))) fail(`resource file ${entry[2]}/${file} does not exist`);
}
ok('manifest resources exist');

const keys = [...manifest.matchAll(/^\s+- key:\s*([\w-]+)/gm)].map((x) => x[1]);
const fnKeys = [...manifest.matchAll(/^\s+- key:\s*([\w-]+)\s*\n\s*handler:/gm)].map((x) => x[1]);
for (const k of fnKeys) if (k.length > 23) fail(`function key ${k} is longer than 23 characters`);
const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
if (dupes.length) fail(`duplicate module keys: ${dupes.join(', ')}`);
ok('module keys unique and function keys short enough');

if (failures) {
  console.error(`\n${failures} problem(s) found.`);
  process.exit(1);
}
console.log('\nBuild check passed.');
