"use client";
import { useEffect, useState } from "react";
import CryptoInspectionPanel from "@/components/CryptoInspectionPanel";
import { card, input, btn, btn2, FileInput } from "@/components/ui";
import { verifyDocument, toPublicJwk, computeFingerprint } from "@/lib/crypto";
import { supabase } from "@/lib/supabase";

type SigFile = {
  algorithm: string; documentName: string; documentSize: number; timestamp: string;
  signer: { name: string; identity: string; publicKeyFingerprint: string };
  signature: { r: string; s: string }; referenceDigestHex: string;
};
type Row = { id: string; owner_name: string; fingerprint: string; public_key_jwk: JsonWebKey };
type Result = Awaited<ReturnType<typeof verifyDocument>> & { jwk: JsonWebKey; fingerprint: string };

export default function VerifyPage() {
  const [doc, setDoc] = useState<File | null>(null);
  const [sig, setSig] = useState<SigFile | null>(null);
  const [tab, setTab] = useState<"dir" | "file">("dir");
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState("");
  const [uploaded, setUploaded] = useState<JsonWebKey | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("public_keys").select("*").order("created_at", { ascending: false }).then(({ data, error }) => {
      if (error) setError("Direktori tidak dapat dimuat: " + error.message);
      else setRows(data as Row[]);
    });
  }, []);

  // Kunci publik selalu berasal dari pilihan Bob, bukan dari isi .sig.json
  const jwk = tab === "dir" ? rows.find((r) => r.id === selected)?.public_key_jwk : uploaded;
  const reset = () => { setResult(null); setError(""); };

  async function loadSig(f: File | null) {
    reset(); setSig(null);
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.algorithm !== "ECDSA-P256-SHA256" || !j.signature?.r || !j.signature?.s || !j.signer) throw new Error();
      setSig(j);
    } catch { setError("Berkas .sig.json tidak valid."); }
  }

  async function loadPub(f: File | null) {
    reset(); setUploaded(null);
    if (!f) return;
    try { setUploaded(toPublicJwk(JSON.parse(await f.text()))); }
    catch { setError("Berkas kunci publik tidak valid."); }
  }

  async function verify() {
    if (!doc || !sig || !jwk) return;
    try {
      reset();
      const out = await verifyDocument(await doc.arrayBuffer(), sig.signature.r, sig.signature.s, jwk);
      setResult({ ...out, jwk, fingerprint: await computeFingerprint(jwk) });
    } catch (e) { setError("Verifikasi gagal diproses: " + (e as Error).message); }
  }

  const sameDigest = result && sig && result.recomputedDigestHex === sig.referenceDigestHex;

  return (
    <>
      <h1 className="text-2xl font-bold">Verifikasi dokumen (Bob)</h1>
      <div className={card}>
        <FileInput label="1. Dokumen yang diterima" onFile={(f) => { setDoc(f); reset(); }} />
        <FileInput label="2. Berkas tanda tangan (.sig.json)" accept=".json" onFile={loadSig} />
        {sig && (
          <p className="break-all rounded bg-slate-950 p-3 text-sm">
            {sig.signer.name} ({sig.signer.identity})<br />
            {sig.documentName}, {sig.documentSize} byte<br />
            {new Date(sig.timestamp).toLocaleString("id-ID")}<br />
            <span className="text-xs text-slate-400">Metadata ini tidak ikut ditandatangani, jadi hanya informasi.</span>
          </p>
        )}
        <p className="text-sm">3. Kunci publik pengirim</p>
        <div className="flex flex-wrap gap-2">
          {(["dir", "file"] as const).map((t) => (
            <button key={t} className={t === tab ? btn : btn2} onClick={() => { setTab(t); setUploaded(null); reset(); }}>
              {t === "dir" ? "Pilih dari Direktori Publik" : "Unggah File Kunci Publik"}
            </button>
          ))}
        </div>
        {tab === "dir" ? (
          <select className={input} value={selected} onChange={(e) => { setSelected(e.target.value); reset(); }}>
            <option value="">Pilih pengirim</option>
            {rows.map((r) => <option key={r.id} value={r.id}>{r.owner_name} ({r.fingerprint.slice(0, 16)}…)</option>)}
          </select>
        ) : <FileInput label="Kunci publik (.json)" accept=".json" onFile={loadPub} />}
        <button className={btn} disabled={!doc || !sig || !jwk} onClick={verify}>Verifikasi Keaslian Dokumen</button>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      </div>
      {result && sig && (
        <>
          <div role="status" className={`rounded-xl p-5 text-lg font-bold ${result.valid ? "bg-emerald-600" : "bg-red-600"}`}>
            {result.valid ? "VALID: Dokumen Asli & Utuh" : "TIDAK VALID: Dokumen Telah Dimodifikasi / Tanda Tangan Palsu"}
          </div>
          {result.fingerprint !== sig.signer.publicKeyFingerprint && (
            <p className="text-sm text-amber-300">Fingerprint kunci yang dipilih berbeda dengan yang tercantum di berkas tanda tangan.</p>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {[["Hash dihitung ulang (e')", result.recomputedDigestHex], ["Hash referensi pada .sig.json", sig.referenceDigestHex]].map(([label, value]) => (
              <div key={label} className={card}>
                <h2 className="text-sm font-semibold">{label}</h2>
                <code className={`block break-all text-xs ${sameDigest ? "text-emerald-300" : "text-red-300"}`}>{value}</code>
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-300">{sameDigest ? "Kedua hash sama." : "Kedua hash berbeda: isi dokumen tidak sama dengan saat ditandatangani (atau hash referensi diubah)."}</p>
          <CryptoInspectionPanel
            digest={{ hex: result.recomputedDigestHex, base64: result.recomputedDigestBase64 }}
            signature={{ rHex: sig.signature.r, sHex: sig.signature.s, rBase64: result.rBase64, sBase64: result.sBase64 }}
            publicKeyJwk={result.jwk} fingerprint={result.fingerprint} />
        </>
      )}
    </>
  );
}
