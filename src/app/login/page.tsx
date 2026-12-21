"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  Eye,
  EyeOff,
  Kanban,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.12fr_1fr] bg-[#eef2f8]">
      {/* PAINEL ESQUERDO: VITRINE MODERNA DA PLATAFORMA */}
      <aside className="hidden lg:flex relative overflow-hidden flex-col justify-between bg-[#070d1a] text-slate-50 px-12 xl:px-16 py-10">
        {/* Glow + textura sutil de grade */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 12% 14%, rgba(37,99,235,0.32), transparent 46%), radial-gradient(circle at 86% 84%, rgba(16,185,129,0.20), transparent 44%), radial-gradient(circle at 75% 22%, rgba(139,92,246,0.16), transparent 36%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(148,163,184,0.6) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        {/* Marca */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/35 ring-1 ring-white/20">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-display font-extrabold text-lg tracking-tight leading-tight text-white">
                {APP_NAME}
              </div>
              <div className="text-[11px] font-medium text-slate-400">
                Prospecção B2B · WhatsApp · IA · CRM
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px] font-semibold text-slate-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Plataforma online
          </span>
        </div>

        {/* Conteúdo central */}
        <div className="relative z-10 max-w-xl space-y-6 my-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/25 text-blue-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Da busca no mapa ao fechamento no CRM
            </span>
            <h1 className="font-display text-3xl xl:text-[40px] font-extrabold tracking-tight leading-[1.12] text-white">
              Prospecção comercial inteligente em um só lugar.
            </h1>
            <p className="text-slate-300/90 text-sm xl:text-[15px] leading-relaxed">
              Minere empresas qualificadas por raio no mapa, aborde no WhatsApp com
              mensagens sob medida pela IA e gerencie cada negociação no Funil CRM.
            </p>
          </div>

          {/* 3 pilares rápidos */}
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { icon: MapPin, label: "Busca por Raio", sub: "Leads qualificados", cls: "text-blue-400" },
              { icon: MessageCircle, label: "WhatsApp + IA", sub: "Abordagem sob medida", cls: "text-emerald-400" },
              { icon: Kanban, label: "Funil CRM", sub: "Kanban & Agenda", cls: "text-violet-400" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-1 backdrop-blur-sm"
                >
                  <Icon className={`w-4 h-4 ${item.cls}`} />
                  <div className="text-xs font-bold text-white leading-tight">{item.label}</div>
                  <div className="text-[11px] text-slate-400 leading-tight">{item.sub}</div>
                </div>
              );
            })}
          </div>

          {/* Fluxo da plataforma em 4 etapas limpas (sem dados fictícios) */}
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-5 backdrop-blur-md shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between text-xs border-b border-white/[0.08] pb-3">
              <span className="font-bold text-slate-200 tracking-wide">
                Fluxo completo de prospecção
              </span>
              <span className="text-[11px] font-medium text-blue-300/90">
                4 etapas integradas
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  step: "01",
                  icon: Search,
                  title: "Minere empresas por região",
                  desc: "Defina nicho, cidade ou rua com raio no mapa e colete contatos qualificados.",
                  cls: "bg-blue-500/15 text-blue-300 border-blue-400/20",
                },
                {
                  step: "02",
                  icon: Bot,
                  title: "Valide e aborde com IA",
                  desc: "Confirme números com WhatsApp ativo e dispare mensagens sob medida com cadência segura.",
                  cls: "bg-violet-500/15 text-violet-300 border-violet-400/20",
                },
                {
                  step: "03",
                  icon: MessageCircle,
                  title: "Atenda em tempo real",
                  desc: "Responda mensagens, áudios e arquivos direto no painel com apoio do Copiloto IA.",
                  cls: "bg-emerald-500/15 text-emerald-300 border-emerald-400/20",
                },
                {
                  step: "04",
                  icon: Kanban,
                  title: "Acompanhe no Funil CRM",
                  desc: "Organize negociações em Kanban, aplique etiquetas e agende lembretes de retorno.",
                  cls: "bg-amber-500/15 text-amber-300 border-amber-400/20",
                },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className="flex items-start gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                  >
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${s.cls}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-slate-500">
                          {s.step}
                        </span>
                        <span className="text-xs font-bold text-white truncate">
                          {s.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                        {s.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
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
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-md shadow-blue-600/25">
              <MapPin className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-display font-extrabold text-lg text-slate-900 leading-tight">
                {APP_NAME}
              </div>
              <div className="text-[11px] text-slate-500">Prospecção B2B</div>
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
