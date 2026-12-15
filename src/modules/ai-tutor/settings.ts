/**
 * The parent's switch for the AI tutor (ADR-019). Off until a linked
 * parent turns it on; nothing reaches an AI provider while it is off.
 */
export interface AiTutorSettings {
  tutorOn: boolean;
  /** When the parent last changed it; null if never. */
  updatedAt: Date | null;
}

export const defaultAiTutorSettings: AiTutorSettings = {
  tutorOn: false,
  updatedAt: null,
};

export interface AiTutorSettingsRepository {
  /** The student's settings, or the defaults (off) if never set. */
  get(studentId: string): Promise<AiTutorSettings>;
  setTutorOn(
    studentId: string,
    tutorOn: boolean,
    at: Date,
  ): Promise<AiTutorSettings>;
  /** Removes the student's settings (account deletion). */
  deleteForStudent(studentId: string): Promise<void>;
}
