import { isDemo } from "@/lib/demo";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { ADMIN_SESSION_DAYS } from "@/lib/admin-session";
import { iniciarSesion } from "./actions";
import { CampoContrasena } from "./campo-contrasena";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    next?: string;
  }>;
};

function getSafeNextPath(value: string | undefined): string {
  return value?.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
    ? value
    : "/";
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  if (await isAdminAuthenticated()) {
    redirect("/");
  }

  const { error, next } = await searchParams;
  const nextPath = getSafeNextPath(next);
  const errorMessage =
    error === "configuracion"
      ? "La protección de administrador aún no está configurada."
      : error === "credenciales"
        ? "La contraseña no es correcta."
        : error === "bloqueo"
          ? "Demasiados intentos fallidos. Espera unos minutos e inténtalo de nuevo."
          : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-zinc-50 via-white to-zinc-100 px-4 py-10">
      <main className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-6 shadow-xl shadow-zinc-200/70 sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-zinc-500">
          TuttifrutApp{isDemo && " · Demo"}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900">
          Acceso administrador
        </h1>
        <p className="mt-3 text-sm text-zinc-600">
          Recordaremos este navegador durante {ADMIN_SESSION_DAYS} días.
          Si compartes el dispositivo, cierra sesión al terminar.
        </p>

        {errorMessage ? (
          <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {errorMessage}
          </p>
        ) : null}

        <form action={iniciarSesion} className="mt-6 grid gap-5">
          <input type="hidden" name="next" value={nextPath} />
          <CampoContrasena />
          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center rounded-full bg-rose-600 px-6 text-sm font-semibold text-white transition hover:bg-rose-700"
          >
            Ingresar
          </button>
        </form>
      </main>
    </div>
  );
}
