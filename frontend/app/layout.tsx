import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: { default: "LearnLive | Live online learning", template: "%s | LearnLive" },
 description: "Discover live online learning led by people who know their subject. Learn, teach and grow with LearnLive.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
 return <html lang="en"><body>{children}</body></html>;
}
