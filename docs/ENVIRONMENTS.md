# Environments and Configuration

Version: 1.0
Status: M1-04 baseline

## 1. Environments

| Environment | Runs on                        | Firebase                                  | Data                     |
| ----------- | ------------------------------ | ----------------------------------------- | ------------------------ |
| development | Local `npm run dev`            | Firebase Emulators (from M1 task 9)       | Local test data only     |
| test        | Vitest and CI                  | None or emulators                         | Generated test data only |
| preview     | Vercel Preview (pull requests) | Separate non-production project (task 15) | Test data only           |
| production  | Vercel Production (`main`)     | Production project, `europe-west2`        | Real student data        |

Production student data must never be copied into development,
test or preview environments.

## 2. How the environment is chosen

1. `APP_ENV`, if set.
2. Otherwise `VERCEL_ENV`, which Vercel sets automatically.
3. Otherwise `test` under the test runner, else `development`.

On Vercel, leave `APP_ENV` unset. If it is set and differs from
`VERCEL_ENV`, the build fails. This stops a preview deployment
being configured as production.

## 3. Variables

| Variable                   | Required            | Default                       | Values                                 | Notes                                                                        |
| -------------------------- | ------------------- | ----------------------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| `APP_ENV`                  | No                  | See section 2                 | development, test, preview, production | Leave unset on Vercel                                                        |
| `LOG_LEVEL`                | No                  | `info`                        | debug, info, warn, error               |                                                                              |
| `FIREBASE_USE_EMULATORS`   | No                  | `false`                       | true, false                            | Refused when production                                                      |
| `FIREBASE_PROJECT_ID`      | No                  | See notes                     | Firebase project ID                    | `demo-year8-learning` with emulators; must start with `demo-` then           |
| `VERCEL_ENV`               | No                  | (Vercel)                      | development, preview, production       | Set by Vercel; do not set manually                                           |
| `PIN_PEPPER`               | With a real project | None                          | Random secret, 32+ characters          | Secret. Mixed into PIN hashes and rate-limit keys; different per environment |
| `PARENT_SIGN_UP_ALLOWLIST` | With a real project | None (anyone, emulators only) | Comma-separated email addresses        | Who may create a parent account (ADR-009)                                    |

Real Firebase project settings and credentials are added in M1 task 15.
Each new variable must be added to the schema, `.env.example`
and this table in the same change.

## 4. Validation

`src/shared/config/server-env.ts` validates the environment with Zod:

- at build time, from `next.config.ts` (locally, in CI and on Vercel),
- at server start, from `src/instrumentation.ts`.

Invalid configuration stops the build or the server. Error messages
name the variable and the problem, never the value.

Server code reads configuration only through
`getServerEnv()` in `src/infrastructure/config/server-env.ts`.
That module imports `server-only`, so importing it from a
Client Component fails the build.

## 5. Secrets

- Never commit `.env*` files other than `.env.example`.
- Store secrets in Vercel project settings, scoped per environment
  (Preview and Production use different values).
- Only variables prefixed `NEXT_PUBLIC_` reach the browser. Never
  give a secret that prefix. A test checks that the server schema
  contains no `NEXT_PUBLIC_` variables.
- Firebase Admin credentials are server-only and differ per
  environment.
- `PIN_PEPPER` must never change once real PINs exist: every PIN
  hashed with the old value would stop working. Generate it with
  `openssl rand -base64 48` and keep a copy in a password manager.

Rate limiting (`src/modules/identity/rate-limit.ts`) keys clients by
the IP address Vercel puts in `x-real-ip` and `x-forwarded-for`. Those
headers are only trustworthy because Vercel overwrites them; hosting
elsewhere needs a different source.

## 6. Firebase Emulators

Local development and integration tests use the Firebase Emulator Suite
(Auth and Firestore) with the project `demo-year8-learning`. Projects
starting with `demo-` cannot reach real Firebase services, so no account
or credentials are needed.

Requirements: Java 21 or later (the Firestore emulator runs on Java).

| Command                  | What it does                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| `npm run emulators`      | Start the emulators; UI at http://127.0.0.1:4000                                                    |
| `npm run test:emulators` | Start the emulators, run `tests/integration`, stop them                                             |
| `npm run test:e2e`       | Start the emulators, build and start the app, run the browser tests in `tests/e2e`, stop everything |

To develop against the emulators, set `FIREBASE_USE_EMULATORS=true` in
`.env.local` and run `npm run emulators` alongside `npm run dev`.

Security rules live in `firestore.rules` and are tested in
`tests/integration/firestore-rules.test.ts` (docs/DATA_MODEL.md section 3).

With the emulators running, parent sign-in works at
http://localhost:3000/parent/sign-in: create an account with any email
address (the Auth emulator sends no email), add a student in the parent
area, then sign in as that student at http://localhost:3000/student/sign-in. Without the emulators, the
sign-in page shows that sign-in is not available, which is what Vercel
previews show until a non-production Firebase project is set up (task 15).

The browser receives Firebase settings as props from the server, so no
`NEXT_PUBLIC_` variables are needed. These settings are identifiers, not
secrets.
