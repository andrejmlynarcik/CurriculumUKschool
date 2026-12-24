/**
 * Shown at the top of each privacy notice until the product owner signs
 * off the privacy review (docs/PRIVACY_REVIEW.md section 9). Remove it
 * only with that sign-off.
 */
export function DraftNotice() {
  return (
    <p
      role="note"
      className="max-w-prose rounded-2xl border border-amber-300 bg-amber-50 p-4 font-medium text-amber-900"
    >
      Not in use yet: Year 8 Learning Adventure is not yet open to real
      students.
    </p>
  );
}
