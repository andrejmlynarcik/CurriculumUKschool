import type { Metadata } from "next";

export const metadata: Metadata = { title: "Student area" };

export default function StudentAreaPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Student area</h1>
      <p className="max-w-prose text-lg">
        Sign-in and the student dashboard arrive in a later step of the project
        foundation.
      </p>
    </>
  );
}
