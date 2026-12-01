import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Newsroom Editorial Workflow",
  description: "Internal editorial workflow for newsroom sections and articles",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="topbar-brand">
            Newsroom Desk
          </Link>
          <nav className="topbar-links">
            <Link href="/">Dashboard</Link>
            <Link href="/sections">Sections</Link>
            <Link href="/articles">Articles</Link>
            <Link href="/alerts">Alerts</Link>
          </nav>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
