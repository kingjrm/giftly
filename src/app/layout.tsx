import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Merrymaker — Secret Santa Made Simple",
  description: "A cheerful, private, no-fuss Secret Santa gift exchange.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-snow text-stone-800 font-sans antialiased selection:bg-holly/15 selection:text-holly-dark">
        {children}
      </body>
    </html>
  );
}
