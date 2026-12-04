import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Online Learning Marketplace", description: "Discover live classes and learn from verified lecturers." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
