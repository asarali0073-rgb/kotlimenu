import { jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const COOKIE = 'kotlimenu_session';

// The JWT is issued by auth-service (shared JWT_SECRET). The web app only reads it.
export async function getSession() {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET || 'dev-secret-change-me'));
    return payload;
  } catch {
    return null;
  }
}
