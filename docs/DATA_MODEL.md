# Data Model

Version: 0.1
Status: Implementation baseline (M1 task 10)

Firestore collections and the repositories that own them. Domain code uses
the repository interfaces in `src/modules/*/repositories.ts`; only
`src/infrastructure/repositories` touches Firestore (ARCHITECTURE.md
section 4).

## 1. Identity

| Collection           | Document ID               | Fields                                              | Client reads (ADR-006)                |
| -------------------- | ------------------------- | --------------------------------------------------- | ------------------------------------- |
| `studentProfiles`    | Student's Auth UID        | `username`, `displayName`, `yearGroup`, `createdAt` | The student; linked parents (task 11) |
| `usernames`          | Lower-case username       | `studentId`                                         | Never (server only)                   |
| `parentStudentLinks` | `{parentUid}_{studentId}` | `parentUid`, `studentId`, `createdAt`               | The parent in the link (task 11)      |

Rules:

- A student profile, its username reservation and its parent link are
  created in one transaction. Two students can never share a username.
- IDs contain only letters, digits and hyphens, so a link ID always splits
  into one parent and one student.
- `isLinked` checks the link document's fields as well as its ID.
- Timestamps are set by the server (`FieldValue.serverTimestamp()`).
- Personal data is limited to a username and display name. No surname,
  date of birth, school or email is stored for students.
- PIN hashes and sign-in throttling records will live in a separate,
  server-only collection (task 13).

## 2. Validation

Input is validated with Zod in the domain model
(`src/modules/identity/model.ts`). Documents read from Firestore are
validated again before use; a malformed document raises an error instead
of being trusted.

## 3. Testing

`tests/contracts/` holds behaviour tests every implementation of an
interface must pass. They run against the in-memory implementation in
`npm test` and against Firestore in `npm run test:emulators`.

## 4. Still to come

- Curriculum collections with versioning (ADR-002): curriculum import task.
- Assessment attempts, mastery records and progress: first vertical slice.
