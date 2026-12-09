# Build Safety

`next build` imports every route module to collect page data with `NODE_ENV=production` and no runtime secrets.

## Rules
1. **No client construction at module scope** (`new OpenAI()`, `new Stripe()`, `new Resend()`). Use lazy `getX()` factories such as `getOpenAI()` in `lib/openai.ts`.
2. **No env/secret validation at module scope** (`getJwtSecret()`, `assertProductionSecrets()`). Validate inside request handlers.

## Gate
`npm run check:build-safety` (`scripts/check-build-safety.mjs`) scans `lib/`, `app/`, and root `*.ts` in CI and exits 1 on any top-level violation.
