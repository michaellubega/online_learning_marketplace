import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: { default: "Online Learning Marketplace | Live online learning", template: "%s | Online Learning Marketplace" },
 description: "Discover live online learning led by people who know their subject. Learn, teach and grow with the Online Learning Marketplace.",
};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>;}
