import { readFileSync } from "node:fs";
import path from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

import { emulatorProjectId } from "@/shared/config/server-env";

// Security rules are a critical boundary (ADR-006). These tests sign in as
// different users with the client SDK and check what each may do.

const student = "student-1";
const otherStudent = "student-2";
const parent = "parent-1";
const otherParent = "parent-2";

let env: RulesTestEnvironment;

type Role = "parent" | "student" | "admin";

const roleOf: Record<string, Role> = {
  [student]: "student",
  [otherStudent]: "student",
  [parent]: "parent",
  [otherParent]: "parent",
};

/** Client Firestore signed in as `uid`, with its role claim by default. */
function as(
  uid: string | null,
  role: Role | null = uid ? (roleOf[uid] ?? null) : null,
): Firestore {
  const context = uid
    ? env.authenticatedContext(uid, role ? { role } : {})
    : env.unauthenticatedContext();
  return context.firestore() as unknown as Firestore;
}

function link(parentUid: string, studentId: string) {
  return { parentUid, studentId, createdAt: new Date() };
}

beforeAll(async () => {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error("Run these tests with `npm run test:emulators`.");
  const [hostname = "127.0.0.1", port = "8080"] = host.split(":");

  env = await initializeTestEnvironment({
    projectId: emulatorProjectId,
    firestore: {
      host: hostname,
      port: Number(port),
      rules: readFileSync(
        path.resolve(__dirname, "../../firestore.rules"),
        "utf8",
      ),
    },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  // Seed data as the server would, bypassing the rules.
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const profile = (name: string) => ({
      username: name,
      displayName: name,
      yearGroup: 8,
      createdAt: new Date(),
    });
    await db.doc(`studentProfiles/${student}`).set(profile("alex"));
    await db.doc(`studentProfiles/${otherStudent}`).set(profile("sam"));
    await db.doc(`usernames/alex`).set({ studentId: student });
    await db
      .doc(`parentStudentLinks/${parent}_${student}`)
      .set(link(parent, student));
    await db
      .doc(`parentStudentLinks/${otherParent}_${otherStudent}`)
      .set(link(otherParent, otherStudent));
  });
});

describe("Firestore rules: student profiles", () => {
  it("lets a student read their own profile", async () => {
    await assertSucceeds(getDoc(doc(as(student), "studentProfiles", student)));
  });

  it("stops a student reading another student's profile", async () => {
    await assertFails(
      getDoc(doc(as(student), "studentProfiles", otherStudent)),
    );
  });

  it("lets a linked parent read the student's profile", async () => {
    await assertSucceeds(getDoc(doc(as(parent), "studentProfiles", student)));
  });

  it("stops a parent reading an unlinked student's profile", async () => {
    await assertFails(getDoc(doc(as(parent), "studentProfiles", otherStudent)));
  });

  it("does not trust a link whose fields disagree with its ID", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc(`parentStudentLinks/${otherParent}_${student}`)
        .set(link(parent, student));
    });

    await assertFails(getDoc(doc(as(otherParent), "studentProfiles", student)));
  });

  it("gives the admin no student profile or parent link (ADR-027)", async () => {
    const admin = as("admin-1", "admin");
    await assertFails(getDoc(doc(admin, "studentProfiles", student)));
    await assertFails(getDocs(collection(admin, "parentStudentLinks")));
  });

  it("denies signed-out users", async () => {
    await assertFails(getDoc(doc(as(null), "studentProfiles", student)));
  });

  it("never allows listing profiles", async () => {
    await assertFails(getDocs(collection(as(student), "studentProfiles")));
    await assertFails(getDocs(collection(as(parent), "studentProfiles")));
  });

  it("denies every client write, even to the user's own profile", async () => {
    const db = as(student);
    await assertFails(
      updateDoc(doc(db, "studentProfiles", student), { displayName: "x" }),
    );
    await assertFails(deleteDoc(doc(db, "studentProfiles", student)));
    await assertFails(
      setDoc(doc(as("new-student"), "studentProfiles", "new-student"), {
        username: "new",
      }),
    );
  });
});

describe("Firestore rules: roles", () => {
  it("requires the student role for a student's own profile", async () => {
    await assertFails(
      getDoc(doc(as(student, null), "studentProfiles", student)),
    );
    await assertFails(
      getDoc(doc(as(student, "parent"), "studentProfiles", student)),
    );
  });

  it("requires the parent role for linked access", async () => {
    await assertFails(
      getDoc(doc(as(parent, null), "studentProfiles", student)),
    );
    await assertFails(
      getDoc(doc(as(parent, "student"), "studentProfiles", student)),
    );
    await assertFails(
      getDocs(
        query(
          collection(as(parent, "student"), "parentStudentLinks"),
          where("parentUid", "==", parent),
        ),
      ),
    );
  });
});

describe("Firestore rules: parent-student links", () => {
  it("lets a parent read and query their own links", async () => {
    const db = as(parent);
    await assertSucceeds(
      getDoc(doc(db, "parentStudentLinks", `${parent}_${student}`)),
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(db, "parentStudentLinks"),
          where("parentUid", "==", parent),
        ),
      ),
    );
  });

  it("stops a parent reading or querying another parent's links", async () => {
    const db = as(parent);
    await assertFails(
      getDoc(doc(db, "parentStudentLinks", `${otherParent}_${otherStudent}`)),
    );
    await assertFails(getDocs(collection(db, "parentStudentLinks")));
    await assertFails(
      getDocs(
        query(
          collection(db, "parentStudentLinks"),
          where("parentUid", "==", otherParent),
        ),
      ),
    );
  });

  it("stops students reading links", async () => {
    await assertFails(
      getDoc(doc(as(student), "parentStudentLinks", `${parent}_${student}`)),
    );
  });

  it("stops anyone creating a link to claim a student", async () => {
    await assertFails(
      setDoc(
        doc(as(otherParent), "parentStudentLinks", `${otherParent}_${student}`),
        link(otherParent, student),
      ),
    );
  });
});

describe("Firestore rules: server-only and unknown data", () => {
  it("keeps usernames server-only", async () => {
    await assertFails(getDoc(doc(as(student), "usernames", "alex")));
    await assertFails(getDocs(collection(as(student), "usernames")));
    await assertFails(
      setDoc(doc(as(student), "usernames", "taken"), { studentId: student }),
    );
  });

  it("keeps PIN hashes and sign-in throttling server-only", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc(`studentCredentials/${student}`)
        .set({ pinHash: "scrypt$...", failedAttempts: 0 });
    });

    await assertFails(getDoc(doc(as(student), "studentCredentials", student)));
    await assertFails(getDoc(doc(as(parent), "studentCredentials", student)));
    await assertFails(
      setDoc(doc(as(student), "studentCredentials", student), {
        failedAttempts: 0,
      }),
    );
  });

  it("keeps exam schedules and exam settings server-only (ADR-017)", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc("examSchedules/exam-1")
        .set({
          studentId: student,
          subjectId: "mathematics",
          topicIds: ["algebra"],
          date: "2027-03-15",
          name: null,
        });
      await context
        .firestore()
        .doc(`examSettings/${student}`)
        .set({ studentId: student, studentMayEdit: true });
    });

    for (const user of [student, parent, null]) {
      await assertFails(getDoc(doc(as(user), "examSchedules", "exam-1")));
      await assertFails(getDocs(collection(as(user), "examSchedules")));
      await assertFails(getDoc(doc(as(user), "examSettings", student)));
    }
    await assertFails(
      setDoc(doc(as(student), "examSchedules", "exam-2"), {
        studentId: student,
      }),
    );
    await assertFails(
      setDoc(doc(as(parent), "examSettings", student), {
        studentMayEdit: true,
      }),
    );
  });

  it("keeps timed assessments server-only (ADR-018)", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc("assessments/assessment-1")
        .set({ studentId: student, kind: "topic_check", results: {} });
    });

    for (const user of [student, parent, null]) {
      await assertFails(getDoc(doc(as(user), "assessments", "assessment-1")));
      await assertFails(getDocs(collection(as(user), "assessments")));
    }
    await assertFails(
      setDoc(doc(as(student), "assessments", "assessment-2"), {
        studentId: student,
        results: {},
      }),
    );
  });

  it("keeps the AI tutor switch server-only (ADR-019)", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc(`aiTutorSettings/${student}`)
        .set({ studentId: student, tutorOn: false });
    });
    for (const user of [student, parent, null]) {
      await assertFails(getDoc(doc(as(user), "aiTutorSettings", student)));
    }
    await assertFails(
      setDoc(doc(as(student), "aiTutorSettings", student), {
        studentId: student,
        tutorOn: true,
      }),
    );
  });

  it("keeps parents' agreement to the terms server-only", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc(`termsAcceptances/${parent}`)
        .set({ parentUid: parent, version: "2026-12-23" });
    });
    for (const user of [student, parent, null]) {
      await assertFails(getDoc(doc(as(user), "termsAcceptances", parent)));
    }
    await assertFails(
      setDoc(doc(as(parent), "termsAcceptances", parent), {
        parentUid: parent,
        version: "2026-12-23",
      }),
    );
  });

  it("keeps daily AI usage counts server-only (ADR-019)", async () => {
    const id = `${student}_2026-12-14`;
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc(`aiUsage/${id}`)
        .set({ studentId: student, day: "2026-12-14", count: 1 });
    });
    for (const user of [student, parent, null]) {
      await assertFails(getDoc(doc(as(user), "aiUsage", id)));
      await assertFails(getDocs(collection(as(user), "aiUsage")));
    }
    await assertFails(
      setDoc(doc(as(student), "aiUsage", id), {
        studentId: student,
        count: 0,
      }),
    );
  });

  it("keeps per-client rate limit counters server-only", async () => {
    await assertFails(getDoc(doc(as(student), "rateLimits", "any")));
    await assertFails(
      setDoc(doc(as(parent), "rateLimits", "any"), { count: 0 }),
    );
  });

  it("keeps practice evidence server-only, even from the student", async () => {
    for (const name of ["practiceAttempts", "questionProgress"]) {
      const id = `${student}_ALG-004-Q001`;
      await env.withSecurityRulesDisabled(async (context) => {
        await context
          .firestore()
          .doc(`${name}/${id}`)
          .set({ studentId: student, attempts: 1 });
      });
      await assertFails(getDoc(doc(as(student), name, id)));
      await assertFails(getDoc(doc(as(parent), name, id)));
      await assertFails(
        setDoc(doc(as(student), name, id), {
          studentId: student,
          attempts: 99,
        }),
      );
    }
  });

  it("keeps imported curriculum and its archive server-only", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc("curriculum/lesson_ALG-004-L01/versions/1")
        .set({ version: 1 });
    });
    await assertFails(
      getDoc(doc(as(student), "curriculum", "lesson_ALG-004-L01")),
    );
    await assertFails(
      getDoc(doc(as(parent), "curriculum/lesson_ALG-004-L01/versions", "1")),
    );
    await assertFails(
      setDoc(doc(as(parent), "curriculum", "lesson_ALG-004-L01"), {
        version: 99,
      }),
    );
  });

  it("denies collections without rules", async () => {
    await assertFails(getDoc(doc(as(student), "anything", "x")));
    await assertFails(setDoc(doc(as(student), "anything", "x"), { a: 1 }));
  });
});
