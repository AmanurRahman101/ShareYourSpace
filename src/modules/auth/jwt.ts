import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "sys_session";

export interface SessionPayload {
  sub: string;
  role: string;
  tokenVersion: number;
}

export class AuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthConfigError";
  }
}

const DEV_FALLBACK_SECRET = "shareyourspace-bd-dev-secret-2026-x9k2";

export function getSessionSecret(): Uint8Array {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) {
    return new TextEncoder().encode(configured);
  }
  if (process.env.NODE_ENV === "production") {
    throw new AuthConfigError(
      "AUTH_SECRET environment variable is required in production."
    );
  }
  return new TextEncoder().encode(DEV_FALLBACK_SECRET);
}

export async function signSessionJwt(payload: SessionPayload): Promise<string> {
  const secret = getSessionSecret();
  return new SignJWT({
    sub: payload.sub,
    role: payload.role,
    tokenVersion: payload.tokenVersion,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secret);
}

export async function verifySessionJwt(
  token: string
): Promise<SessionPayload | null> {
  const secret = getSessionSecret();
  try {
    const { payload } = await jwtVerify(token, secret);
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.role !== "string" ||
      !payload.role ||
      typeof payload.tokenVersion !== "number" ||
      !Number.isFinite(payload.tokenVersion)
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role,
      tokenVersion: payload.tokenVersion,
    };
  } catch {
    return null;
  }
}
