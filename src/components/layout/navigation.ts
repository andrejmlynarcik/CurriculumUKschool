export interface NavItem {
  href: string;
  label: string;
  /** Current only on this page, not on the pages inside it. */
  exact?: boolean;
}

/** The menu outside the student area. The server checks who may enter. */
export const mainNavItems: readonly NavItem[] = [
  { href: "/", label: "Home", exact: true },
  { href: "/student", label: "Student area" },
  { href: "/parent", label: "Parent area" },
];

/** The menu inside the student area. */
export const studentNavItems: readonly NavItem[] = [
  { href: "/student", label: "Home", exact: true },
  { href: "/student/learn", label: "Learn" },
  { href: "/student/progress", label: "Progress" },
  { href: "/student/me", label: "Me" },
];

/** True when `pathname` is the item's page or a page inside it. */
export function isActivePath(item: NavItem, pathname: string): boolean {
  if (pathname === item.href) return true;
  return !item.exact && pathname.startsWith(`${item.href}/`);
}

/** Pages only a signed-in student can open. */
export function inStudentArea(pathname: string): boolean {
  return (
    (pathname === "/student" || pathname.startsWith("/student/")) &&
    pathname !== "/student/sign-in"
  );
}

/** Answering questions: on a phone the menu makes way for the answer. */
export function isQuestionPage(pathname: string): boolean {
  return (
    pathname.endsWith("/practice") ||
    pathname.startsWith("/student/assessments/")
  );
}
