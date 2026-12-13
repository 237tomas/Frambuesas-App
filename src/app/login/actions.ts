"use server";

import { redirect } from "next/navigation";
import { createAdminSession } from "@/lib/admin-auth";
import { verificarClaveAdmin } from "@/lib/verificar-clave-admin";

function getSafeNextPath(value: FormDataEntryValue | null): string {
  const nextPath = typeof value === "string" ? value : "/";

  return nextPath.startsWith("/") &&
    !nextPath.startsWith("//") &&
    !nextPath.includes("\\")
    ? nextPath
    : "/";
}

export async function iniciarSesion(formData: FormData) {
  const nextPath = getSafeNextPath(formData.get("next"));
  const loginUrl = new URL("/login", "http://localhost");
  loginUrl.searchParams.set("next", nextPath);

  const error = await verificarClaveAdmin(formData.get("password"));
  if (error) {
    loginUrl.searchParams.set("error", error);
    redirect(loginUrl.pathname + loginUrl.search);
  }

  await createAdminSession();
  redirect(nextPath);
}
