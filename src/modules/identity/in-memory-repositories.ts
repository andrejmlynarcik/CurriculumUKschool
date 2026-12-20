import { UsernameTakenError } from "./errors";
import { unthrottled, type ThrottleState } from "./pin";
import {
  entityId,
  newStudentProfileSchema,
  parentStudentLinkId,
  username as usernameSchema,
  type ParentStudentLink,
  type StudentProfile,
} from "./model";
import type { IdentityRepositories } from "./repositories";

interface InMemoryOptions {
  now?: () => Date;
  newId?: () => string;
}

/** In-memory identity repositories for unit tests and local prototyping. */
export function createInMemoryIdentityRepositories({
  now = () => new Date(),
  newId = () => crypto.randomUUID(),
}: InMemoryOptions = {}): IdentityRepositories {
  const profiles = new Map<string, StudentProfile>();
  const usernames = new Map<string, string>();
  const links = new Map<string, ParentStudentLink>();
  const credentials = new Map<
    string,
    { pinHash: string; throttle: ThrottleState }
  >();
  const copy = <T extends object>(value: T): T => structuredClone(value);

  return {
    studentProfiles: {
      async create(input) {
        const data = newStudentProfileSchema.parse(input);
        if (usernames.has(data.username)) throw new UsernameTakenError();

        const createdAt = now();
        const profile: StudentProfile = {
          id: newId(),
          username: data.username,
          displayName: data.displayName,
          yearGroup: data.yearGroup,
          createdAt,
          activeAt: createdAt,
        };
        profiles.set(profile.id, profile);
        usernames.set(profile.username, profile.id);
        links.set(parentStudentLinkId(data.parentUid, profile.id), {
          parentUid: data.parentUid,
          studentId: profile.id,
          createdAt,
        });
        return copy(profile);
      },

      async getById(studentId) {
        const profile = profiles.get(studentId);
        return profile ? copy(profile) : null;
      },

      async getByUsername(name) {
        const parsed = usernameSchema.safeParse(name);
        if (!parsed.success) return null;
        const id = usernames.get(parsed.data);
        const profile = id ? profiles.get(id) : undefined;
        return profile ? copy(profile) : null;
      },

      async delete(studentId) {
        const profile = profiles.get(studentId);
        if (profile && usernames.get(profile.username) === studentId) {
          usernames.delete(profile.username);
        }
        profiles.delete(studentId);
        credentials.delete(studentId);
        for (const [id, link] of links) {
          if (link.studentId === studentId) links.delete(id);
        }
      },

      async markActive(studentId, at) {
        const profile = profiles.get(studentId);
        if (profile) profiles.set(studentId, { ...profile, activeAt: at });
      },

      async listInactiveSince(before, limit) {
        return [...profiles.values()]
          .filter((profile) => profile.activeAt < before)
          .sort((a, b) => a.activeAt.getTime() - b.activeAt.getTime())
          .slice(0, limit)
          .map(copy);
      },
    },

    parentStudentLinks: {
      async isLinked(parentUid, studentId) {
        if (
          !entityId.safeParse(parentUid).success ||
          !entityId.safeParse(studentId).success
        ) {
          return false;
        }
        return links.has(parentStudentLinkId(parentUid, studentId));
      },

      async listForParent(parentUid) {
        return [...links.values()]
          .filter((link) => link.parentUid === parentUid)
          .sort((a, b) => a.studentId.localeCompare(b.studentId))
          .map(copy);
      },
    },

    studentCredentials: {
      async setPin(studentId, pinHash) {
        credentials.set(studentId, { pinHash, throttle: unthrottled });
      },

      async reserveAttempt(studentId, decide) {
        const credential = credentials.get(studentId);
        if (!credential) return null;
        const decision = decide(credential.throttle);
        if (!decision.allowed) return decision;
        credential.throttle = decision.next;
        return { allowed: true, pinHash: credential.pinHash };
      },

      async recordSuccess(studentId) {
        const credential = credentials.get(studentId);
        if (credential) credential.throttle = unthrottled;
      },
    },
  };
}
