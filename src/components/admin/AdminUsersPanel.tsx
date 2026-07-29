"use client";

import { useState } from "react";
import { Ban, CheckCircle2, Clipboard, KeyRound, Loader2, RefreshCcw, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  mustChangePassword: boolean;
  timezone: string;
  createdAt: string;
  _count: { sessions: number };
};

type Invitation = {
  id: string;
  email: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
};

export function AdminUsersPanel({
  currentUserId,
  initialUsers,
  initialInvitations
}: {
  currentUserId: string;
  initialUsers: AdminUser[];
  initialInvitations: Invitation[];
}) {
  const [users, setUsers] = useState(initialUsers);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshData() {
    const [usersResponse, invitationsResponse] = await Promise.all([
      fetch("/api/admin/users"),
      fetch("/api/admin/invitations")
    ]);
    if (usersResponse.ok) setUsers(await usersResponse.json());
    if (invitationsResponse.ok) setInvitations(await invitationsResponse.json());
  }

  async function createInvitation() {
    setBusy("invite");
    setError(null);
    setMessage(null);
    const response = await fetch("/api/admin/invitations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email })
    });
    const result = await response.json();
    setBusy(null);
    if (!response.ok) {
      setError(result.error || "邀请创建失败");
      return;
    }
    setInviteUrl(result.inviteUrl);
    setEmail("");
    setMessage("邀请链接已生成，链接只在本次创建后展示。");
    await refreshData();
  }

  async function userAction(userId: string, action: "status" | "revoke" | "password", disabled?: boolean) {
    setBusy(`${userId}:${action}`);
    setError(null);
    setMessage(null);
    setTemporaryPassword(null);
    const path =
      action === "status"
        ? `/api/admin/users/${userId}/status`
        : action === "revoke"
          ? `/api/admin/users/${userId}/revoke-sessions`
          : `/api/admin/users/${userId}/temporary-password`;
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: action === "status" ? JSON.stringify({ disabled }) : undefined
    });
    const result = await response.json();
    setBusy(null);
    if (!response.ok) {
      setError(result.error || "操作失败");
      return;
    }
    if (result.temporaryPassword) {
      setTemporaryPassword(result.temporaryPassword);
      setMessage("临时密码已生成并撤销该用户的全部会话。");
    } else {
      setMessage("账号状态已更新。");
    }
    await refreshData();
  }

  async function copyText(value: string) {
    await navigator.clipboard.writeText(value);
    setMessage("已复制到剪贴板。");
  }

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-950">创建邀请</h2>
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="受邀用户邮箱"
            className="h-9 flex-1 rounded-md border border-slate-200 px-3 text-sm outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
          />
          <Button type="button" onClick={createInvitation} disabled={!email || busy === "invite"}>
            {busy === "invite" ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            生成邀请
          </Button>
        </div>
        {inviteUrl ? (
          <div className="mx-4 mb-4 flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 p-3">
            <code className="min-w-0 flex-1 break-all text-xs text-blue-900">{inviteUrl}</code>
            <button type="button" onClick={() => copyText(inviteUrl)} title="复制邀请链接" className="p-2 text-blue-700">
              <Clipboard className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </section>

      {temporaryPassword ? (
        <section className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-3">
          <code className="min-w-0 flex-1 break-all text-sm font-semibold text-amber-900">{temporaryPassword}</code>
          <button type="button" onClick={() => copyText(temporaryPassword)} title="复制临时密码" className="p-2 text-amber-700">
            <Clipboard className="h-4 w-4" />
          </button>
        </section>
      ) : null}

      {message ? (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {message}
        </div>
      ) : null}
      {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <section className="overflow-x-auto rounded-md border border-slate-200 bg-white">
        <div className="grid min-w-[760px] grid-cols-[minmax(0,1fr)_110px_120px_290px] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-500">
          <span>用户</span>
          <span>角色</span>
          <span>状态</span>
          <span>操作</span>
        </div>
        {users.map((user) => (
          <div
            key={user.id}
            className="grid min-w-[760px] grid-cols-[minmax(0,1fr)_110px_120px_290px] items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-950">{user.name}</div>
              <div className="truncate text-xs text-slate-500">{user.email}</div>
            </div>
            <div className="text-xs text-slate-600">{user.role === "admin" ? "管理员" : "用户"}</div>
            <div className="text-xs">
              <span className={user.banned ? "text-red-600" : "text-emerald-700"}>{user.banned ? "已禁用" : "正常"}</span>
              <div className="mt-1 text-slate-400">{user._count.sessions} 个会话</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={user.id === currentUserId || Boolean(busy)}
                onClick={() => userAction(user.id, "status", !user.banned)}
              >
                {busy === `${user.id}:status` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                {user.banned ? "启用" : "禁用"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={Boolean(busy)}
                onClick={() => userAction(user.id, "revoke")}
              >
                <RefreshCcw className="h-3.5 w-3.5" />
                撤销会话
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={Boolean(busy)}
                onClick={() => userAction(user.id, "password")}
              >
                <KeyRound className="h-3.5 w-3.5" />
                临时密码
              </Button>
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-md border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-950">最近邀请</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {invitations.slice(0, 10).map((invitation) => (
            <div key={invitation.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <span className="truncate text-slate-700">{invitation.email}</span>
              <span className="shrink-0 text-xs text-slate-500">
                {invitation.usedAt ? "已使用" : new Date(invitation.expiresAt) > new Date() ? "待注册" : "已过期"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
