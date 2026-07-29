import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  mustChangePassword: boolean;
  timezone: string;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({
    headers: await headers()
  });
  if (!session?.user) return null;

  const user = session.user as typeof session.user & {
    role?: string | null;
    banned?: boolean | null;
    mustChangePassword?: boolean | null;
    timezone?: string | null;
  };

  if (user.banned) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || "user",
    banned: Boolean(user.banned),
    mustChangePassword: Boolean(user.mustChangePassword),
    timezone: user.timezone || "Asia/Shanghai"
  };
}

export async function getCurrentBusinessUser() {
  const user = await getCurrentUser();
  return user?.mustChangePassword ? null : user;
}

export async function requirePageUser(options: { allowPasswordChange?: boolean } = {}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword && !options.allowPasswordChange) redirect("/account/change-password");
  return user;
}

export async function requireAdminUser() {
  const user = await requirePageUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

export function unauthorizedResponse() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbiddenResponse() {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}
