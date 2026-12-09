import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const ROOT = process.cwd();
const TARGET_DIRS = ['lib', 'app'];
const PATTERNS = [
    {
        regex: /^(?:export\s+)?const\s+\w+\s*=\s*new\s+(?:OpenAI|Stripe|Resend)\s*\(/,
        reason: 'Top-level client construction (breaks secret-free `next build`)',
    },
    {
        regex: /^(?:export\s+)?(?:const\s+\w+\s*=\s*)?(?:getAuthSecret|getJwtSecret|assertProductionSecrets)\s*\(/,
        reason: 'Top-level env/secret validation (breaks secret-free `next build`)',
    },
];

function walk(dir, files = []) {
    for (const entry of readdirSync(dir)) {
        if (entry === 'node_modules' || entry === '.next' || entry === '__tests__') continue;
        const full = join(dir, entry);
        const st = statSync(full);
        if (st.isDirectory()) {
            walk(full, files);
        } else if (/\.(ts|tsx|js|mjs)$/.test(entry)) {
            files.push(full);
        }
    }
    return files;
}

const filesToCheck = [];
for (const d of TARGET_DIRS) {
    filesToCheck.push(...walk(join(ROOT, d)));
}
for (const entry of readdirSync(ROOT)) {
    if (entry.endsWith('.ts') && !entry.endsWith('.d.ts')) {
        filesToCheck.push(join(ROOT, entry));
    }
}

const violations = [];
for (const file of filesToCheck) {
    const lines = readFileSync(file, 'utf-8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const { regex, reason } of PATTERNS) {
            if (regex.test(line)) {
                violations.push(`${relative(ROOT, file)}:${i + 1}: ${reason}`);
            }
        }
    }
}

if (violations.length > 0) {
    for (const v of violations) console.error(v);
    process.exit(1);
}

console.log(`check-build-safety: ${filesToCheck.length} files clean.`);
