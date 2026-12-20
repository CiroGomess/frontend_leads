"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  MapPin,
  MessageCircle,
  Search,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { API_BASE, HealthStatus, JobItem, apiFetch, downloadJobFile } from "@/lib/api";

const STATUS_BADGE: Record<string, { label: string; dot: string; cls: string }> = {
  pending: { label: "Na fila", dot: "bg-slate-400", cls: "bg-slate-100 text-slate-600" },
  working: { label: "Buscando", dot: "bg-amber-500 animate-pulse", cls: "bg-amber-50 text-amber-700" },
  ok: { label: "Concluída", dot: "bg-emerald-500", cls: "bg-emerald-50 text-emerald-700" },
  failed: { label: "Falhou", dot: "bg-red-500", cls: "bg-red-50 text-red-600" },
};

const QUICK_NICHES = [
  "Dentistas",
  "Advogados",
  "Clínicas de Estética",
  "Imobiliárias",
  "Restaurantes",
  "Academias",
];

export default function HomePage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      apiFetch<JobItem[] | null>("/api/v1/jobs")
        .then((list) => {
          if (active) setJobs(list || []);
        })
        .catch(() => {});
    };
    load();
    fetch(`${API_BASE}/healthz`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => active && setHealth(d))
      .catch(() => {});
    const id = setInterval(load, 4000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const totalEmpresas = jobs.reduce((a, j) => a + (j.Progress?.places || 0), 0);
  const doneCount = jobs.filter((j) => j.Status === "ok").length;
  const activeCount = jobs.filter(
    (j) => j.Status === "working" || j.Status === "pending"
  ).length;
  const successRate = jobs.length ? Math.round((doneCount / jobs.length) * 100) : 0;
  const firstName = (user?.name || user?.user || "Usuário").split(/\s+/)[0];
  const pgConnected = Boolean(health?.database?.connected);

  return (
    <div className="space-y-6">
      {/* Cabeçalho executivo limpo */}
      <section className="rounded-2xl bg-white border border-slate-200/80 px-6 py-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
              Olá, {firstName}
            </h2>
            {user?.role === "admin" ? (
              <Link
                href="/configuracoes"
                title="Ver status do banco e sessão em Configurações"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[11px] font-semibold hover:bg-emerald-100/70 transition"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {pgConnected ? "PostgreSQL conectado" : "Sistema online"}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Online
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            Acompanhe suas empresas mineradas, analise oportunidades e dispare abordagens com IA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/whatsapp"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
          >
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            WhatsApp IA
          </Link>
          <Link
            href="/buscar"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/20 transition"
          >
            <Search className="w-4 h-4" />
            Buscar empresas
          </Link>
        </div>
      </section>

      {/* KPIs minimalistas */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Empresas mineradas",
            value: totalEmpresas.toLocaleString("pt-BR"),
            sub: "salvas na sua conta",
            icon: Building2,
            iconCls: "bg-blue-50 text-blue-600",
          },
          {
            label: "Buscas realizadas",
            value: String(jobs.length),
            sub: `${doneCount} concluída(s)`,
            icon: Search,
            iconCls: "bg-slate-100 text-slate-600",
          },
          {
            label: "Taxa de sucesso",
            value: `${successRate}%`,
            sub: "coletas finalizadas",
            icon: CheckCircle2,
            iconCls: "bg-emerald-50 text-emerald-600",
          },
          {
            label: "Em andamento",
            value: String(activeCount),
            sub: activeCount > 0 ? "minerando agora" : "nenhuma na fila",
            icon: Activity,
            iconCls: activeCount > 0 ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                <div className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
                  {kpi.value}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">{kpi.sub}</div>
              </div>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpi.iconCls}`}
              >
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Buscas recentes (protagonista da Home) */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              Buscas recentes
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Acesso rápido às últimas minerações de empresas.
            </p>
          </div>
          <Link
            href="/buscar"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Ver todas <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {jobs.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display text-sm font-bold text-slate-900">
                Nenhuma mineração iniciada ainda
              </div>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Escolha um segmento e uma cidade (ou marque um raio no mapa) para começar a
                coletar empresas reais do Google Maps.
              </p>
            </div>
            <Link
              href="/buscar"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
            >
              <Search className="w-3.5 h-3.5" />
              Iniciar primeira busca
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pl-6 pr-4">Busca</th>
                  <th className="py-3 pr-4">Data</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {jobs.slice(0, 6).map((j) => {
                  const st = STATUS_BADGE[j.Status] || STATUS_BADGE.pending;
                  const d = new Date(j.Date);
                  const ready = j.Status !== "pending" || (j.Progress?.places || 0) > 0;
                  return (
                    <tr key={j.ID} className="hover:bg-slate-50/60 transition">
                      <td className="py-3.5 pl-6 pr-4">
                        <div className="font-semibold text-slate-900">{j.Name}</div>
                        {user?.role === "admin" && j.Owner && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Usuário: {j.Owner}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {isNaN(d.getTime())
                          ? j.Date
                          : d.toLocaleString("pt-BR", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                            {st.label}
                          </span>
                          {(j.Progress?.places || 0) > 0 && (
                            <span className="text-xs text-slate-500 font-mono tabular-nums">
                              {j.Progress.places.toLocaleString("pt-BR")} empresas
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pr-6">
                        {ready && (
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/mapa?job=${j.ID}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200/80 text-slate-600 text-xs font-semibold transition"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              Mapa
                            </Link>
                            <Link
                              href={`/analises?job=${j.ID}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-slate-50 hover:bg-blue-50 hover:text-blue-700 border border-slate-200/80 text-slate-600 text-xs font-semibold transition"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                              Analisar
                            </Link>
                            <Link
                              href={`/whatsapp?job=${j.ID}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200/80 text-slate-600 text-xs font-semibold transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </Link>
                            <button
                              type="button"
                              onClick={() => downloadJobFile(j, "leads")}
                              title="Baixar planilha CSV"
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition"
                            >
                              <Download className="w-3.5 h-3.5" />
                              CSV
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Atalhos rápidos discretos */}
      <section className="flex flex-wrap items-center gap-2 px-1">
        <span className="text-xs font-medium text-slate-400 mr-1">
          Começar busca rápida:
        </span>
        {QUICK_NICHES.map((niche) => (
          <Link
            key={niche}
            href={`/buscar?nicho=${encodeURIComponent(niche)}`}
            className="inline-flex items-center h-7 px-3 rounded-full bg-white border border-slate-200/90 hover:border-blue-300 hover:text-blue-600 text-xs font-medium text-slate-600 transition"
          >
            {niche}
          </Link>
        ))}
      </section>
    </div>
  );
}
