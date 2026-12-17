"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { card, btn2 } from "./ui";
import { extractQ } from "@/lib/crypto";

type Props = {
  digest?: { hex: string; base64: string };
  signature?: { rHex: string; sHex: string; rBase64: string; sBase64: string };
  publicKeyJwk?: JsonWebKey;
  fingerprint?: string;
};

function Value({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <div className="flex items-start gap-2">
        <code className="min-w-0 flex-1 break-all rounded bg-slate-950 p-2 text-xs text-emerald-300">{value}</code>
        <button aria-label={`Salin ${label}`} className={btn2} onClick={async () => {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        }}>
          {done ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </div>
    </div>
  );
}

export default function CryptoInspectionPanel({ digest, signature, publicKeyJwk, fingerprint }: Props) {
  const [b64, setB64] = useState(false);
  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Panel inspeksi kriptografi</h2>
        <button className={btn2} onClick={() => setB64(!b64)}>Format: {b64 ? "Base64" : "Hex"}</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {["Dokumen", "SHA-256", "Hash e", "ECDSA P-256", "(r, s)"].map((step, i) => (
          <span key={step} className="flex items-center gap-2">
            {i > 0 && <span className="text-slate-500">→</span>}
            <span className="rounded border border-blue-700 px-2 py-1">{step}</span>
          </span>
        ))}
      </div>
      {digest && <Value label="Message digest SHA-256" value={b64 ? digest.base64 : digest.hex} />}
      {signature && (
        <>
          <Value label="r" value={b64 ? signature.rBase64 : signature.rHex} />
          <Value label="s" value={b64 ? signature.sBase64 : signature.sHex} />
        </>
      )}
      {publicKeyJwk && (
        <>
          <p className="text-sm">Kunci publik Q, kurva NIST P-256 (secp256r1)</p>
          <Value label="x (Base64url)" value={extractQ(publicKeyJwk).x} />
          <Value label="y (Base64url)" value={extractQ(publicKeyJwk).y} />
          {fingerprint && <Value label="Fingerprint SHA-256" value={fingerprint} />}
        </>
      )}
    </section>
  );
}
