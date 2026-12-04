import type { Metadata } from "next";

export const metadata: Metadata = { title: "Parent area" };

export default function ParentAreaPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Parent area</h1>
      <p className="max-w-prose text-lg">
        Sign-in and the parent dashboard arrive in a later step of the project
        foundation.
      </p>
    </>
  );
}
