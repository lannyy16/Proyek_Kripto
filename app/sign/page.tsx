"use client";
import { useState } from "react";
import CryptoInspectionPanel from "@/components/CryptoInspectionPanel";
import { card, input, btn, btn2, download, FileInput } from "@/components/ui";
import { signDocument, signMetadata, parsePrivateKey, toPublicJwk, computeFingerprint, type Manifest } from "@/lib/crypto";

type PrivateFile = JsonWebKey & { owner_name?: string; identity_info?: string };
type Result = { sig: Awaited<ReturnType<typeof signDocument>>; file: { documentName: string; signer: { publicKeyJwk: JsonWebKey; publicKeyFingerprint: string } } };

export default function SignPage() {
  const [doc, setDoc] = useState<File | null>(null);
  const [key, setKey] = useState<PrivateFile | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [identity, setIdentity] = useState("");

  async function loadKey(f: File | null) {
    setKey(null); setResult(null); setError("");
    if (!f) return;
    try {
      const j: PrivateFile = await parsePrivateKey(await f.text());
      setKey(j);
      // Berkas .json dari aplikasi ini memuat nama dan identitas; berkas .pem tidak
      if (j.owner_name) setName(j.owner_name);
      if (j.identity_info) setIdentity(j.identity_info);
    } catch {
      setError("Berkas kunci privat harus JSON (kty EC, crv P-256, x, y, d) atau PEM PKCS#8 dari aplikasi ini.");
    }
  }

  async function sign() {
    if (!doc || !key) return;
    try {
      setError("");
      const sig = await signDocument(await doc.arrayBuffer(), key);
      const publicKeyJwk = toPublicJwk(key);
      const manifest: Manifest = {
        version: "2.0", algorithm: "ECDSA-P256-SHA256", documentName: doc.name, documentSize: doc.size,
        timestamp: new Date().toISOString(), signerName: name.trim() || "Tidak diketahui",
        signerIdentity: identity.trim() || "-", fingerprint: await computeFingerprint(publicKeyJwk),
        documentHash: sig.digest.hex,
      };
      const file = {
        version: manifest.version,
        algorithm: manifest.algorithm,
        documentName: manifest.documentName,
        documentSize: manifest.documentSize,
        timestamp: manifest.timestamp,
        signer: {
          name: manifest.signerName,
          identity: manifest.signerIdentity,
          publicKeyFingerprint: manifest.fingerprint,
          publicKeyJwk,
        },
        signature: { r: sig.rHex, s: sig.sHex },
        metadataSignature: await signMetadata(key, manifest),
        referenceDigestHex: manifest.documentHash,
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
        <FileInput label="Kunci privat (.json atau .pem)" accept=".json,.pem" onFile={loadKey} />
        <input className={input} placeholder="Nama penandatangan" value={name} onChange={(e) => { setName(e.target.value); setResult(null); }} />
        <input className={input} placeholder="Identitas / email" value={identity} onChange={(e) => { setIdentity(e.target.value); setResult(null); }} />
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
