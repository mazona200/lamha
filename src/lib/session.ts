import { SignJWT, jwtVerify } from "jose";

// Edge-safe session helpers (used by middleware and server code).

export const SESSION_COOKIE = "dbl_session";
const MAX_AGE_DAYS = 30;

export type Session = {
  userId: number;
  role: "admin" | "client";
  clientId: number | null;
  name: string;
};

function secretKey() {
  return new TextEncoder().encode(`session:${process.env.APP_SECRET ?? ""}`);
}

export async function signSession(s: Session) {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_DAYS}d`)
    .sign(secretKey());
}

export async function readSession(token: string | undefined): Promise<Session | null> {
  if (!token || !process.env.APP_SECRET) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return {
      userId: payload.userId as number,
      role: payload.role as Session["role"],
      clientId: (payload.clientId as number | null) ?? null,
      name: payload.name as string,
    };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE_DAYS * 24 * 60 * 60,
};
