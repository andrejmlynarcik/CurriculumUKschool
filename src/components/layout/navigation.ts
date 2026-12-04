export interface NavItem {
  href: string;
  label: string;
}

/** Top-level navigation. Protected areas get access checks in M1 task 14. */
export const mainNavItems: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/student", label: "Student area" },
  { href: "/parent", label: "Parent area" },
];

/** True when `pathname` is the item's page or a page inside it. */
export function isActivePath(itemHref: string, pathname: string): boolean {
  if (itemHref === "/") return pathname === "/";
  return pathname === itemHref || pathname.startsWith(`${itemHref}/`);
}
