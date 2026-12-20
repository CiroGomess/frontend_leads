"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, Lock, MapPin, Star, User } from "lucide-react";
import { API_BASE, APP_NAME, setAuthToken } from "@/lib/api";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ml-last-user");
      if (saved) setUsername(saved);
    } catch {}
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Usuário ou senha inválidos.");
        return;
      }
      if (data.access_token) {
        setAuthToken(String(data.access_token));
      }
      try {
        if (remember) localStorage.setItem("ml-last-user", username.trim());
        else localStorage.removeItem("ml-last-user");
      } catch {}
      window.location.href = "/";
    } catch {
      setError("Não foi possível conectar ao servidor. Verifique se o backend está online.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] bg-[#f8fafc]">
      {/* Painel esquerdo: vitrine B2B */}
      <aside className="hidden lg:flex relative overflow-hidden flex-col justify-between bg-[#0b1220] text-slate-50 px-14 py-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-90"
          style={{
            background:
              "radial-gradient(circle at 15% 15%, rgba(37,99,235,0.28), transparent 48%), radial-gradient(circle at 85% 85%, rgba(16,185,129,0.16), transparent 45%)",
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-600/35">
            <MapPin className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-display font-extrabold text-lg tracking-tight leading-tight">
              {APP_NAME}
            </div>
            <div className="text-xs text-slate-400">Inteligência Comercial B2B</div>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-6 my-8">
          <h1 className="font-display text-4xl font-extrabold tracking-tight leading-[1.14] text-white">
            Transforme o Google Maps na sua máquina de prospecção B2B.
          </h1>
          <p className="text-slate-300 text-[15px] leading-relaxed">
            Encontre empresas qualificadas por nicho e cidade, enriqueça automaticamente
            com e-mails comerciais e redes sociais e exporte planilhas prontas para vendas.
          </p>

          <div className="rounded-2xl bg-slate-900/75 border border-slate-700/60 p-5 backdrop-blur-md shadow-2xl space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Clínicas Odontológicas · São Paulo, SP</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Coleta concluída
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3">
                <div className="font-display text-xl font-bold text-white tabular-nums">108</div>
                <div className="text-[11px] text-slate-400">Empresas</div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3">
                <div className="font-display text-xl font-bold text-white tabular-nums">96%</div>
                <div className="text-[11px] text-slate-400">Com telefone</div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3">
                <div className="font-display text-xl font-bold text-white tabular-nums">64%</div>
                <div className="text-[11px] text-slate-400">Redes sociais</div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] text-xs">
                <div>
                  <div className="font-semibold text-slate-100">Odonto Prime Paulista</div>
                  <div className="text-slate-400">(11) 3042-8810 · contato@odontoprime.com.br</div>
                </div>
                <span className="inline-flex items-center gap-1 text-blue-400 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-blue-400" /> 4,9
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] text-xs">
                <div>
                  <div className="font-semibold text-slate-100">Instituto Sorriso Jardins</div>
                  <div className="text-slate-400">(11) 98412-3300 · Instagram + Site</div>
                </div>
                <span className="inline-flex items-center gap-1 text-blue-400 font-semibold">
                  <Star className="w-3.5 h-3.5 fill-blue-400" /> 4,8
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500">
          <span>© {APP_NAME} · Prospecção Comercial</span>
          <span>Acesso seguro por sessão</span>
        </div>
      </aside>

      {/* Painel direito: login claro */}
      <main className="flex items-center justify-center p-6 sm:p-10 bg-gradient-to-b from-white to-[#f4f7fb]">
        <div className="w-full max-w-[420px] rounded-2xl bg-white border border-slate-200/90 p-8 sm:p-9 shadow-[0_20px_50px_rgba(15,23,42,0.07)] space-y-6">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center">
              <MapPin className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-extrabold text-lg text-slate-900">{APP_NAME}</span>
          </div>

          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              Entrar no painel
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Informe suas credenciais para acessar suas buscas e análises de empresas.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="username" className="block text-xs font-semibold text-slate-700">
                Usuário
              </label>
              <div className="flex items-center h-12 px-3.5 gap-2.5 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/15 transition">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Digite seu usuário"
                  className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                Senha
              </label>
              <div className="flex items-center h-12 pl-3.5 pr-2 gap-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/15 transition">
                <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Ocultar senha" : "Mostrar senha"}
                  title={showPw ? "Ocultar senha" : "Mostrar senha"}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-500 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              Lembrar meu usuário neste navegador
            </label>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-600"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-display font-bold text-sm shadow-lg shadow-blue-600/25 disabled:opacity-60 transition"
            >
              {loading ? "Entrando…" : "Entrar no painel"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
