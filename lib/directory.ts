// Direktori kunci publik: memakai Supabase jika env diisi, jika tidak memakai localStorage browser.
import { createClient } from "@supabase/supabase-js";

export type Row = { id: string; owner_name: string; identity_info: string; public_key_jwk: JsonWebKey; fingerprint: string; created_at: string };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = url && anon ? createClient(url, anon) : null;
export const isShared = db !== null;

const KEY = "ttd-public-keys";
const readLocal = (): Row[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
};

export async function listKeys(): Promise<Row[]> {
  if (!db) return readLocal();
  const { data, error } = await db.from("public_keys").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data as Row[];
}

export async function publishKey(row: Omit<Row, "id" | "created_at">) {
  if (!db) {
    const rows = readLocal();
    if (rows.some((r) => r.fingerprint === row.fingerprint)) throw new Error("Kunci sudah ada di direktori.");
    localStorage.setItem(KEY, JSON.stringify([{ ...row, id: crypto.randomUUID(), created_at: new Date().toISOString() }, ...rows]));
    return;
  }
  const { error } = await db.from("public_keys").insert(row);
  if (error) throw new Error(error.message);
}
