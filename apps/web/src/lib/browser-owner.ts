import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

const cookieName = "crypt-browser";

export async function browserOwner(create = false) {
  const jar = await cookies();
  const stored = jar.get(cookieName)?.value;
  if (stored && /^[0-9a-f-]{36}$/.test(stored)) return stored;
  if (!create) return undefined;

  const owner = randomUUID();
  jar.set(cookieName, owner, {
    httpOnly: true,
    secure: process.env.CRYPT_SECURE_COOKIES === "true",
    sameSite: "lax",
    path: "/",
    maxAge: 31536000,
  });
  return owner;
}
