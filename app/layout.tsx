import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

export const metadata: Metadata = {
  title: "MLB Cycle",
  description: "A daily baseball game. Pick a hitter for the single, double, triple and home run, then score points from the real box scores.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser().catch(() => null);
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>
        <nav className="nav" aria-label="Main">
          <Link href="/" className="brand">MLB <span>Cycle</span></Link>
          <div className="links">
            <Link href="/">Today</Link>
            <Link href="/practice">Practice</Link>
            <Link href="/leaderboard">Leaderboard</Link>
            <Link href="/how-to-play">How to play</Link>
            {user ? (
              <>
                <span className="who" title={user.display}>{user.display}</span>
                <LogoutButton />
              </>
            ) : (
              <Link href="/login">Sign in</Link>
            )}
          </div>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
