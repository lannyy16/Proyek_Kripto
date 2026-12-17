"use client";
import { useState } from "react";
import CryptoInspectionPanel from "@/components/CryptoInspectionPanel";
import { card, btn, btn2, download, FileInput } from "@/components/ui";
import { signDocument, toPublicJwk, computeFingerprint } from "@/lib/crypto";

type PrivateFile = JsonWebKey & { owner_name?: string; identity_info?: string };
type Result = { sig: Awaited<ReturnType<typeof signDocument>>; file: { documentName: string; signer: { publicKeyJwk: JsonWebKey; publicKeyFingerprint: string } } };

export default function SignPage() {
  const [doc, setDoc] = useState<File | null>(null);
  const [key, setKey] = useState<PrivateFile | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  async function loadKey(f: File | null) {
    setKey(null); setResult(null); setError("");
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.kty !== "EC" || j.crv !== "P-256" || !j.d || !j.x || !j.y) throw new Error();
      setKey(j);
    } catch {
      setError('Berkas kunci privat harus JSON dengan kty "EC", crv "P-256", x, y, dan d.');
    }
  }

  async function sign() {
    if (!doc || !key) return;
    try {
      setError("");
      const sig = await signDocument(await doc.arrayBuffer(), key);
      const publicKeyJwk = toPublicJwk(key);
      const file = {
        version: "1.0",
        algorithm: "ECDSA-P256-SHA256",
        documentName: doc.name,
        documentSize: doc.size,
        timestamp: new Date().toISOString(),
        signer: {
          name: key.owner_name ?? "Tidak diketahui",
          identity: key.identity_info ?? "-",
          publicKeyFingerprint: await computeFingerprint(publicKeyJwk),
          publicKeyJwk,
        },
        signature: { r: sig.rHex, s: sig.sHex },
        referenceDigestHex: sig.digest.hex,
      };
      setResult({ sig, file });
    } catch (e) {
      setError("Gagal menandatangani: " + (e as Error).message);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Tandatangani dokumen (Alice)</h1>
      <div className={card}>
        <FileInput label="Dokumen (PDF, DOCX, gambar, TXT, atau lainnya)" onFile={(f) => { setDoc(f); setResult(null); }} />
        <FileInput label="Kunci privat (.json)" accept=".json" onFile={loadKey} />
        <button className={btn} disabled={!doc || !key} onClick={sign}>Hitung Hash &amp; Tandatangani Dokumen</button>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      </div>
      {result && (
        <>
          <div className={card}>
            <pre className="max-h-80 overflow-auto rounded bg-slate-950 p-3 text-xs">{JSON.stringify(result.file, null, 2)}</pre>
            <button className={btn2} onClick={() => download(result.file.documentName + ".sig.json", result.file)}>Unduh Berkas Tanda Tangan (.sig.json)</button>
          </div>
          <CryptoInspectionPanel digest={result.sig.digest} signature={result.sig} publicKeyJwk={result.file.signer.publicKeyJwk} fingerprint={result.file.signer.publicKeyFingerprint} />
        </>
      )}
    </>
  );
}
