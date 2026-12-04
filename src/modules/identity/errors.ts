/** The requested username belongs to another student. */
export class UsernameTakenError extends Error {
  override readonly name = "UsernameTakenError";

  constructor() {
    super("That username is already taken.");
  }
}
