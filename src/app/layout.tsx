import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Newsroom Editorial Workflow",
  description: "Internal editorial workflow for newsroom sections and articles",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="topbar-left">
            <Link href="/" className="topbar-brand">
              Newsroom Desk
            </Link>
            {user && (
              <nav className="topbar-links">
                <Link href="/">Dashboard</Link>
                <Link href="/sections">Sections</Link>
                <Link href="/articles">Articles</Link>
                <Link href="/my-articles">My Articles</Link>
                <Link href="/alerts">Alerts</Link>
              </nav>
            )}
          </div>
          <div className="topbar-right">
            {user ? (
              <>
                <span className="muted">
                  {user.name}{" "}
                  <span className="badge">{user.role.toLowerCase()}</span>
                </span>
                <LogoutButton />
              </>
            ) : (
              <Link href="/login">Sign in</Link>
            )}
          </div>
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
