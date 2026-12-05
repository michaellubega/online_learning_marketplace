import type { Metadata } from "next";
import "./globals.css";
import SessionActivity from "@/components/session-activity";

export const metadata: Metadata = {
 title: { default: "LiveLearn | Live online learning", template: "%s | LiveLearn" },
 description: "Discover live online learning led by people who know their subject. Learn, teach and grow with LiveLearn.",
};

export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){
 return <html lang="en"><body><SessionActivity/>{children}</body></html>;
}
