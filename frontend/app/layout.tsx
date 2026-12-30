import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { FULL_TITLE, PROJECT } from "@/lib/project";
import "./globals.css";

const description =
  "See where and when clinic patients wait too long, why it happens, and what one change would do. Built on synthetic data.";

export const metadata: Metadata = {
  title: FULL_TITLE,
  description,
  authors: [{ name: PROJECT.developer, url: `https://github.com/${PROJECT.github}` }],
  openGraph: { title: FULL_TITLE, description, type: "website" },
};
export const viewport: Viewport = { themeColor: "#0f3a36" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
