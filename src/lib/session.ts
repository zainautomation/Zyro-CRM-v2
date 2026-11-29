import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./prisma";

const secret = new TextEncoder().encode(process.env.SESSION_SECRET ?? "development-only-secret");

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("8h").sign(secret);
  const cookieStore = await cookies();
  cookieStore.set("crm_session", token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 28800 });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete("crm_session");
}

export async function getSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get("crm_session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub) return null;
    return prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true, teams: true, workspace: true },
    });
  } catch {
    return null;
  }
}
