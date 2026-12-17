"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, PenLine, ShieldCheck, Lock } from "lucide-react";

const links = [
  { href: "/", label: "Kunci", Icon: KeyRound },
  { href: "/sign", label: "Tanda tangani", Icon: PenLine },
  { href: "/verify", label: "Verifikasi", Icon: ShieldCheck },
];

export default function Navbar() {
  const path = usePathname();
  return (
    <header className="border-b border-slate-800">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 p-4">
        <nav className="flex flex-wrap gap-1">
          {links.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${path === href ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}>
              <Icon size={16} /> {label}
            </Link>
          ))}
        </nav>
        <span className="ml-auto flex items-center gap-2 rounded-full border border-emerald-700 px-3 py-1 text-xs text-emerald-300">
          <Lock size={12} /> 100% Client-Side Cryptography • Kunci Privat tetap di perangkat Anda
        </span>
      </div>
    </header>
  );
}
