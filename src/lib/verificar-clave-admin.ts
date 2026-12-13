import "server-only";
import { headers } from "next/headers";
import {
  isAdminAuthConfigured,
  matchesAdminPassword,
} from "@/lib/admin-auth";
import {
  clearLoginRateLimit,
  isLoginBlocked,
  registerFailedLogin,
} from "@/lib/login-rate-limit";

async function getClientKey(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");

  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export async function verificarClaveAdmin(password: unknown) {
  if (!isAdminAuthConfigured()) return "configuracion";

  const clientKey = await getClientKey();
  if (isLoginBlocked(clientKey)) return "bloqueo";

  if (typeof password !== "string" || !matchesAdminPassword(password)) {
    registerFailedLogin(clientKey);
    return "credenciales";
  }

  clearLoginRateLimit(clientKey);
  return null;
}
