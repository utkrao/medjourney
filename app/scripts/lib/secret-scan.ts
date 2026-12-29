// Secret scan rules (WP-01). Pure functions: paths and text in, findings out.
// Used by scripts/scan-secrets.ts (pre-commit and scripts/check.sh).
//
// Findings never echo the matched text: they name the file, the line and the rule.
// Tests build key-like strings at run time, so no file in the repo matches a rule.

export type TextFinding = { line: number; rule: string; label: string };

type Rule = { id: string; label: string; re: RegExp };

/** Text rules. Each regex is tested line by line; no /g flag (stateless). */
export const TEXT_RULES: readonly Rule[] = [
  { id: 'anthropic-key', label: 'Anthropic API key (sk-ant-…)', re: /sk-ant-[A-Za-z0-9_-]{8,}/ },
  { id: 'aws-access-key-id', label: 'AWS access key ID (AKIA…, ASIA…)', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  {
    id: 'private-key-block',
    label: 'private key block (-----BEGIN … PRIVATE KEY-----)',
    re: /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/,
  },
  {
    id: 'github-token',
    label: 'GitHub token (ghp_…, github_pat_…)',
    re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})/,
  },
  { id: 'slack-token', label: 'Slack token (xox…)', re: /\bxox[abposr]-[A-Za-z0-9-]{10,}/ },
  { id: 'stripe-live-key', label: 'Stripe live key (sk_live_…, rk_live_…)', re: /\b[sr]k_live_[A-Za-z0-9]{16,}/ },
  { id: 'razorpay-key', label: 'Razorpay key (rzp_…)', re: /\brzp_(?:live|test)_[A-Za-z0-9]{10,}/ },
  { id: 'google-api-key', label: 'Google API key (AIza…)', re: /\bAIza[0-9A-Za-z_-]{35}/ },
  { id: 'npm-token', label: 'npm token (npm_…, registry auth token)', re: /\bnpm_[A-Za-z0-9]{36}\b|_authToken\s*=\s*\S/ },
  {
    id: 'url-credentials',
    label: 'URL with a user name and password before the host',
    re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@'"`]+:[^\s/@'"`]+@/i,
  },
  {
    id: 'env-assignment',
    label: 'secret-like variable with a value (NAME_KEY=…, …TOKEN=…, …PASSWORD=…)',
    re: /^\s*(?:export\s+)?[A-Z][A-Z0-9_]*(?:_KEY|SECRET|TOKEN|PASSWORD)[A-Z0-9_]*\s*=\s*['"]?(?![$<{])[^\s'"]{8,}/,
  },
];

const KEY_FILE = /\.(?:pem|key|p12|pfx|ppk|jks|keystore)$/i;
const SSH_KEY_FILE = /^id_(?:rsa|dsa|ecdsa|ed25519)/i;

/**
 * Why a path must never be committed, or null if it may be.
 * Blocks `.env*` in any path segment (only a file named exactly `.env.example`
 * is allowed), private-key and certificate-store files, SSH key files, and the
 * reserved names `secrets` and `credentials*` (never used in this repository; current environment
 * only (F-42): the agent sandbox can't read them either).
 */
export function checkPath(path: string): string | null {
  const segments = path.split('/');
  const last = segments.length - 1;
  for (let i = 0; i <= last; i++) {
    const seg = segments[i] ?? '';
    const lower = seg.toLowerCase();
    if (lower.startsWith('.env') && !(i === last && seg === '.env.example')) {
      return 'environment file (.env*): real values stay outside the repository; see docs/configuration.md';
    }
    if (lower === 'secrets' || lower.startsWith('secrets.') || lower.startsWith('credentials')) {
      return 'reserved name (secrets, credentials*): never used in this repository';
    }
  }
  const base = segments[last] ?? '';
  if (KEY_FILE.test(base)) return 'private key or certificate store file';
  if (SSH_KEY_FILE.test(base)) return 'SSH key file';
  return null;
}

/** One finding per rule per line that looks like a secret. */
export function scanText(text: string): TextFinding[] {
  const findings: TextFinding[] = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    for (const rule of TEXT_RULES) {
      if (rule.re.test(line)) findings.push({ line: i + 1, rule: rule.id, label: rule.label });
    }
  }
  return findings;
}

/** Treat a file as binary (and skip its content) if its first 8000 bytes contain a NUL. */
export function isBinary(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 8000);
  for (let i = 0; i < n; i++) if (bytes[i] === 0) return true;
  return false;
}
