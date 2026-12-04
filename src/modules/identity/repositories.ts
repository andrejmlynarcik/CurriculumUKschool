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
}

export interface ParentStudentLinkRepository {
  /** The only check that proves a parent may see a student's data. */
  isLinked(parentUid: string, studentId: string): Promise<boolean>;

  listForParent(parentUid: string): Promise<ParentStudentLink[]>;
}

export interface IdentityRepositories {
  studentProfiles: StudentProfileRepository;
  parentStudentLinks: ParentStudentLinkRepository;
}
