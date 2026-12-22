"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { API_BASE, APP_NAME, setAuthToken } from "@/lib/api";
import { LoginHeroSvg } from "@/components/LoginHeroSvg";
import { ProspexEntranceOverlay, ProspexLogoSvg } from "@/components/ProspexLogoSvg";

const ROTATING_CHANNELS = [
  {
    text: "no WhatsApp.",
    gradient: "from-emerald-400 via-teal-300 to-cyan-300",
  },
  {
    text: "no E-mail.",
    gradient: "from-blue-400 via-sky-300 to-indigo-300",
  },
  {
    text: "no Funil CRM.",
    gradient: "from-violet-400 via-purple-300 to-blue-300",
  },
  {
    text: "com inteligência.",
    gradient: "from-indigo-400 via-blue-300 to-cyan-300",
  },
  {
    text: "no primeiro contato.",
    gradient: "from-amber-300 via-orange-300 to-rose-300",
  },
  {
    text: "em escala real.",
    gradient: "from-cyan-300 via-teal-300 to-emerald-300",
  },
  {
    text: "no seu ritmo.",
    gradient: "from-sky-300 via-blue-300 to-indigo-300",
  },
];

function GoogleMapsRealIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        fill="#48b564"
        d="M35.76,26.36h0.01c0,0-3.77,5.53-6.94,9.64c-2.74,3.55-3.54,6.59-3.77,8.06C24.97,44.6,24.53,45,24,45s-0.97-0.4-1.06-0.94c-0.23-1.47-1.03-4.51-3.77-8.06c-0.42-0.55-0.85-1.12-1.28-1.7L28.24,22l8.33-9.88C37.49,14.05,38,16.21,38,18.5C38,21.4,37.17,24.09,35.76,26.36z"
      />
      <path
        fill="#fcc60e"
        d="M28.24,22L17.89,34.3c-2.82-3.78-5.66-7.94-5.66-7.94h0.01c-0.3-0.48-0.57-0.97-0.8-1.48L19.76,15c-0.79,0.95-1.26,2.17-1.26,3.5c0,3.04,2.46,5.5,5.5,5.5C25.71,24,27.24,23.22,28.24,22z"
      />
      <path
        fill="#2c85eb"
        d="M28.4,4.74l-8.57,10.18L13.27,9.2C15.83,6.02,19.69,4,24,4C25.54,4,27.02,4.26,28.4,4.74z"
      />
      <path
        fill="#ed5748"
        d="M19.83,14.92L19.76,15l-8.32,9.88C10.52,22.95,10,20.79,10,18.5c0-3.54,1.23-6.79,3.27-9.3L19.83,14.92z"
      />
      <path
        fill="#5695f6"
        d="M28.24,22c0.79-0.95,1.26-2.17,1.26-3.5c0-3.04-2.46-5.5-5.5-5.5c-1.71,0-3.24,0.78-4.24,2L28.4,4.74c3.59,1.22,6.53,3.91,8.17,7.38L28.24,22z"
      />
    </svg>
  );
}

function WhatsAppRealIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        fill="#25D366"
        d="M24,4C13,4,4,13,4,24c0,3.6,1,7.1,2.8,10.2L4,44l10.1-2.7c3,1.6,6.4,2.5,9.9,2.5c11,0,20-9,20-20S35,4,24,4z"
      />
      <path
        fill="#FFFFFF"
        d="M35.2,29.5c-0.6-0.3-3.6-1.8-4.1-2c-0.6-0.2-1-0.3-1.4,0.3c-0.4,0.6-1.6,2-1.9,2.4c-0.4,0.4-0.7,0.5-1.3,0.2c-0.6-0.3-2.5-0.9-4.8-3c-1.8-1.6-3-3.5-3.3-4.1c-0.3-0.6,0-0.9,0.3-1.2c0.3-0.3,0.6-0.7,0.9-1.1c0.3-0.4,0.4-0.6,0.6-1c0.2-0.4,0.1-0.8,0-1.1c-0.1-0.3-1.4-3.3-1.9-4.5c-0.5-1.2-1-1-1.4-1c-0.4,0-0.8,0-1.2,0c-0.4,0-1.1,0.2-1.7,0.8c-0.6,0.6-2.2,2.1-2.2,5.2s2.3,6,2.6,6.4c0.3,0.4,4.4,6.8,10.7,9.5c1.5,0.6,2.7,1,3.6,1.3c1.5,0.5,2.9,0.4,4,0.3c1.2-0.2,3.6-1.5,4.1-2.9c0.5-1.4,0.5-2.6,0.4-2.9C36.2,30,35.8,29.8,35.2,29.5z"
      />
    </svg>
  );
}

function CrmBoardRealIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="3" width="5" height="14" rx="1.5" fill="#60a5fa" />
      <rect x="9.5" y="3" width="5" height="10" rx="1.5" fill="#34d399" />
      <rect x="16" y="3" width="5" height="18" rx="1.5" fill="#a78bfa" />
    </svg>
  );
}

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [entering, setEntering] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [wordVisible, setWordVisible] = useState(true);

  useEffect(() => {
    const id = setInterval(() => {
      setWordVisible(false);
      setTimeout(() => {
        setWordIdx((prev) => (prev + 1) % ROTATING_CHANNELS.length);
        setWordVisible(true);
      }, 320);
    }, 3000);
    return () => clearInterval(id);
  }, []);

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
        setLoading(false);
        return;
      }
      if (data.access_token) {
        setAuthToken(String(data.access_token));
      }
      try {
        if (remember) localStorage.setItem("ml-last-user", username.trim());
        else localStorage.removeItem("ml-last-user");
        sessionStorage.setItem("ml-just-logged-in", "1");
      } catch {}
      setEntering(true);
      setTimeout(() => {
        window.location.href = "/";
      }, 1300);
    } catch {
      setError("Não foi possível conectar ao servidor. Verifique se o backend está online.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] bg-[#eef2f8]">
      {entering && (
        <ProspexEntranceOverlay appName={APP_NAME} subtitle="Autenticado · Entrando no seu painel…" />
      )}
      {/* PAINEL ESQUERDO: ARTE 3D EXCLUSIVA + ÍCONES OFICIAIS */}
      <aside className="hidden lg:flex relative overflow-hidden flex-col justify-between bg-[#070d1a] text-slate-50 px-12 xl:px-16 py-10">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 12% 14%, rgba(37,99,235,0.28), transparent 46%), radial-gradient(circle at 86% 84%, rgba(16,185,129,0.18), transparent 44%)",
          }}
        />

        {/* Marca */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ProspexLogoSvg className="w-10 h-10 rounded-xl shadow-lg shadow-blue-600/35 shrink-0" />
            <div>
              <div className="font-display font-extrabold text-lg tracking-tight leading-tight text-white">
                {APP_NAME}
              </div>
              <div className="text-[11px] font-medium text-slate-400">
                Motor de Prospecção B2B
              </div>
            </div>
          </div>
        </div>

        {/* Conteúdo central: Headline com palavra animada + SVG 3D + Manifesto */}
        <div className="relative z-10 max-w-xl space-y-6 my-5">
          <div className="space-y-3">
            <h1 className="font-display text-3xl xl:text-[40px] font-extrabold tracking-tight leading-[1.15] text-white">
              Encontre clientes reais no mapa e converta
              <span className="block min-h-[1.2em] mt-0.5">
                <span
                  className={`inline-block whitespace-nowrap bg-gradient-to-r ${
                    ROTATING_CHANNELS[wordIdx].gradient
                  } bg-clip-text text-transparent transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    wordVisible
                      ? "opacity-100 translate-y-0 blur-0"
                      : "opacity-0 -translate-y-1.5 blur-[2px]"
                  }`}
                >
                  {ROTATING_CHANNELS[wordIdx].text}
                </span>
              </span>
            </h1>
            <p className="text-slate-300/90 text-sm xl:text-[15px] leading-relaxed">
              Mapeie empresas por região, valide contatos ativos e conduza cada
              negociação do primeiro contato até o fechamento.
            </p>
          </div>

          {/* Mapa isométrico 3D em SVG vetorial com animações ao vivo */}
          <div className="relative flex items-center justify-center py-1">
            <LoginHeroSvg className="w-full max-w-[490px] h-auto drop-shadow-[0_20px_45px_rgba(37,99,235,0.28)]" />
          </div>

          {/* Frase de impacto editorial + ícones integrados sem caixas rígidas */}
          <div className="space-y-4 pt-1">
            <blockquote className="border-l-2 border-blue-500/80 pl-4 space-y-1">
              <p className="text-[13px] xl:text-sm font-medium text-slate-200/95 leading-relaxed italic">
                &ldquo;Prospecção previsível não depende de sorte — depende de encontrar o cliente certo, na hora certa, com a mensagem certa.&rdquo;
              </p>
            </blockquote>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-slate-400">
              <span className="inline-flex items-center gap-2 text-slate-300">
                <span className="w-6 h-6 rounded-md bg-white flex items-center justify-center shadow-xs shrink-0">
                  <GoogleMapsRealIcon className="w-3.5 h-3.5" />
                </span>
                Google Maps
              </span>
              <span className="inline-flex items-center gap-2 text-slate-300">
                <span className="w-6 h-6 rounded-md bg-[#25D366]/15 border border-[#25D366]/30 flex items-center justify-center shrink-0">
                  <WhatsAppRealIcon className="w-3.5 h-3.5" />
                </span>
                WhatsApp
              </span>
              <span className="inline-flex items-center gap-2 text-slate-300">
                <span className="w-6 h-6 rounded-md bg-blue-500/15 border border-blue-400/30 flex items-center justify-center shrink-0">
                  <Mail className="w-3.5 h-3.5 text-blue-300" />
                </span>
                E-mail
              </span>
              <span className="inline-flex items-center gap-2 text-slate-300">
                <span className="w-6 h-6 rounded-md bg-white/[0.08] border border-white/10 flex items-center justify-center shrink-0">
                  <CrmBoardRealIcon className="w-3.5 h-3.5" />
                </span>
                Funil CRM
              </span>
            </div>
          </div>
        </div>

        {/* Rodapé esquerdo */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500">
          <span>© {new Date().getFullYear()} {APP_NAME}</span>
          <span className="inline-flex items-center gap-1.5 text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Conexão criptografada
          </span>
        </div>
      </aside>

      {/* PAINEL DIREITO: FORMULÁRIO DE LOGIN LIMPO E MODERNO */}
      <main className="relative flex flex-col items-center justify-center p-6 sm:p-10 bg-gradient-to-br from-[#f1f5f9] via-[#f8fafc] to-[#e9eff8]">
        <div className="w-full max-w-[430px] space-y-5">
          {/* Logo mobile */}
          <div className="flex lg:hidden items-center justify-center gap-2.5">
            <ProspexLogoSvg className="w-10 h-10 rounded-xl shadow-md shadow-blue-600/25 shrink-0" />
            <div>
              <div className="font-display font-extrabold text-lg text-slate-900 leading-tight">
                {APP_NAME}
              </div>
              <div className="text-[11px] text-slate-500">Motor de Prospecção B2B</div>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/90 p-7 sm:p-9 shadow-[0_24px_60px_rgba(15,23,42,0.08)] space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-semibold mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Acesso seguro
              </div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
                Bem-vindo de volta
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Entre com sua conta para acessar suas minerações, conversas e funil CRM.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="username"
                  className="block text-xs font-bold text-slate-700"
                >
                  Usuário
                </label>
                <div className="flex items-center h-11 px-3.5 gap-2.5 rounded-xl bg-slate-50/90 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/10 transition">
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
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-slate-700"
                >
                  Senha
                </label>
                <div className="flex items-center h-11 pl-3.5 pr-2 gap-2 rounded-xl bg-slate-50/90 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/10 transition">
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

              {/* Checkbox estilizado */}
              <button
                type="button"
                role="checkbox"
                aria-checked={remember}
                onClick={() => setRemember((v) => !v)}
                className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 select-none transition"
              >
                <span
                  className={`w-4 h-4 rounded-md border flex items-center justify-center transition ${
                    remember
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white border-slate-300"
                  }`}
                >
                  {remember && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                Lembrar meu usuário neste navegador
              </button>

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
                className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-display font-bold text-sm shadow-lg shadow-blue-600/25 disabled:opacity-60 flex items-center justify-center gap-2 transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Entrando…
                  </>
                ) : (
                  <>
                    Entrar no painel
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          <p className="text-center text-[11px] text-slate-400">
            Sessão protegida por autenticação JWT · Dados isolados por conta
          </p>
        </div>
      </main>
    </div>
  );
}
