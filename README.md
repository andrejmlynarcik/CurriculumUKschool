# Year 8 Learning Adventure

A progressive web app that helps a Year 8 student in England learn the school
curriculum, with verified content, adaptive practice, an AI tutor and a parent
view.

Current milestone: **M1 – Project Foundation**. See `docs/DEVELOPMENT_PLAN.md`.

## Try the app

**https://curriculum-uk-school-git-preview-a-team-65b4.vercel.app**

The latest version merged to `main`, with test data only (the test
Firebase project). It updates a minute or two after every merge. Each pull
request also has its own preview: open the pull request on GitHub and
click **Visit Preview** in the Vercel comment.

## Requirements

- Node.js 22 (see `.nvmrc`)
- npm (ships with Node.js)
- Java 21+ for the Firebase Emulators (only for `npm run emulators`, `npm run test:emulators` and `npm run test:e2e`)

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev      # http://localhost:3000
```

Configuration is validated at build and start-up. See
`docs/ENVIRONMENTS.md` for environments and variables.

## Scripts

| Command                       | What it does                                                           |
| ----------------------------- | ---------------------------------------------------------------------- |
| `npm run dev`                 | Start the development server                                           |
| `npm run build`               | Production build                                                       |
| `npm run typecheck`           | Generate route types and run `tsc --noEmit`                            |
| `npm run lint`                | ESLint, including architecture boundary rules                          |
| `npm run format:check`        | Check formatting with Prettier                                         |
| `npm run test`                | Run unit and component tests once (Vitest)                             |
| `npm run test:watch`          | Run tests in watch mode                                                |
| `npm run curriculum:validate` | Validate curriculum content only                                       |
| `npm run emulators`           | Start local Firebase Emulators (Auth, Firestore)                       |
| `npm run test:emulators`      | Run integration and security rules tests against the emulators         |
| `npm run test:e2e`            | Build the app and run browser tests (Playwright) against the emulators |
| `npm run check`               | Typecheck, lint, format check and tests                                |

## Project layout

```
docs/          Product, architecture and decision documents
curriculum/    Curriculum content (format: docs/CURRICULUM_FORMAT.md)
src/app/       Next.js routes (student, parent, API)
src/components UI components
src/modules/   Domain modules – no Firebase or AI SDK imports allowed
src/infrastructure/  Firebase and AI provider adapters, Firestore repositories
                     (data model: docs/DATA_MODEL.md)
src/shared/    Shared types, validation and utilities
tests/         Architecture, curriculum, contract and emulator integration tests
```

The boundary rule is enforced by ESLint and covered by
`tests/architecture/import-boundaries.test.ts`: code in `src/modules` and
`src/shared` cannot import Firebase, AI provider SDKs or `src/infrastructure`.

## Continuous integration

`.github/workflows/ci.yml` runs `npm ci`, a runtime dependency audit, `npm run check`, `npm run build` and the Firebase emulator tests
on every pull request and on pushes to `main`. To block merging when it fails,
turn on branch protection for `main` in the GitHub repository settings and
require the **Typecheck, lint, format, test and build** check.

Dependabot (`.github/dependabot.yml`) proposes weekly updates for npm packages
and GitHub Actions.

## Documentation

Read `CLAUDE.md` and the documents in `docs/` before making changes.
Architecture decisions are recorded in `docs/DECISIONS.md`.
