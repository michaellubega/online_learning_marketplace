import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: { default: "LiveLearn | Live online learning", template: "%s | LiveLearn" },
 description: "Discover live online learning led by people who know their subject. Learn, teach and grow with LiveLearn.",
};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>;}
