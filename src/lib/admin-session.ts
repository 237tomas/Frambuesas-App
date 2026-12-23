import { SignJWT, jwtVerify } from "jose";

export const ADMIN_SESSION_COOKIE = "frambuesas_admin_session";
export const ADMIN_SESSION_DAYS = 90;
export const ADMIN_SESSION_SECONDS = ADMIN_SESSION_DAYS * 24 * 60 * 60;
const SESSION_ISSUER = "frambuesas-app-nube";
const SESSION_AUDIENCE = "admin";

export function hasUsableAdminPassword(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 11);
}

function hasUsableSessionSecret(): boolean {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return Boolean(secret && secret.length >= 32);
}

export function isAdminAuthConfigured(): boolean {
  return hasUsableAdminPassword() && hasUsableSessionSecret();
}

function getSessionKey(): Uint8Array | null {
  if (!isAdminAuthConfigured()) {
    return null;
  }

  // Rotar cualquiera de las dos credenciales revoca las sesiones recordadas.
  const credentials = [process.env.ADMIN_SESSION_SECRET, process.env.ADMIN_PASSWORD];
  return new TextEncoder().encode(JSON.stringify(credentials));
}

export async function createAdminSessionToken(): Promise<string> {
  const key = getSessionKey();

  if (!key) {
    throw new Error("Credenciales de administrador sin configurar.");
  }

  return new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("admin")
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_SECONDS}s`)
    .sign(key);
}

export async function hasValidAdminSession(token: string | undefined): Promise<boolean> {
  const key = getSessionKey();

  if (!token || !key) {
    return false;
  }

  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
    });

    return payload.sub === "admin" && payload.role === "admin";
  } catch {
    return false;
  }
}
