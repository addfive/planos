"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Loader2, LogIn, Mail } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { authClient } from "@/lib/auth-client";

const inputClassName =
  "h-10 w-full rounded-md border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-950 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

export function LoginForm({ nextPath = "/" }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const result = await authClient.signIn.email({
      email,
      password,
      rememberMe: true
    });

    if (result.error) {
      setError(result.error.message || "邮箱或密码错误");
      setLoading(false);
      return;
    }

    router.push(nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/");
    router.refresh();
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">邮箱</span>
        <span className="relative block">
          <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClassName}
            placeholder="name@example.com"
          />
        </span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">密码</span>
        <span className="relative block">
          <KeyRound className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClassName}
            placeholder="输入密码"
          />
        </span>
      </label>
      {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      <Button type="submit" className="w-full" size="lg" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
        登录
      </Button>
      <p className="text-center text-xs text-slate-500">账号仅通过管理员邀请创建。</p>
    </form>
  );
}
