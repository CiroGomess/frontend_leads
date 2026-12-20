"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BarChart3,
  Building2,
  Download,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Star,
  Table2,
} from "lucide-react";
import { JobItem, LeadRow, apiFetch, downloadJobFile } from "@/lib/api";

function pct(a: number, b: number) {
  return b ? Math.round((a / b) * 100) : 0;
}

function DonutCard({
  title,
  meta,
  centerVal,
  centerLbl,
  slices,
}: {
  title: string;
  meta: string;
  centerVal: string;
  centerLbl: string;
  slices: { label: string; value: number; color: string }[];
}) {
  const r = 46;
  const circ = 2 * Math.PI * r;
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  let offset = 0;

  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4">
      <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
        <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
        <span className="font-mono text-xs text-slate-400">{meta}</span>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <svg viewBox="0 0 120 120" className="w-32 h-32 shrink-0">
          <circle cx="60" cy="60" r={r} fill="none" stroke="#f1f5f9" strokeWidth="14" />
          {slices.map((s) => {
            if (!s.value) return null;
            const len = (s.value / total) * circ;
            const el = (
              <circle
                key={s.label}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="14"
                strokeDasharray={`${len} ${circ}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
              />
            );
            offset += len;
            return el;
          })}
          <text
            x="60"
            y="58"
            textAnchor="middle"
            className="fill-slate-900 font-display font-bold text-[18px]"
          >
            {centerVal}
          </text>
          <text
            x="60"
            y="72"
            textAnchor="middle"
            className="fill-slate-400 font-semibold text-[8.5px]"
          >
            {centerLbl}
          </text>
        </svg>

        <div className="flex-1 min-w-[160px] space-y-2.5">
          {slices.map((s) => (
            <div key={s.label} className="flex items-center justify-between text-xs gap-3">
              <span className="flex items-center gap-2 text-slate-700 font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ background: s.color }}
                />
                {s.label}
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {s.value.toLocaleString("pt-BR")} ({pct(s.value, total)}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BarCard({
  title,
  meta,
  rows,
  wide = false,
}: {
  title: string;
  meta: string;
  rows: { label: string; display: string; pct: number; color?: string; onClick?: () => void }[];
  wide?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-4 ${
        wide ? "lg:col-span-2" : ""
      }`}
    >
      <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
        <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
        <span className="font-mono text-xs text-slate-400">{meta}</span>
      </div>
      <div className="space-y-3">
        {rows.map((r) => (
          <div
            key={r.label}
            onClick={r.onClick}
            className={`space-y-1.5 ${
              r.onClick
                ? "cursor-pointer hover:bg-slate-50 p-1.5 -m-1.5 rounded-lg transition"
                : ""
            }`}
          >
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="font-medium text-slate-700 truncate">{r.label}</span>
              <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                {r.display}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(0, Math.min(100, r.pct))}%`,
                  background: r.color || "#2563eb",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type LeadFilter = "all" | "no_site" | "phone" | "email" | "low_rating";

function AnalisesInner() {
  const searchParams = useSearchParams();
  const initialJob = searchParams.get("job") || "";
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialJob);
  const [rows, setRows] = useState<LeadRow[] | null>(null);
  const [loadingRows, setLoadingRows] = useState(false);

  const [viewMode, setViewMode] = useState<"charts" | "table">("charts");
  const [leadFilter, setLeadFilter] = useState<LeadFilter>("all");
  const [searchQ, setSearchQ] = useState("");

  const loadJobs = (autoSelect = false) => {
    apiFetch<JobItem[] | null>("/api/v1/jobs")
      .then((list) => {
        const items = list || [];
        setJobs(items);
        if (autoSelect && !initialJob) {
          const firstReady = items.find(
            (j) => j.Status !== "pending" || (j.Progress?.places || 0) > 0
          );
          setSelectedId(firstReady ? firstReady.ID : "__all__");
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadJobs(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedId || selectedId === "__all__") {
      setRows(null);
      return;
    }
    setLoadingRows(true);
    apiFetch<LeadRow[]>(`/api/v1/jobs/${selectedId}/download?format=json`)
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setRows([]))
      .finally(() => setLoadingRows(false));
  }, [selectedId]);

  const withData = jobs.filter(
    (j) => j.Status !== "pending" || (j.Progress?.places || 0) > 0
  );
  const selectedJob = jobs.find((j) => j.ID === selectedId);

  const filteredTableRows = useMemo(() => {
    if (!rows) return [];
    const q = searchQ.trim().toLowerCase();
    return rows.filter((r) => {
      if (leadFilter === "no_site" && (r.website || "").trim()) return false;
      if (leadFilter === "phone" && !(r.phone || "").trim()) return false;
      if (leadFilter === "email" && !(r.emails || "").trim()) return false;
      if (leadFilter === "low_rating") {
        const val = parseFloat(String(r.review_rating || "").replace(",", "."));
        if (isNaN(val) || val >= 4.0) return false;
      }
      if (!q) return true;
      return `${r.title || ""} ${r.category || ""} ${r.address || ""} ${r.phone || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, leadFilter, searchQ]);

  return (
    <div className="space-y-5">
      {/* Barra superior limpa */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3 flex-1 min-w-[240px]">
          <select
            id="an-sel"
            value={selectedId || "__all__"}
            onChange={(e) => setSelectedId(e.target.value)}
            className="flex-1 max-w-xl h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 outline-none focus:bg-white focus:border-blue-600"
          >
            {withData.map((j) => (
              <option key={j.ID} value={j.ID}>
                {j.Name} · {(j.Progress?.places || 0).toLocaleString("pt-BR")} empresas
              </option>
            ))}
            <option value="__all__">Todas as buscas — visão geral ({jobs.length})</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedJob && (
            <>
              <div className="inline-flex p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setViewMode("charts")}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition ${
                    viewMode === "charts"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
                  Gráficos
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition ${
                    viewMode === "table"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5 text-blue-600" />
                  Empresas ({rows?.length || 0})
                </button>
              </div>

              <Link
                href={`/mapa?job=${selectedJob.ID}`}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                Mapa
              </Link>
              <Link
                href={`/whatsapp?job=${selectedJob.ID}`}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                WhatsApp
              </Link>
              <button
                type="button"
                onClick={() => downloadJobFile(selectedJob, "leads")}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              loadJobs(false);
              if (selectedId && selectedId !== "__all__") {
                const cur = selectedId;
                setSelectedId("__all__");
                setTimeout(() => setSelectedId(cur), 20);
              }
            }}
            title="Atualizar dados"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Visão Geral (quando o usuário seleciona Todas as buscas) */}
      {(selectedId === "__all__" || !selectedId) && (
        <>
          {jobs.length === 0 ? (
            <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Nenhuma busca realizada ainda
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Inicie sua primeira busca de empresas para visualizar gráficos de cobertura,
                avaliações e oportunidades comerciais.
              </p>
              <Link
                href="/buscar"
                className="inline-flex items-center h-10 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold"
              >
                Ir para Buscar Empresas
              </Link>
            </div>
          ) : (
            (() => {
              const tot = jobs.reduce((a, j) => a + (j.Progress?.places || 0), 0);
              const done = jobs.filter((j) => j.Status === "ok").length;
              const work = jobs.filter((j) => j.Status === "working").length;
              const pend = jobs.filter((j) => j.Status === "pending").length;
              const fail = jobs.filter((j) => j.Status === "failed").length;
              const maxP = Math.max(1, ...jobs.map((j) => j.Progress?.places || 0));
              return (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      ["Total de buscas", String(jobs.length), `${done} concluída(s)`],
                      ["Empresas encontradas", tot.toLocaleString("pt-BR"), `média ${Math.round(tot / jobs.length)}/busca`],
                      ["Taxa de sucesso", `${pct(done, jobs.length)}%`, `${fail} com falha`],
                      ["Em processamento", String(work + pend), `${work} rodando · ${pend} na fila`],
                    ].map(([l, v, s]) => (
                      <div key={l} className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs">
                        <div className="text-xs font-medium text-slate-500">{l}</div>
                        <div className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">{v}</div>
                        <div className="mt-1 text-[11px] text-slate-400">{s}</div>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <DonutCard
                      title="Status das buscas"
                      meta={`${jobs.length} total`}
                      centerVal={String(jobs.length)}
                      centerLbl="BUSCAS"
                      slices={[
                        { label: "Concluídas", value: done, color: "#059669" },
                        { label: "Em andamento", value: work, color: "#d97706" },
                        { label: "Na fila", value: pend, color: "#94a3b8" },
                        { label: "Com falha", value: fail, color: "#dc2626" },
                      ]}
                    />
                    <BarCard
                      title="Empresas encontradas por busca"
                      meta="clique para abrir o Raio-X"
                      rows={jobs.slice(0, 10).map((j) => {
                        const p = j.Progress?.places || 0;
                        return {
                          label: j.Name,
                          display: `${p.toLocaleString("pt-BR")} empresas`,
                          pct: Math.round((p / maxP) * 100),
                          color: j.Status === "failed" ? "#dc2626" : "#2563eb",
                          onClick: () => setSelectedId(j.ID),
                        };
                      })}
                    />
                  </div>
                </>
              );
            })()
          )}
        </>
      )}

      {/* Detalhe da busca selecionada */}
      {selectedId && selectedId !== "__all__" && loadingRows && (
        <div className="rounded-2xl bg-white border border-slate-200/80 p-8 text-center text-sm text-slate-500">
          Carregando Raio-X das empresas…
        </div>
      )}

      {selectedId && selectedId !== "__all__" && !loadingRows && rows && rows.length === 0 && (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-2">
          <h3 className="font-display text-base font-bold text-slate-900">Sem resultados ainda</h3>
          <p className="text-sm text-slate-500">Aguarde a mineração avançar e clique em Atualizar.</p>
        </div>
      )}

      {selectedId && selectedId !== "__all__" && !loadingRows && rows && rows.length > 0 && (() => {
        const n = rows.length;
        const has = (f: string) => rows.filter((r) => (r[f] || "").trim()).length;
        const ph = has("phone");
        const em = has("emails");
        const ws = has("website");
        const ns = n - ws;
        const sk: [string, string][] = [
          ["instagram", "Instagram"],
          ["facebook", "Facebook"],
          ["linkedin", "LinkedIn"],
          ["tiktok", "TikTok"],
          ["youtube", "YouTube"],
          ["x", "X (Twitter)"],
        ];
        const soc = rows.filter((r) => sk.some(([k]) => (r[k] || "").trim())).length;
        const rts = rows
          .map((r) => parseFloat(String(r.review_rating || "").replace(",", ".")))
          .filter((v) => !isNaN(v) && v > 0);
        const avg = rts.length
          ? (rts.reduce((a, b) => a + b, 0) / rts.length).toFixed(2).replace(".", ",")
          : "—";
        const totRev = rows.reduce(
          (a, r) => a + (parseInt(String(r.review_count || "").replace(/\D+/g, ""), 10) || 0),
          0
        );
        const cm = new Map<string, number>();
        for (const r of rows) {
          const c = (r.category || "").trim() || "Sem categoria";
          cm.set(c, (cm.get(c) || 0) + 1);
        }
        const topCats = [...cm.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7);
        const maxCat = topCats.length ? topCats[0][1] : 1;

        return (
          <>
            {/* KPIs limpos */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                {
                  label: "Empresas analisadas",
                  value: n.toLocaleString("pt-BR"),
                  sub: "leads nesta busca",
                  icon: Building2,
                  iconCls: "bg-blue-50 text-blue-600",
                },
                {
                  label: "Com telefone",
                  value: `${pct(ph, n)}%`,
                  sub: `${ph.toLocaleString("pt-BR")} empresas`,
                  icon: Phone,
                  iconCls: "bg-emerald-50 text-emerald-600",
                },
                {
                  label: "Com e-mail",
                  value: `${pct(em, n)}%`,
                  sub: `${em.toLocaleString("pt-BR")} empresas`,
                  icon: Mail,
                  iconCls: "bg-slate-100 text-slate-600",
                },
                {
                  label: "Sem site (Oportunidade)",
                  value: `${pct(ns, n)}%`,
                  sub: `${ns.toLocaleString("pt-BR")} empresas`,
                  icon: Globe,
                  iconCls: "bg-amber-50 text-amber-600",
                },
                {
                  label: "Nota média",
                  value: avg,
                  sub: `${totRev.toLocaleString("pt-BR")} avaliações`,
                  icon: Star,
                  iconCls: "bg-amber-50 text-amber-500",
                },
              ].map((k) => {
                const Icon = k.icon;
                return (
                  <div
                    key={k.label}
                    className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 truncate">{k.label}</div>
                      <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
                        {k.value}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400 truncate">{k.sub}</div>
                    </div>
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${k.iconCls}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                );
              })}
            </div>

            {viewMode === "charts" ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <DonutCard
                  title="Presença digital (site oficial)"
                  meta={`${n} empresas`}
                  centerVal={`${pct(ws, n)}%`}
                  centerLbl="COM SITE"
                  slices={[
                    { label: "Com website cadastrado", value: ws, color: "#2563eb" },
                    { label: "Sem website (oportunidade)", value: ns, color: "#d97706" },
                  ]}
                />
                <BarCard
                  title="Cobertura de canais de contato"
                  meta={`${n} empresas`}
                  rows={[
                    { label: "Telefone / WhatsApp", display: `${ph} (${pct(ph, n)}%)`, pct: pct(ph, n), color: "#059669" },
                    { label: "Website oficial", display: `${ws} (${pct(ws, n)}%)`, pct: pct(ws, n), color: "#2563eb" },
                    { label: "Redes sociais (1+)", display: `${soc} (${pct(soc, n)}%)`, pct: pct(soc, n), color: "#6366f1" },
                    { label: "E-mail comercial", display: `${em} (${pct(em, n)}%)`, pct: pct(em, n), color: "#0ea5e9" },
                    { label: "Sem website (oportunidade)", display: `${ns} (${pct(ns, n)}%)`, pct: pct(ns, n), color: "#d97706" },
                  ]}
                />
                <BarCard
                  title="Distribuição de avaliações no Google"
                  meta={`${rts.length} avaliadas`}
                  rows={[
                    { label: "4,5 a 5,0 estrelas", display: `${rts.filter((v) => v >= 4.5).length} (${pct(rts.filter((v) => v >= 4.5).length, n)}%)`, pct: pct(rts.filter((v) => v >= 4.5).length, n), color: "#059669" },
                    { label: "4,0 a 4,4 estrelas", display: `${rts.filter((v) => v >= 4 && v < 4.5).length} (${pct(rts.filter((v) => v >= 4 && v < 4.5).length, n)}%)`, pct: pct(rts.filter((v) => v >= 4 && v < 4.5).length, n), color: "#2563eb" },
                    { label: "3,5 a 3,9 estrelas", display: `${rts.filter((v) => v >= 3.5 && v < 4).length} (${pct(rts.filter((v) => v >= 3.5 && v < 4).length, n)}%)`, pct: pct(rts.filter((v) => v >= 3.5 && v < 4).length, n), color: "#d97706" },
                    { label: "Abaixo de 3,5", display: `${rts.filter((v) => v < 3.5).length} (${pct(rts.filter((v) => v < 3.5).length, n)}%)`, pct: pct(rts.filter((v) => v < 3.5).length, n), color: "#dc2626" },
                    { label: "Sem avaliação", display: `${n - rts.length} (${pct(n - rts.length, n)}%)`, pct: pct(n - rts.length, n), color: "#94a3b8" },
                  ]}
                />
                <BarCard
                  title="Principais categorias encontradas"
                  meta={`${cm.size} categorias`}
                  rows={topCats.map(([c, cnt]) => ({
                    label: c,
                    display: `${cnt} (${pct(cnt, n)}%)`,
                    pct: Math.round((cnt / maxCat) * 100),
                  }))}
                />
                <BarCard
                  wide
                  title="Redes sociais identificadas nos sites"
                  meta={`${soc} empresas com perfil`}
                  rows={sk.map(([k, lbl]) => {
                    const cnt = has(k);
                    return { label: lbl, display: `${cnt} (${pct(cnt, n)}%)`, pct: pct(cnt, n) };
                  })}
                />
              </div>
            ) : (
              /* Lista filtrável de empresas / oportunidades */
              <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["all", `Todas (${n})`],
                        ["no_site", `Sem site (${ns})`],
                        ["phone", `Com telefone (${ph})`],
                        ["email", `Com e-mail (${em})`],
                        ["low_rating", "Nota < 4,0"],
                      ] as [LeadFilter, string][]
                    ).map(([key, lbl]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setLeadFilter(key)}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold transition ${
                          leadFilter === key
                            ? "bg-blue-600 text-white"
                            : "bg-slate-50 border border-slate-200 text-slate-600 hover:border-blue-300"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 w-64 max-w-full">
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      placeholder="Buscar empresa, categoria…"
                      className="bg-transparent text-xs outline-none w-full"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-50/95 backdrop-blur-xs border-b border-slate-100">
                      <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-3 pl-5 pr-4">Empresa</th>
                        <th className="py-3 pr-4">Telefone</th>
                        <th className="py-3 pr-4">Nota</th>
                        <th className="py-3 pr-5 text-right">Presença</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredTableRows.slice(0, 150).map((r, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 pl-5 pr-4">
                            <div className="font-semibold text-slate-900">{r.title || "Sem nome"}</div>
                            <div className="text-[11px] text-slate-400 truncate max-w-md">
                              {r.category || "Sem categoria"}
                              {r.address ? ` · ${r.address}` : ""}
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-mono text-slate-700 whitespace-nowrap">
                            {r.phone || "—"}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            {r.review_rating ? (
                              <span className="font-semibold text-amber-600">
                                ★ {r.review_rating}{" "}
                                <span className="font-normal text-slate-400">
                                  ({r.review_count || 0})
                                </span>
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 pr-5 text-right whitespace-nowrap">
                            {(r.website || "").trim() ? (
                              <a
                                href={
                                  r.website!.startsWith("http")
                                    ? r.website
                                    : `https://${r.website}`
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold"
                              >
                                Site <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold">
                                Sem site
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {filteredTableRows.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-10 text-center text-slate-400">
                            Nenhuma empresa encontrada com esse filtro.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        );
      })()}
    </div>
  );
}

export default function AnalisesPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Carregando…</div>}>
      <AnalisesInner />
    </Suspense>
  );
}
