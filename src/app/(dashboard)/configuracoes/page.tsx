"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  Database,
  ExternalLink,
  Lock,
  Mail,
  Save,
  Server,
  Share2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { API_BASE, HealthStatus, apiFetch } from "@/lib/api";

interface AiStatus {
  configured: boolean;
  model: string;
}

export default function ConfiguracoesPage() {
  const { user } = useAuth();
  const [depth, setDepth] = useState(5);
  const [zoom, setZoom] = useState(15);
  const [lang, setLang] = useState("pt");
  const [email, setEmail] = useState(true);
  const [socials, setSocials] = useState(true);
  const [saved, setSaved] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);

  useEffect(() => {
    if (user?.role !== "admin") return;
    try {
      const p = JSON.parse(localStorage.getItem("ml-prefs") || "{}");
      if (p.depth) setDepth(p.depth);
      if (p.zoom) setZoom(p.zoom);
      if (p.lang) setLang(p.lang);
      if (typeof p.email === "boolean") setEmail(p.email);
      if (typeof p.socials === "boolean") setSocials(p.socials);
    } catch {}
    fetch(`${API_BASE}/healthz`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setHealth(d))
      .catch(() => {});
    apiFetch<AiStatus>("/api/v1/ai/status")
      .then((d) => setAiStatus(d))
      .catch(() => {});
  }, [user]);

  if (user?.role !== "admin") {
    return (
      <div className="rounded-2xl bg-white border border-slate-200/80 p-12 text-center space-y-3 max-w-lg mx-auto shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="font-display text-base font-bold text-slate-900">
          Área exclusiva do administrador
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          As configurações do sistema, banco de dados e integrações são gerenciadas apenas
          pela conta administradora.
        </p>
        <Link
          href="/"
          className="inline-flex items-center h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
        >
          Voltar para Home
        </Link>
      </div>
    );
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      localStorage.setItem(
        "ml-prefs",
        JSON.stringify({ depth, zoom, lang: lang.trim() || "pt", email, socials })
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {}
  }

  const pgOk = Boolean(health?.database?.connected);

  return (
    <div className="space-y-6">
      {/* Faixa superior: Status das 4 integrações do sistema */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Motor da API",
            value: health ? `Online · v${health.version}` : "Verificando…",
            sub: API_BASE,
            ok: Boolean(health),
            icon: Server,
          },
          {
            label: "Banco de dados",
            value: pgOk ? "PostgreSQL ativo" : "SQLite local",
            sub: health?.database?.name || "web_screpar",
            ok: pgOk,
            icon: Database,
          },
          {
            label: "IA OpenRouter",
            value: aiStatus?.configured ? "Conectada" : "Sem chave no .env",
            sub: aiStatus?.model || "prime-intellect/intellect-4:free",
            ok: Boolean(aiStatus?.configured),
            icon: Bot,
          },
          {
            label: "Sessão JWT",
            value: `${user.token_days_left ?? 180} dias restantes`,
            sub: user.token_type || "JWT (HS256)",
            ok: true,
            icon: ShieldCheck,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      item.ok ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {item.label}
                </div>
                <div className="mt-1.5 font-display text-sm font-bold text-slate-900 truncate">
                  {item.value}
                </div>
                <div className="mt-0.5 text-[11px] font-mono text-slate-400 truncate">
                  {item.sub}
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Grid principal em 2 colunas limpas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Padrões de busca */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Padrões de mineração
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Valores iniciais preenchidos automaticamente ao abrir uma nova busca.
            </p>
          </div>

          <form onSubmit={handleSave} className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="space-y-1.5 text-xs font-semibold text-slate-700">
                <span>Profundidade</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 font-mono text-sm outline-none"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-700">
                <span>Zoom padrão</span>
                <input
                  type="number"
                  min={1}
                  max={21}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 font-mono text-sm outline-none"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-700">
                <span>Idioma</span>
                <input
                  maxLength={2}
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-sm outline-none"
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Enriquecimento padrão
              </span>
              <div className="flex flex-wrap gap-2">
                <label
                  className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    email
                      ? "bg-blue-50/70 border-blue-200 text-blue-700"
                      : "bg-white border-slate-200 text-slate-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={email}
                    onChange={(e) => setEmail(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  <Mail className="w-3.5 h-3.5" />
                  Buscar e-mails
                </label>

                <label
                  className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    socials
                      ? "bg-blue-50/70 border-blue-200 text-blue-700"
                      : "bg-white border-slate-200 text-slate-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={socials}
                    onChange={(e) => setSocials(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  <Share2 className="w-3.5 h-3.5" />
                  Buscar redes sociais
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                {saved && (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Preferências salvas
                  </>
                )}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition"
              >
                <Save className="w-3.5 h-3.5" />
                Salvar preferências
              </button>
            </div>
          </form>
        </section>

        {/* Detalhes da Conta e Infraestrutura */}
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Infraestrutura &amp; Acesso Admin
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Visível exclusivamente para o administrador do sistema.
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold">
              Admin
            </span>
          </div>

          <div className="divide-y divide-slate-100 px-6 text-xs">
            {[
              ["Conta conectada", user.name || user.user || "—"],
              ["Autenticação", user.token_type || "JWT (HS256)"],
              [
                "Expiração do token",
                user.token_expires_at
                  ? new Date(user.token_expires_at).toLocaleDateString("pt-BR")
                  : "180 dias (6 meses)",
              ],
              ["Banco principal", health?.database?.name || "web_screpar"],
              [
                "Armazenamento",
                pgOk
                  ? `PostgreSQL (${health?.database?.name}) + cache SQLite`
                  : "SQLite local",
              ],
            ].map(([k, v]) => (
              <div key={k} className="py-3 flex items-center justify-between gap-4">
                <span className="text-slate-500 font-medium">{k}</span>
                <span className="text-slate-900 font-semibold text-right">{v}</span>
              </div>
            ))}
          </div>

          <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex flex-wrap gap-2">
            <Link
              href="/usuarios"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Users className="w-3.5 h-3.5 text-blue-600" />
              Gerenciar usuários
            </Link>
            <a
              href={`${API_BASE}/api/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              Documentação da API <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
