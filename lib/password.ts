// Hash & verifikasi password dengan bcryptjs (kompatibel bcrypt). Tanpa dependensi Next/DB.

import bcrypt from "bcryptjs";
import { AUTH_CONFIG } from "./config";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, AUTH_CONFIG.bcryptRounds);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}
