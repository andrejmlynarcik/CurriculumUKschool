# Environments and Configuration

Version: 1.0
Status: M1-04 baseline

## 1. Environments

| Environment | Runs on                        | Firebase                            | Data                     |
| ----------- | ------------------------------ | ----------------------------------- | ------------------------ |
| development | Local `npm run dev`            | Firebase Emulators (from M1 task 9) | Local test data only     |
| test        | Vitest and CI                  | None or emulators                   | Generated test data only |
| preview     | Vercel Preview (pull requests) | Separate test project (section 7)   | Test data only           |
| production  | Vercel Production (`main`)     | Production project, `europe-west2`  | Real student data        |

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

| Variable                       | Required                 | Default                                  | Values                                   | Notes                                                                                          |
| ------------------------------ | ------------------------ | ---------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `APP_ENV`                      | No                       | See section 2                            | development, test, preview, production   | Leave unset on Vercel                                                                          |
| `LOG_LEVEL`                    | No                       | `info`                                   | debug, info, warn, error                 |                                                                                                |
| `FIREBASE_USE_EMULATORS`       | No                       | `false`                                  | true, false                              | Refused when production                                                                        |
| `FIREBASE_PROJECT_ID`          | No                       | See notes                                | Firebase project ID                      | `demo-year8-learning` with emulators; must start with `demo-` then                             |
| `VERCEL_ENV`                   | No                       | (Vercel)                                 | development, preview, production         | Set by Vercel; do not set manually                                                             |
| `FIREBASE_WEB_API_KEY`         | With a real project      | None                                     | Firebase web API key                     | An identifier, not a secret (section 7)                                                        |
| `FIREBASE_AUTH_DOMAIN`         | No                       | `{projectId}.firebaseapp.com`            | Host name                                |                                                                                                |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | With a real project      | None                                     | Service account key, JSON or base64 JSON | Secret. Must belong to `FIREBASE_PROJECT_ID`                                                   |
| `PIN_PEPPER`                   | With a real project      | None                                     | Random secret, 32+ characters            | Secret. Mixed into PIN hashes and rate-limit keys; different per environment                   |
| `PARENT_SIGN_UP_ALLOWLIST`     | With a real project      | None (anyone, emulators only)            | Comma-separated email addresses          | Who may create a parent account (ADR-009)                                                      |
| `ADMIN_EMAIL`                  | No                       | None (no admin pages)                    | One email address                        | The admin account (ADR-027, section 14). Not a parent's address                                |
| `CURRICULUM_SOURCE`            | With production Firebase | `files`                                  | files, firestore                         | `firestore` serves the imported curriculum (section 11); required once production has Firebase |
| `AI_PROVIDERS`                 | No                       | All approved                             | groq, cloudflare                         | ADR-019: which approved AI providers to use, in that order                                     |
| `GROQ_API_KEY`                 | No                       | None                                     | Groq API key                             | Secret. Free tier                                                                              |
| `GROQ_MODEL`                   | No                       | `openai/gpt-oss-120b,openai/gpt-oss-20b` | Comma-separated model names              | Tried in order                                                                                 |
| `CLOUDFLARE_ACCOUNT_ID`        | With the token           | None                                     | Cloudflare account ID                    | Workers AI                                                                                     |
| `CLOUDFLARE_API_TOKEN`         | With the account ID      | None                                     | Cloudflare API token                     | Secret. Free daily allowance                                                                   |
| `CLOUDFLARE_MODEL`             | No                       | Gemma 4, then Llama 3.3                  | Comma-separated model names              | Tried in order                                                                                 |

Settings for the test Firebase project are described in section 7.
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
- AI provider keys (ADR-019) are server-only. Add them in Vercel's
  settings yourself, Preview first; never paste them into a chat, an
  issue or a file. Without them the app shows verified content only.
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
`tests/integration/firestore-rules.test.ts` (docs/DATA_MODEL.md section 6).

With the emulators running, parent sign-in works at
http://localhost:3000/parent/sign-in: create an account with any email
address, open the confirmation link that the Auth emulator prints in its
terminal instead of emailing it, add a student in the parent
area, then sign in as that student at http://localhost:3000/student/sign-in. Without the emulators, the
sign-in page shows that sign-in is not available, which is what Vercel
previews show until the test Firebase project is set up (section 7).

The browser receives Firebase settings as props from the server, so no
`NEXT_PUBLIC_` variables are needed. These settings are identifiers, not
secrets.

## 7. Test Firebase project (Vercel Preview)

Preview deployments use a separate Firebase project that only ever holds
test data. The app refuses a real Firebase project in `production` (not
approved yet) and in `test` (automated tests use the emulators), and
refuses to start without every setting below.

One-time setup, done by the product owner:

1. In the [Firebase console](https://console.firebase.google.com), add a
   project, for example `year8-learning-test`. Turn Google Analytics off.
   Keep the free Spark plan: do not add billing.
2. **Authentication** → Get started → enable **Email/Password**.
3. **Firestore Database** → Create database → location
   **europe-west2 (London)**, production mode.
4. **Project settings → General** → add a **Web app**. Copy its `apiKey`
   (`FIREBASE_WEB_API_KEY`).
5. **Project settings → Service accounts** → Generate new private key.
   Encode the downloaded file (`base64 -w0 key.json`, or
   `base64 -i key.json` on macOS) for `FIREBASE_SERVICE_ACCOUNT_KEY`,
   then delete the file.
6. Generate `PIN_PEPPER` with `openssl rand -base64 48`.
7. In Vercel → Project → Settings → Environment Variables, add these for
   **Preview only** (untick Production and Development), marking the two
   secrets as Sensitive:

   | Variable                       | Value                                   |
   | ------------------------------ | --------------------------------------- |
   | `FIREBASE_PROJECT_ID`          | The project ID from step 1              |
   | `FIREBASE_WEB_API_KEY`         | From step 4                             |
   | `FIREBASE_SERVICE_ACCOUNT_KEY` | From step 5 (Sensitive)                 |
   | `PIN_PEPPER`                   | From step 6 (Sensitive)                 |
   | `PARENT_SIGN_UP_ALLOWLIST`     | Parent email addresses, comma-separated |

8. Deploy the security rules (rules are never deployed automatically):

   ```sh
   npx firebase login
   npx firebase deploy --only firestore:rules,firestore:indexes --project year8-learning-test
   ```

9. No TTL policy is needed: Firestore TTL needs billing, so the daily
   retention job deletes expired `rateLimits` and `aiUsage` records
   instead (section 12).

Then redeploy a preview. Sign-in should work, and the Firestore data
should appear in the console.

New parents must open a link that Firebase emails them before their
account works (ADR-023); parents who signed up earlier are asked at their
next sign-in. When you invite someone, tell them to open such a link only
if they have just signed up.
To make that email friendlier, in the Firebase console (repeat this in
the production project later):

- **Project settings → General → Public-facing name:**
  `Year 8 Learning Adventure`. Otherwise the email shows the project ID.
- **Authentication → Templates → Email address verification:** sender
  name `Year 8 Learning Adventure`, reply-to `deeliter@gmail.com`,
  subject `Confirm your email for %APP_NAME%`.

Firebase does not let you edit that email's body, to prevent spam.

Before adding an address to `PARENT_SIGN_UP_ALLOWLIST`, check that the
person is an adult with parental responsibility for the child (ADR-026).
Record it on the admin page (section 14), never in this repository or in
chat.

Keep the service account key out of chat, email and Git. If it leaks,
delete it under Service accounts → Manage keys and generate a new one.

## 8. Known runtime constraint: no `require()` of ES modules

Vercel's Node.js runtime cannot `require()` an ES module. Local Node.js
22 can. `firebase-admin` 14 depends on `jwks-rsa` 4, which does exactly
that with `jose` 6. Every server request on Vercel failed with
`ERR_REQUIRE_ESM`, while all tests passed locally.

- `package.json` `overrides` pins `jwks-rsa` to `^3.2.2`. It has the same
  API and uses `jose` 4 (CommonJS). Remove the pin only when
  `firebase-admin` no longer needs it, or when the runtime supports
  `require()` of ES modules.
- The browser tests start the server with
  `NODE_OPTIONS=--no-experimental-require-module`, like Vercel, so a
  dependency that needs this fails in CI, not on a deployment.

## 9. Server region

`vercel.json` runs the app's server functions in London (`lhr1`), next
to the Firebase project (`europe-west2`). Each sign-in and page makes
several calls to Firebase, so a server in another region (Vercel's
default is Washington, D.C.) makes every one of them cross the Atlantic.
Choosing a region costs nothing.

## 10. Firebase connection speed

- Against a real Firebase project the server talks to Firestore over
  REST (`preferRest`), which starts much faster on a freshly started
  Vercel function than gRPC. The emulators keep the default connection,
  because they only accept gRPC from the Admin SDK.
- The header's sign-in status (`GET /api/v1/auth/session`) verifies the
  session cookie without the revocation lookup, which saves a round trip
  to Firebase on every page change. It only chooses what the header
  shows. Every page and API that reads or changes data still checks
  revocation.

## 11. Curriculum in the test project

The app reads the curriculum from the Git copy until
`CURRICULUM_SOURCE=firestore` is set. To switch a Preview to the
imported, versioned copy (ADR-002):

### One-time setup

1. Firebase console → your test project → gear icon → **Project
   settings** → **Service accounts** → **Generate new private key**. A
   `.json` file downloads.
2. GitHub → repository → **Settings** → **Secrets and variables** →
   **Actions** → **New repository secret**. Name:
   `FIREBASE_SERVICE_ACCOUNT_KEY`. Secret: the whole content of the
   `.json` file, pasted as it is. Then delete the downloaded file.
3. Vercel → Project → Settings → Environment Variables: add
   `CURRICULUM_SOURCE` = `firestore` for **Preview only**, after the
   first import below.

### Importing (after every content change merged to main)

1. GitHub → **Actions** → **Import curriculum** → **Run workflow**.
2. Branch: `main`. Project: the test project ID (it must match the key,
   as a confirmation). Tick **Dry run** to see the changes first.
3. **Run workflow**, then open the run to read what was imported.

The workflow only runs on `main` and imports the curriculum folder as
committed there. It refuses a changed item whose version was not
increased, and then writes nothing. Running servers read the imported
curriculum again within five minutes; redeploying is only needed after
changing `CURRICULUM_SOURCE`.

### From your own computer instead

Put `FIREBASE_SERVICE_ACCOUNT_KEY` (the key, base64-encoded on one
line) in `.env.local`, which Git ignores, then run
`npm run curriculum:import -- --dry-run` and
`npm run curriculum:import -- --project <project id>`. Delete
`.env.local` afterwards.

### Keys

The import reads the project ID from the key, so it needs no other
settings. Vercel and GitHub each hold their own key for the same service
account. To retire one (for example after it leaked): Project settings
→ Service accounts → **Manage service account permissions** →
`firebase-adminsdk-…` → **Keys**, and delete only the key whose ID
matches that key file's `private_key_id`. Deleting the key Vercel uses
stops sign-in on the Preview.

## 12. Deleting inactive students (ADR-021)

The **Student retention** workflow (`.github/workflows/student-retention.yml`)
runs every day at 03:17 UTC. It deletes every student who has not signed
in for 12 months, with all their data, in the Firebase project of the
`FIREBASE_SERVICE_ACCOUNT_KEY` repository secret (the same key the
curriculum import uses; section 11). It also deletes invitations and
unchecked parent accounts that were unused for 90 days (ADR-028). It then
deletes every `rateLimits` and `aiUsage` record past its `expiresAt`, in place of a
Firestore TTL policy, which needs billing. The log shows counts only.

- To see what it would do: GitHub → **Actions** → **Student retention**
  → **Run workflow**, with **Dry run** ticked (the default).
- From your own computer: `npm run student:retention -- --dry-run`,
  with the key in `.env.local` as in section 11; to delete for real, add
  `--project <project id>` instead of `--dry-run`.
- Against the emulators: `FIREBASE_USE_EMULATORS=true npm run student:retention`.

The secret holds the **test** project's key, so today the job only ever
deletes test students. Before real student data, the production project
needs its own key and its own run, and the privacy review must be signed
off (docs/PRIVACY_REVIEW.md).

## 13. Security headers

Every response carries the headers in
`src/shared/config/security-headers.ts`, set in `next.config.ts`. The
Content Security Policy lets the browser load scripts only from the app,
and contact only the app and Firebase sign-in. No other site can show the
app in a frame, and the camera, microphone and location are off.

- **A new outside service used in the browser** must be added there, or
  the browser blocks it. Services called by the server (Firestore, the AI
  providers) are not affected.
- **Known limit:** inline scripts are still allowed, because Next.js
  needs them in prerendered pages. An injected inline script would not be
  stopped by the policy; React's escaping is what prevents one. Stricter
  rules would mean rendering every page on request.
- **Vercel's comment toolbar** on Preview deployments loads scripts from
  another site, so it is expected to be blocked. The app does not use it.

## 14. The admin account

The admin pages (`/admin`) are for the person who runs the service
(ADR-027). To set them up, once per Firebase project:

1. Choose an email address you do **not** use for a parent account.
2. In Firebase → **Authentication → Users → Add user**, enter it with a
   long, unique password kept in a password manager. If Firebase says the
   address already exists and you did not create it, delete that user
   first.
3. In Vercel, add `ADMIN_EMAIL` with that address (Preview only for now),
   then redeploy.
4. Open `/admin/sign-in`, sign in, and confirm the address with the link
   it emails you. Only open a link you have just asked for.

From then on, anyone can create a parent account, but they can't add a
child until you record your check on the admin page. There is no
notification: look at the page now and then. You can also invite families
there; `PARENT_SIGN_UP_ALLOWLIST` is no longer needed for that, but it
must stay set, and people on it can add a child without waiting.

Do step 2 before step 3. To end admin access, remove `ADMIN_EMAIL` and
redeploy.

## 15. Server errors in the logs (ADR-024)

When a page or request fails, look in Vercel → the project → **Logs** and
search for `server_error`. An entry looks like this:

```json
{
  "event": "server_error",
  "page": "/parent/students/[studentId]",
  "method": "GET",
  "type": "TypeError",
  "reference": "3828332591"
}
```

- `reference` is the number the visitor sees on the "Something went
  wrong" page, so they can quote it to you.
- The message is left out on purpose: it can hold an ID or an answer. A
  second line with `"event":"error"` is the same failure, reported by
  Next.js.
- On your own computer (`npm run dev`) the full error is still shown.
