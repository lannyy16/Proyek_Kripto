// Hanya dipanggil dari komponen "use client" (Web Crypto API).
const ALG = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGN = { name: "ECDSA", hash: "SHA-256" } as const;

export const arrayBufferToHex = (b: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

export function hexToUint8Array(hex: string) {
  if (!/^([0-9a-f]{2})+$/i.test(hex)) throw new Error("Format hex tidak valid");
  return Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
}

export const arrayBufferToBase64 = (b: ArrayBuffer | Uint8Array) =>
  btoa(Array.from(new Uint8Array(b), (x) => String.fromCharCode(x)).join(""));

export const extractQ = (jwk: JsonWebKey) => ({ x: jwk.x ?? "", y: jwk.y ?? "" });

// Hanya komponen publik: d tidak pernah ikut tersalin.
export function toPublicJwk(j: JsonWebKey): JsonWebKey {
  if (j?.kty !== "EC" || j.crv !== "P-256" || !j.x || !j.y)
    throw new Error("Bukan kunci publik EC P-256 yang valid");
  return { kty: "EC", crv: "P-256", x: j.x, y: j.y };
}

export async function computeSHA256(fileBuffer: ArrayBuffer) {
  const d = await crypto.subtle.digest("SHA-256", fileBuffer);
  return { hex: arrayBufferToHex(d), base64: arrayBufferToBase64(d) };
}

export async function computeFingerprint(jwk: JsonWebKey) {
  const { crv, kty, x, y } = toPublicJwk(jwk);
  const canonical = JSON.stringify({ crv, kty, x, y }); // urutan leksikografis
  return (await computeSHA256(new TextEncoder().encode(canonical).buffer as ArrayBuffer)).hex;
}

export async function generateECDSAKeyPair() {
  const pair = await crypto.subtle.generateKey(ALG, true, ["sign", "verify"]);
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const publicKeyJwk = toPublicJwk(await crypto.subtle.exportKey("jwk", pair.publicKey));
  const privatePem = toPem(await crypto.subtle.exportKey("pkcs8", pair.privateKey), "PRIVATE KEY");
  const publicPem = toPem(await crypto.subtle.exportKey("spki", pair.publicKey), "PUBLIC KEY");
  return { privateKeyJwk, publicKeyJwk, privatePem, publicPem, fingerprint: await computeFingerprint(publicKeyJwk) };
}

export async function signDocument(fileBuffer: ArrayBuffer, privateKeyJwk: JsonWebKey) {
  const { d } = privateKeyJwk;
  if (!d) throw new Error("Kunci privat tidak memiliki komponen d");
  const key = await crypto.subtle.importKey("jwk", { ...toPublicJwk(privateKeyJwk), d }, ALG, false, ["sign"]);
  const digest = await computeSHA256(fileBuffer);
  // sign() menghitung SHA-256 sendiri, jadi masukannya berkas asli. Hasil: r || s (IEEE P1363)
  const sig = new Uint8Array(await crypto.subtle.sign(SIGN, key, fileBuffer));
  const r = sig.slice(0, 32), s = sig.slice(32, 64);
  return {
    rHex: arrayBufferToHex(r), sHex: arrayBufferToHex(s),
    rBase64: arrayBufferToBase64(r), sBase64: arrayBufferToBase64(s),
    digest,
  };
}

export async function verifyDocument(fileBuffer: ArrayBuffer, rHex: string, sHex: string, publicKeyJwk: JsonWebKey) {
  const r = hexToUint8Array(rHex), s = hexToUint8Array(sHex);
  if (r.length !== 32 || s.length !== 32) throw new Error("r dan s harus 64 karakter hex");
  const sig = new Uint8Array(64);
  sig.set(r, 0);
  sig.set(s, 32);
  const key = await crypto.subtle.importKey("jwk", toPublicJwk(publicKeyJwk), ALG, false, ["verify"]);
  const digest = await computeSHA256(fileBuffer);
  const valid = await crypto.subtle.verify(SIGN, key, sig, fileBuffer);
  return {
    valid, recomputedDigestHex: digest.hex, recomputedDigestBase64: digest.base64,
    rBase64: arrayBufferToBase64(r), sBase64: arrayBufferToBase64(s),
  };
}

// ---------- Format PEM ----------
function toPem(der: ArrayBuffer, label: string) {
  const b64 = arrayBufferToBase64(der).match(/.{1,64}/g)!.join("\n");
  return `-----BEGIN ${label}-----\n${b64}\n-----END ${label}-----\n`;
}

function fromPem(text: string, label: string): ArrayBuffer | null {
  const m = text.match(new RegExp(`-----BEGIN ${label}-----([\\s\\S]+?)-----END ${label}-----`));
  if (!m) return null;
  return Uint8Array.from(atob(m[1].replace(/\s+/g, "")), (ch) => ch.charCodeAt(0)).buffer as ArrayBuffer;
}

// Menerima JWK (.json) atau PEM PKCS#8 (.pem)
export async function parsePrivateKey(text: string): Promise<JsonWebKey> {
  const der = fromPem(text, "PRIVATE KEY");
  if (der) {
    const key = await crypto.subtle.importKey("pkcs8", der, ALG, true, ["sign"]);
    return crypto.subtle.exportKey("jwk", key);
  }
  const j = JSON.parse(text);
  if (j.kty !== "EC" || j.crv !== "P-256" || !j.d || !j.x || !j.y) throw new Error("Bukan kunci privat EC P-256");
  return j;
}

// Menerima JWK (.json) atau PEM SPKI (.pem)
export async function parsePublicKey(text: string): Promise<JsonWebKey> {
  const der = fromPem(text, "PUBLIC KEY");
  if (der) {
    const key = await crypto.subtle.importKey("spki", der, ALG, true, ["verify"]);
    return toPublicJwk(await crypto.subtle.exportKey("jwk", key));
  }
  return toPublicJwk(JSON.parse(text));
}

// ---------- Tanda tangan metadata (berkas versi 2.0) ----------
export type Manifest = {
  version: string; algorithm: string; documentName: string; documentSize: number;
  timestamp: string; signerName: string; signerIdentity: string; fingerprint: string; documentHash: string;
};
// Array berurutan = representasi kanonis yang sama di sisi penanda tangan dan verifikator
const manifestBytes = (m: Manifest) =>
  new TextEncoder().encode(JSON.stringify([m.version, m.algorithm, m.documentName, m.documentSize, m.timestamp, m.signerName, m.signerIdentity, m.fingerprint, m.documentHash]));

async function importPriv(j: JsonWebKey) {
  return crypto.subtle.importKey("jwk", { ...toPublicJwk(j), d: j.d }, ALG, false, ["sign"]);
}

export async function signMetadata(privateKeyJwk: JsonWebKey, m: Manifest) {
  const sig = new Uint8Array(await crypto.subtle.sign(SIGN, await importPriv(privateKeyJwk), manifestBytes(m)));
  return { r: arrayBufferToHex(sig.slice(0, 32)), s: arrayBufferToHex(sig.slice(32)) };
}

export async function verifyMetadata(publicKeyJwk: JsonWebKey, m: Manifest, r: string, s: string) {
  const sig = new Uint8Array(64);
  sig.set(hexToUint8Array(r), 0);
  sig.set(hexToUint8Array(s), 32);
  const key = await crypto.subtle.importKey("jwk", toPublicJwk(publicKeyJwk), ALG, false, ["verify"]);
  return crypto.subtle.verify(SIGN, key, sig, manifestBytes(m));
}
