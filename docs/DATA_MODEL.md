# Data Model

Version: 0.1
Status: Implementation baseline (M1 task 10)

Firestore collections and the repositories that own them. Domain code uses
the repository interfaces in `src/modules/*/repositories.ts`; only
`src/infrastructure/repositories` touches Firestore (ARCHITECTURE.md
section 4).

## 1. Identity

| Collection           | Document ID               | Fields                                                              | Client reads (ADR-006)      |
| -------------------- | ------------------------- | ------------------------------------------------------------------- | --------------------------- |
| `studentProfiles`    | Student's Auth UID        | `username`, `displayName`, `yearGroup`, `createdAt`                 | The student; linked parents |
| `usernames`          | Lower-case username       | `studentId`                                                         | Never (server only)         |
| `parentStudentLinks` | `{parentUid}_{studentId}` | `parentUid`, `studentId`, `createdAt`                               | The parent in the link      |
| `studentCredentials` | Student ID                | `pinHash`, `failedAttempts`, `lockedUntil`, `lockouts`, `updatedAt` | Never (server only)         |
| `rateLimits`         | `{bucket}_{clientKey}`    | `windowStart`, `count`, `expiresAt`                                 | Never (server only)         |

Rules:

- A student profile, its username reservation and its parent link are
  created in one transaction. Two students can never share a username.
- IDs contain only letters, digits and hyphens, so a link ID always splits
  into one parent and one student.
- `isLinked` checks the link document's fields as well as its ID.
- Timestamps are set by the server (`FieldValue.serverTimestamp()`).
- Personal data is limited to a username and display name. No surname,
  date of birth, school or email is stored for students.
- PIN hashes and sign-in throttling live in `studentCredentials`, which
  no client can read or write (ADR-008). PINs are never stored.
- PIN hashes are peppered with the server-only `PIN_PEPPER` secret
  (`scrypt-hmac$...`). Hashes made without a pepper (`scrypt$...`, the
  emulators) still verify.
- `rateLimits` counts requests per client to student sign-in and parent
  registration. The client key is an HMAC of the IP address, never the
  address itself. `expiresAt` is for a Firestore TTL policy that deletes
  old windows (set up with the real project).
- Student Firebase Auth accounts use the student ID as UID and hold no
  email, name or other personal data.

## 2. Validation

Input is validated with Zod in the domain model
(`src/modules/identity/model.ts`). Documents read from Firestore are
validated again before use; a malformed document raises an error instead
of being trusted.

## 3. Security Rules

Every account carries a `role` custom claim (`parent` or `student`) set
only by the server (ADR-007). The rules require the matching role as well
as matching IDs.

`firestore.rules` enforces the "Client reads" column above. Every client
write is denied; the server writes with the Admin SDK. A parent's access
requires a link document whose ID and fields both name that parent and
student. Listing student profiles is never allowed, and link queries must
filter on the signed-in parent's UID.

Rules tests (`tests/integration/firestore-rules.test.ts`) sign in as
students, parents and signed-out users and run with
`npm run test:emulators`. A failing rules test blocks release.

## 4. Testing

`tests/contracts/` holds behaviour tests every implementation of an
interface must pass. They run against the in-memory implementation in
`npm test` and against Firestore in `npm run test:emulators`.

## 5. Still to come

- Curriculum collections with versioning (ADR-002): curriculum import task.
- Assessment attempts, mastery records and progress: first vertical slice.
