import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/AppShell";
import { getCurrentUser } from "@/lib/auth-session";

export const metadata: Metadata = {
  title: "PlanOS 项目驱动每日计划",
  description: "多用户项目管理、每日计划与时间回顾"
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <html lang="zh-CN">
      <body>{user && !user.mustChangePassword ? <AppShell user={user}>{children}</AppShell> : children}</body>
    </html>
  );
}
