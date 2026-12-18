"use client";
export const card = "rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-3";
export const input = "w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm focus:outline-2 focus:outline-blue-400";
export const btn = "rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40";
export const btn2 = "rounded-lg border border-slate-600 px-3 py-2 text-sm hover:border-blue-400";

export function download(name: string, data: unknown) {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  const url = URL.createObjectURL(new Blob([text], { type: typeof data === "string" ? "text/plain" : "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FileInput({ label, accept, onFile }: { label: string; accept?: string; onFile: (f: File | null) => void }) {
  return (
    <label className="block text-sm text-slate-300">
      {label}
      <input type="file" accept={accept} className={input + " mt-1"} onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  );
}
