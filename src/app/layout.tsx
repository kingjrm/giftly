import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Merrymaker — Christmas Gift Exchange",
  description: "A thoughtful, private way to organize your Christmas gift exchange.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
