import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Year 8 Learning Adventure",
  description: "Curriculum-aligned learning for Year 8 students in England.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
