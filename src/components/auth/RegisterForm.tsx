"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Loader2, Mail, UserRound, UserRoundPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";

const inputClassName =
  "h-10 w-full rounded-md border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-950 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500";

export function RegisterForm({ inviteToken, email }: { inviteToken: string; email: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }

    setLoading(true);
    setError(null);
    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ inviteToken, email, name, password })
    });
    const result = await response.json();

    if (!response.ok) {
      setError(result.error || "注册失败");
      setLoading(false);
      return;
    }

    router.push("/login");
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">受邀邮箱</span>
        <span className="relative block">
          <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input type="email" value={email} disabled className={inputClassName} />
        </span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">姓名</span>
        <span className="relative block">
          <UserRound className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={80}
            className={inputClassName}
            placeholder="你的显示名称"
          />
        </span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">密码</span>
        <span className="relative block">
          <KeyRound className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={10}
            className={inputClassName}
            placeholder="至少 10 位"
          />
        </span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">确认密码</span>
        <span className="relative block">
          <KeyRound className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            minLength={10}
            className={inputClassName}
            placeholder="再次输入密码"
          />
        </span>
      </label>
      {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      <Button type="submit" className="w-full" size="lg" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserRoundPlus className="h-4 w-4" />}
        创建账号
      </Button>
    </form>
  );
}
