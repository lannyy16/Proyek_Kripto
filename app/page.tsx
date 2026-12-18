"use client";
import { useCallback, useEffect, useState } from "react";
import CryptoInspectionPanel from "@/components/CryptoInspectionPanel";
import { card, input, btn, btn2, download } from "@/components/ui";
import { generateECDSAKeyPair } from "@/lib/crypto";
import { listKeys, publishKey, isShared, type Row } from "@/lib/directory";

type Keys = Awaited<ReturnType<typeof generateECDSAKeyPair>> & { owner_name: string; identity_info: string };

export default function Home() {
  const [name, setName] = useState("");
  const [identity, setIdentity] = useState("");
  const [keys, setKeys] = useState<Keys | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try { setRows(await listKeys()); }
    catch (e) { setMsg("Gagal memuat direktori: " + (e as Error).message); }
  }, []);

  useEffect(() => {
    listKeys().then(setRows).catch((e) => setMsg("Gagal memuat direktori: " + e.message));
  }, []);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !identity.trim()) return setMsg("Isi nama dan identitas.");
    setKeys({ ...(await generateECDSAKeyPair()), owner_name: name.trim(), identity_info: identity.trim() });
    setMsg("Pasangan kunci dibuat. Unduh kunci privat sebelum meninggalkan halaman.");
  }

  async function publish() {
    if (!keys) return;
    try {
      await publishKey({
        owner_name: keys.owner_name, identity_info: keys.identity_info,
        public_key_jwk: keys.publicKeyJwk, fingerprint: keys.fingerprint,
      });
      setMsg("Kunci publik dipublikasikan.");
      load();
    } catch (e) {
      setMsg("Gagal publikasi: " + (e as Error).message);
    }
  }

  const q = query.toLowerCase();
  const shown = rows.filter((r) => r.owner_name.toLowerCase().includes(q) || r.fingerprint.includes(q));
  const meta = keys && { owner_name: keys.owner_name, identity_info: keys.identity_info };

  return (
    <>
      <h1 className="text-2xl font-bold">Pembangkit kunci dan direktori publik</h1>
      <form onSubmit={generate} className={card}>
        <input className={input} placeholder="Nama pemilik" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className={input} placeholder="Identitas / email" value={identity} onChange={(e) => setIdentity(e.target.value)} required />
        <button className={btn}>Bangkitkan Pasangan Kunci ECDSA (P-256)</button>
      </form>
      {msg && <p role="status" className="text-sm text-blue-300">{msg}</p>}
      {keys && (
        <>
          <div className={card}>
            <p className="text-sm text-amber-300">Kunci privat hanya ada di browser ini dan hilang saat halaman dimuat ulang. Jangan bagikan berkasnya.</p>
            <div className="flex flex-wrap gap-2">
              <button className={btn} onClick={() => download("private-key.json", { ...keys.privateKeyJwk, ...meta })}>Unduh Kunci Privat (.json)</button>
              <button className={btn2} onClick={() => download("public-key.json", { ...keys.publicKeyJwk, ...meta })}>Unduh Kunci Publik (.json)</button>
              <button className={btn2} onClick={() => download("private-key.pem", keys.privatePem)}>Unduh Kunci Privat (.pem)</button>
              <button className={btn2} onClick={() => download("public-key.pem", keys.publicPem)}>Unduh Kunci Publik (.pem)</button>
              <button className={btn2} onClick={publish}>Publikasikan Kunci Publik ke Direktori</button>
            </div>
          </div>
          <CryptoInspectionPanel publicKeyJwk={keys.publicKeyJwk} fingerprint={keys.fingerprint} />
        </>
      )}
      <section className={card}>
        <h2 className="font-semibold">Direktori Kunci Publik</h2>
        {!isShared && <p className="text-xs text-amber-300">Mode lokal: direktori hanya tersimpan di browser ini. Untuk perangkat lain, gunakan unggah berkas kunci publik.</p>}
        <div className="flex gap-2">
          <input className={input} placeholder="Cari nama atau fingerprint" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className={btn2} onClick={load}>Refresh</button>
        </div>
        {shown.length === 0 && <p className="text-sm text-slate-400">Belum ada kunci yang cocok.</p>}
        {shown.map((r) => (
          <div key={r.id} className="border-t border-slate-800 pt-3 text-sm">
            <p className="font-medium">{r.owner_name} <span className="text-slate-400">({r.identity_info})</span></p>
            <p className="break-all font-mono text-xs text-slate-400">{r.fingerprint}</p>
            <button className="text-blue-300 underline" onClick={() => setOpen(open === r.id ? "" : r.id)}>Lihat koordinat Q(x, y)</button>
            {open === r.id && <pre className="whitespace-pre-wrap break-all text-xs text-emerald-300">{`x = ${r.public_key_jwk.x}\ny = ${r.public_key_jwk.y}`}</pre>}
          </div>
        ))}
      </section>
    </>
  );
}
