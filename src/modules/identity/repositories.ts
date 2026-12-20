import type { ThrottleState } from "./pin";
import type {
  NewStudentProfile,
  ParentStudentLink,
  StudentProfile,
} from "./model";

/**
 * Persistence ports for the identity module (ARCHITECTURE.md section 4).
 * Implementations live in src/infrastructure/repositories; an in-memory
 * version is used in unit tests. Both pass the same contract tests.
 */
export interface StudentProfileRepository {
  /**
   * Creates the profile, reserves its username and links it to the
   * creating parent, all or nothing.
   * @throws UsernameTakenError if the username is in use.
   */
  create(input: NewStudentProfile): Promise<StudentProfile>;

  getById(studentId: string): Promise<StudentProfile | null>;

  /** Case-insensitive. Returns null for unknown or invalid usernames. */
  getByUsername(username: string): Promise<StudentProfile | null>;

  /**
   * Deletes the profile, its username reservation, its PIN and sign-in
   * throttling, and every parent link, all or nothing. No error if the
   * student does not exist.
   */
  delete(studentId: string): Promise<void>;

  /** Sets activeAt (ADR-021). No error if the student does not exist. */
  markActive(studentId: string, at: Date): Promise<void>;

  /**
   * Students whose activeAt is before `before`, oldest first, at most
   * `limit` of them (ADR-021).
   */
  listInactiveSince(before: Date, limit: number): Promise<StudentProfile[]>;
}

export interface ParentStudentLinkRepository {
  /** The only check that proves a parent may see a student's data. */
  isLinked(parentUid: string, studentId: string): Promise<boolean>;

  listForParent(parentUid: string): Promise<ParentStudentLink[]>;
}

export type AttemptReservation =
  { allowed: true; pinHash: string } | { allowed: false; lockedUntil: Date };

/**
 * PIN hashes and sign-in throttling. Server-only: never readable by any
 * client (Firestore rules deny the collection).
 */
export interface StudentCredentialRepository {
  /** Sets a new PIN hash and clears any lockout. */
  setPin(studentId: string, pinHash: string): Promise<void>;

  /**
   * Atomically applies `decide` (the throttling policy) to the stored
   * state. Returns null when the student has no PIN.
   */
  reserveAttempt(
    studentId: string,
    decide: (
      state: ThrottleState,
    ) =>
      | { allowed: true; next: ThrottleState }
      | { allowed: false; lockedUntil: Date },
  ): Promise<AttemptReservation | null>;

  /** Clears failed attempts and lockouts after a correct PIN. */
  recordSuccess(studentId: string): Promise<void>;
}

export interface IdentityRepositories {
  studentProfiles: StudentProfileRepository;
  parentStudentLinks: ParentStudentLinkRepository;
  studentCredentials: StudentCredentialRepository;
}
