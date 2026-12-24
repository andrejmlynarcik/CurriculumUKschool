/**
 * The parent's switch for the AI tutor (ADR-019) and the student's own
 * agreement (ADR-025). Nothing reaches an AI provider without both.
 */
export interface AiTutorSettings {
  tutorOn: boolean;
  /** When the student agreed; null if they haven't, or stopped. */
  studentAgreedAt: Date | null;
  /** When either was last changed; null if never. */
  updatedAt: Date | null;
}

export const defaultAiTutorSettings: AiTutorSettings = {
  tutorOn: false,
  studentAgreedAt: null,
  updatedAt: null,
};

/** Whether the student may use the tutor: both people said yes. */
export function tutorAllowed(settings: AiTutorSettings): boolean {
  return settings.tutorOn && settings.studentAgreedAt !== null;
}

export interface AiTutorSettingsRepository {
  /** The student's settings, or the defaults (off) if never set. */
  get(studentId: string): Promise<AiTutorSettings>;
  /** Turning it off also ends the student's agreement. */
  setTutorOn(
    studentId: string,
    tutorOn: boolean,
    at: Date,
  ): Promise<AiTutorSettings>;
  /**
   * Records or ends (null) the student's agreement. Returns null, and
   * changes nothing, when the student agrees while the tutor is off.
   */
  setStudentAgreed(
    studentId: string,
    agreedAt: Date | null,
    at: Date,
  ): Promise<AiTutorSettings | null>;
  /** Removes the student's settings (account deletion). */
  deleteForStudent(studentId: string): Promise<void>;
}
