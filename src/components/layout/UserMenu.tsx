"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, KeyRound, LogOut, ShieldCheck, UserRound } from "lucide-react";
import type { CurrentUser } from "@/lib/auth-session";
import { authClient } from "@/lib/auth-client";

export function UserMenu({ user }: { user: CurrentUser }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
        aria-expanded={open}
      >
        <UserRound className="h-4 w-4" />
        <span className="max-w-32 truncate">{user.name}</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>

      {open ? (
        <div className="absolute right-0 top-11 w-64 rounded-md border border-slate-200 bg-white p-2 shadow-lg">
          <div className="border-b border-slate-100 px-2 py-2">
            <div className="truncate text-sm font-semibold text-slate-950">{user.name}</div>
            <div className="mt-0.5 truncate text-xs text-slate-500">{user.email}</div>
          </div>
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="mt-1 flex h-9 items-center gap-2 rounded px-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <UserRound className="h-4 w-4" />
            账号与时区
          </Link>
          <Link
            href="/account/change-password"
            onClick={() => setOpen(false)}
            className="flex h-9 items-center gap-2 rounded px-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <KeyRound className="h-4 w-4" />
            修改密码
          </Link>
          {user.role === "admin" ? (
            <Link
              href="/admin/users"
              onClick={() => setOpen(false)}
              className="flex h-9 items-center gap-2 rounded px-2 text-sm text-slate-700 hover:bg-slate-50"
            >
              <ShieldCheck className="h-4 w-4" />
              账号管理
            </Link>
          ) : null}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex h-9 w-full items-center gap-2 rounded px-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? "正在退出..." : "退出登录"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
