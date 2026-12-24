"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import Link from "next/link";

type Mode = "loading" | "unconfigured" | "error" | "login" | "local" | "protected";
const endpoint = "/api/admin/session";

export default function AdminGate({ children }: { children: (signOut?: () => void) => ReactNode }) {
  const [mode, setMode] = useState<Mode>("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw new Error();
        const session = await res.json();
        if (controller.signal.aborted) return;
        if (session.mode === "unconfigured") setMode("unconfigured");
        else if (session.authenticated) setMode(session.mode === "local" ? "local" : "protected");
        else setMode("login");
      })
      .catch(() => { if (!controller.signal.aborted) setMode("error"); });
    return () => controller.abort();
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) setMode("protected");
      else setMessage(response.status === 401 ? "Password tidak cocok." : "Admin belum tersedia.");
    } catch {
      setMessage("Koneksi terputus. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      const response = await fetch(endpoint, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setMode("login");
    } catch {
      window.alert("Belum berhasil keluar. Cek koneksi dan coba lagi.");
    }
  }

  if (mode === "local" || mode === "protected") return children(mode === "protected" ? logout : undefined);

  return (
    <main className="min-h-dvh grid place-items-center bg-[#f6f6f6] p-5">
      <section className="w-full max-w-sm rounded-2xl bg-white border border-black/10 p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-[38px] leading-tight" style={{ fontFamily: "var(--font-wordmark)" }}>kobrat</h1>
          <span className="flex items-center gap-2 text-xs font-mono uppercase"><LockKeyhole size={14} /> Admin</span>
        </div>
        {mode === "login" ? (
          <form onSubmit={login} className="mt-8 grid gap-3">
            <label htmlFor="password" className="text-sm">Password admin</label>
            <input id="password" type="password" name="password" autoComplete="current-password" required
              className="w-full rounded-lg p-3 border border-black/20 cursor-text" maxLength={512} />
            {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
            <button type="submit" disabled={busy} className="bg-black text-white text-sm rounded-lg p-3 cursor-pointer disabled:opacity-60">
              {busy ? "Memeriksa…" : "Masuk"}
            </button>
          </form>
        ) : (
          <p role="status" className="mt-7 text-sm text-neutral-600">
            {mode === "loading" ? "Memeriksa sesi…" : mode === "unconfigured"
              ? "Akses edit belum aktif. Sambungkan penyimpanan privat dan atur password admin di Vercel."
              : "Sesi belum bisa diperiksa. Muat ulang halaman untuk mencoba lagi."}
          </p>
        )}
        <Link href="/" className="mt-6 text-xs underline inline-block">Kembali ke Kobrat</Link>
      </section>
    </main>
  );
}
