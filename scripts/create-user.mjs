// Create (or reset) a staff account. The password is typed in your terminal and never stored.
//
//   npm run user:add -- --local  --email president@ruasai.club --name "Dhruva" --role president
//   npm run user:add -- --remote --email ...                      (the live database)
//
// For automated local testing only, the password may come from the RUAS_PASSWORD variable.
import { createHash, pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const get = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const email = get('--email')?.trim().toLowerCase();
const name = get('--name')?.trim();
const role = get('--role');
const target = args.includes('--remote') ? '--remote' : '--local';
const ROLES = ['admin', 'president', 'vice_president', 'faculty', 'member', 'judge', 'organiser'];

if (!email || !email.includes('@') || !name || !ROLES.includes(role)) {
  console.error(`Usage: npm run user:add -- --local|--remote --email you@example.com --name "Your Name" --role ${ROLES.join('|')}`);
  process.exit(1);
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const input = process.stdin;
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');
    let value = '';
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          input.setRawMode(false);
          input.pause();
          input.off('data', onData);
          process.stdout.write('\n');
          return resolve(value);
        }
        if (ch === '\u0003') process.exit(130);
        if (ch === '\u007f') value = value.slice(0, -1);
        else value += ch;
      }
    };
    input.on('data', onData);
  });
}

const password = process.env.RUAS_PASSWORD ?? (await askHidden('Password (at least 10 characters): '));
if (password.length < 10) {
  console.error('Use at least 10 characters.');
  process.exit(1);
}
if (!process.env.RUAS_PASSWORD && (await askHidden('Type it again: ')) !== password) {
  console.error('The two passwords do not match.');
  process.exit(1);
}

const key = pbkdf2Sync(password, `ruasai:v1:${email}`, 310_000, 32, 'sha256').toString('hex');
const salt = randomBytes(16).toString('hex');
const hash = createHash('sha256').update(salt + key).digest('hex');
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const sql = `INSERT INTO users (id, email, name, role, salt, pass_hash, created_at)
VALUES (${q(randomUUID())}, ${q(email)}, ${q(name)}, ${q(role)}, ${q(salt)}, ${q(hash)}, ${Date.now()})
ON CONFLICT(email) DO UPDATE SET name = excluded.name, role = excluded.role, salt = excluded.salt, pass_hash = excluded.pass_hash, active = 1;
DELETE FROM login_attempts WHERE email = ${q(email)};`;

const wranglerBin = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const file = join(tmpdir(), `ruas-user-${process.pid}.sql`);
writeFileSync(file, sql, { mode: 0o600 });
try {
  execFileSync(process.execPath, [wranglerBin, 'd1', 'execute', 'ruas-ai-club', target, '--yes', '--file', file], { stdio: ['inherit', 'pipe', 'inherit'] });
  console.log(`Account ready: ${email} (${role})`);
} finally {
  unlinkSync(file);
}
