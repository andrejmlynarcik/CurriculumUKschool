import {
  AuthError,
  type AuthGateway,
  type Role,
  type SessionUser,
  type VerifiedIdToken,
} from "./session";

interface FakeAccount {
  role?: Role;
  signInProvider: string;
  authTime: Date;
  email?: string;
  /** Confirmed unless a test says otherwise. */
  emailVerified?: boolean;
  revoked?: boolean;
}

/**
 * In-memory AuthGateway for unit tests. ID tokens are the account UID;
 * session cookies are "session:<uid>".
 */
export class InMemoryAuthGateway implements AuthGateway {
  readonly accounts = new Map<string, FakeAccount>();

  addAccount(uid: string, account: FakeAccount) {
    this.accounts.set(uid, account);
  }

  async verifyIdToken(idToken: string): Promise<VerifiedIdToken> {
    const account = this.accounts.get(idToken);
    if (!account || account.revoked) throw new Error("invalid token");
    return {
      uid: idToken,
      role: account.role,
      signInProvider: account.signInProvider,
      authTime: account.authTime,
      ...(account.email ? { email: account.email } : {}),
      emailVerified: account.emailVerified ?? true,
    };
  }

  async setRole(uid: string, role: Role) {
    const account = this.accounts.get(uid);
    if (!account) throw new Error("no such user");
    account.role = role;
  }

  async createSessionCookie(idToken: string) {
    await this.verifyIdToken(idToken);
    return `session:${idToken}`;
  }

  async verifySessionCookie(
    cookie: string,
    { checkRevoked = true }: { checkRevoked?: boolean } = {},
  ): Promise<SessionUser | null> {
    const uid = cookie.startsWith("session:") ? cookie.slice(8) : "";
    const account = this.accounts.get(uid);
    if (!account || !account.role) return null;
    if (checkRevoked && account.revoked) return null;
    return { uid, role: account.role };
  }

  async ensureRole(uid: string, role: Role) {
    const account = this.accounts.get(uid);
    if (!account) {
      this.accounts.set(uid, {
        role,
        signInProvider: "custom",
        authTime: new Date(),
      });
      return;
    }
    if (account.role && account.role !== role) {
      throw new AuthError("role_conflict");
    }
    account.role = role;
  }

  async getAccount(uid: string) {
    const account = this.accounts.get(uid);
    return account
      ? {
          email: account.email,
          emailVerified: account.emailVerified ?? true,
          createdAt: account.authTime,
        }
      : null;
  }

  async listEmailAccounts() {
    return [...this.accounts]
      .filter(([, account]) => account.email)
      .map(([uid, account]) => ({
        uid,
        role: account.role,
        lastActiveAt: account.authTime,
      }));
  }

  async createCustomToken(uid: string) {
    return `custom:${uid}`;
  }

  async deleteUser(uid: string) {
    this.accounts.delete(uid);
  }

  async revokeSessions(uid: string) {
    const account = this.accounts.get(uid);
    if (account) account.revoked = true;
  }
}
