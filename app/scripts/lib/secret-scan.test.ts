import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPath, isBinary, scanText, TEXT_RULES } from './secret-scan.ts';

// Key-like strings are assembled at run time, so this file never matches a rule
// itself. All are zero-filled dummies, not real keys.
const join = (...parts: string[]): string => parts.join('');
const zeros = (n: number): string => '0'.repeat(n);

const SAMPLES: Record<string, string> = {
  'anthropic-key': join('sk-', 'ant-', 'api03-', zeros(24)),
  'aws-access-key-id': join('AK', 'IA', zeros(16)),
  'private-key-block': join('-----BEGIN ', 'RSA ', 'PRIVATE', ' KEY-----'),
  'github-token': join('gh', 'p_', zeros(36)),
  'slack-token': join('xo', 'xb-', zeros(12)),
  'stripe-live-key': join('sk', '_live_', zeros(24)),
  'razorpay-key': join('rzp', '_test_', zeros(14)),
  'google-api-key': join('AI', 'za', zeros(35)),
  'npm-token': join('np', 'm_', zeros(36)),
  'url-credentials': join('postgres', '://', 'synthetic', ':', 'not-a-password', '@', 'localhost/db'),
  'env-assignment': join('ANTHROPIC', '_API_KEY', '=', 'x'.repeat(12)),
};

test('every text rule has a positive sample', () => {
  assert.deepEqual(Object.keys(SAMPLES).sort(), TEXT_RULES.map((r) => r.id).sort());
});

for (const [rule, sample] of Object.entries(SAMPLES)) {
  test(`flags ${rule}, with the line number and without echoing the value`, () => {
    const findings = scanText(`first line\n${sample}\n`);
    const hit = findings.find((f) => f.rule === rule);
    assert.ok(hit, `expected rule ${rule} to fire`);
    assert.equal(hit.line, 2);
    assert.ok(!hit.label.includes(sample), 'label must not contain the matched text');
  });
}

test('flags other private key headers and registry auth tokens', () => {
  for (const kind of ['', 'EC ', 'OPENSSH ', 'ENCRYPTED ', 'PGP ']) {
    const block = kind === 'PGP ' ? ' BLOCK' : '';
    const header = join('-----BEGIN ', kind, 'PRIVATE', ' KEY', block, '-----');
    assert.equal(scanText(header)[0]?.rule, 'private-key-block', header);
  }
  const npmrcLine = join('//registry.npmjs.org/:_auth', 'Token', '=', 'x');
  assert.equal(scanText(npmrcLine)[0]?.rule, 'npm-token');
});

test('does not flag placeholders, public material or synthetic IDs', () => {
  const clean = [
    'Real keys look like sk-ant-… and AKIA…; never paste one here.',
    join('AK', 'IA', zeros(15)), // too short for an access key ID
    join('-----BEGIN ', 'PUBLIC KEY-----'),
    join('-----BEGIN ', 'CERTIFICATE-----'),
    'ANTHROPIC_API_KEY=',
    'ANTHROPIC_API_KEY=<set by the founder outside the repository>',
    'GITHUB_TOKEN=$(cat "$file")',
    'const API_KEY = config.apiKey;',
    '| `DATABASE_URL` | Postgres connection string |',
    'postgres://localhost:5432/medjourney_test',
    'https://example.invalid/path?x=1',
    'registry=https://registry.npmjs.org/',
    'const provider = "hosp_ccu_T01";',
  ];
  for (const line of clean) assert.deepEqual(scanText(line), [], line);
});

test('blocks .env files anywhere except a file named exactly .env.example', () => {
  for (const p of ['.env', '.env.local', '.env.production', 'config/.env', 'a/b/.env.test', '.envrc', '.ENV', '.env/x.ts']) {
    assert.match(checkPath(p) ?? '', /environment file/, p);
  }
  assert.equal(checkPath('.env.example'), null);
  assert.equal(checkPath('docs/.env.example'), null);
  assert.match(checkPath('.env.example.local') ?? '', /environment file/);
  assert.match(checkPath('.env.example/inner') ?? '', /environment file/);
});

test('blocks key files, SSH keys and reserved names', () => {
  for (const p of ['server.pem', 'certs/tls.key', 'a.p12', 'b.pfx', 'putty.ppk', 'store.jks', 'x.keystore']) {
    assert.match(checkPath(p) ?? '', /private key or certificate/, p);
  }
  for (const p of ['id_rsa', 'keys/id_ed25519', 'id_ecdsa.pub', 'id_dsa']) {
    assert.match(checkPath(p) ?? '', /SSH key/, p);
  }
  for (const p of ['secrets', 'secrets.json', 'config/secrets/a.ts', 'credentials.json', 'credentials']) {
    assert.match(checkPath(p) ?? '', /reserved name/, p);
  }
});

test('allows ordinary paths', () => {
  for (const p of ['package.json', 'src/core/money/money.ts', 'docs/configuration.md', 'env.ts', 'src/environment.ts', 'keyboard.ts', 'monkey.json']) {
    assert.equal(checkPath(p), null, p);
  }
});

test('isBinary detects a NUL byte in the first 8000 bytes', () => {
  assert.equal(isBinary(new Uint8Array([0x61, 0x00, 0x62])), true);
  assert.equal(isBinary(new TextEncoder().encode('plain text')), false);
  const late = new Uint8Array(9000).fill(0x61);
  late[8500] = 0;
  assert.equal(isBinary(late), false);
});
