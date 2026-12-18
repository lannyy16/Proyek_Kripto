"use client";
import { useEffect, useState } from "react";
import CryptoInspectionPanel from "@/components/CryptoInspectionPanel";
import { card, input, btn, btn2, FileInput } from "@/components/ui";
import { verifyDocument, verifyMetadata, parsePublicKey, computeFingerprint, type Manifest } from "@/lib/crypto";
import { listKeys, type Row } from "@/lib/directory";

type SigFile = {
  algorithm: string; documentName: string; documentSize: number; timestamp: string;
  signer: { name: string; identity: string; publicKeyFingerprint: string };
  version?: string; signature: { r: string; s: string }; referenceDigestHex: string;
  metadataSignature?: { r: string; s: string };
};
// metadata: null = berkas versi lama (tanpa tanda tangan metadata)
type Result = Awaited<ReturnType<typeof verifyDocument>> & { jwk: JsonWebKey; fingerprint: string; metadata: boolean | null };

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
    listKeys().then(setRows).catch((e) => setError("Direktori tidak dapat dimuat: " + e.message));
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
    try { setUploaded(await parsePublicKey(await f.text())); }
    catch { setError("Berkas kunci publik tidak valid."); }
  }

  async function verify() {
    if (!doc || !sig || !jwk) return;
    try {
      reset();
      const out = await verifyDocument(await doc.arrayBuffer(), sig.signature.r, sig.signature.s, jwk);
      const fingerprint = await computeFingerprint(jwk);
      let metadata: boolean | null = null;
      if (sig.metadataSignature) {
        const m: Manifest = {
          version: sig.version ?? "2.0", algorithm: sig.algorithm, documentName: sig.documentName, documentSize: sig.documentSize,
          timestamp: sig.timestamp, signerName: sig.signer.name, signerIdentity: sig.signer.identity,
          fingerprint: sig.signer.publicKeyFingerprint, documentHash: sig.referenceDigestHex,
        };
        try { metadata = await verifyMetadata(jwk, m, sig.metadataSignature.r, sig.metadataSignature.s); } catch { metadata = false; }
      }
      setResult({ ...out, jwk, fingerprint, metadata });
    } catch (e) { setError("Verifikasi gagal diproses: " + (e as Error).message); }
  }

  const sameDigest = result && sig && result.recomputedDigestHex === sig.referenceDigestHex;
  const metaBad = result?.metadata === false;
  const ok = !!result && result.valid && !metaBad;
  const reason = !result ? "" : metaBad && result.valid
    ? "Tanda tangan dokumen sah, tetapi nama, identitas, atau waktu pada berkas tanda tangan telah diubah."
    : !sameDigest ? "Isi dokumen berbeda dari saat ditandatangani, atau tanda tangan ini milik dokumen lain."
    : "Hash dokumen cocok, tetapi tanda tangan tidak sah untuk kunci publik ini: kunci publik salah atau tanda tangan dipalsukan.";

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
            <span className="text-xs text-slate-400">{sig.metadataSignature ? "Metadata ini ditandatangani; keasliannya dicek saat verifikasi." : "Berkas versi lama: metadata tidak ditandatangani, hanya informasi."}</span>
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
        ) : <FileInput label="Kunci publik (.json atau .pem)" accept=".json,.pem" onFile={loadPub} />}
        <button className={btn} disabled={!doc || !sig || !jwk} onClick={verify}>Verifikasi Keaslian Dokumen</button>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      </div>
      {result && sig && (
        <>
          <div role="status" className={`rounded-xl p-5 text-lg font-bold ${ok ? "bg-emerald-600" : "bg-red-600"}`}>
            {ok ? "VALID: Dokumen Asli & Utuh" : metaBad && result.valid ? "TIDAK VALID: Metadata Tanda Tangan Telah Diubah" : "TIDAK VALID: Dokumen Telah Dimodifikasi / Tanda Tangan Palsu"}
          </div>
          <div className={card}>
            <h2 className="text-sm font-semibold">Diagnosis</h2>
            <p className="text-sm">Integritas dokumen (SHA-256): {sameDigest ? "hash cocok" : "hash berbeda"}</p>
            <p className="text-sm">Autentikasi ECDSA (v = r): {result.valid ? "sah untuk kunci yang dipilih" : "tidak sah untuk kunci yang dipilih"}</p>
            <p className="text-sm">Metadata: {result.metadata === null ? "tidak tersedia (berkas lama)" : result.metadata ? "utuh" : "telah diubah"}</p>
            {!ok && <p className="text-sm text-amber-300">{reason}</p>}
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
