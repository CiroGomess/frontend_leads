"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownAZ,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  Search,
  Star,
  X,
} from "lucide-react";
import { JobItem, LeadRow, apiFetch } from "@/lib/api";
import type { GeoCompany } from "@/components/CompaniesMap";

const CompaniesMap = dynamic(() => import("@/components/CompaniesMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[560px] lg:h-[640px] rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-sm text-slate-500">
      Carregando mapa interativo…
    </div>
  ),
});

type FilterMode = "all" | "no_site" | "has_site" | "has_phone";

function MapaInner() {
  const searchParams = useSearchParams();
  const initialJob = searchParams.get("job") || "";
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJob);
  const [rows, setRows] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [sortByName, setSortByName] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<JobItem[] | null>("/api/v1/jobs")
      .then((list) => {
        const valid = (list || []).filter(
          (j) => j.Status !== "pending" || (j.Progress?.places || 0) > 0
        );
        setJobs(valid);
        if (!initialJob && valid.length > 0) {
          setSelectedJobId(valid[0].ID);
        }
      })
      .catch(() => {});
  }, [initialJob]);

  useEffect(() => {
    if (!selectedJobId) {
      setRows([]);
      return;
    }
    setLoading(true);
    setSelectedIdx(null);
    apiFetch<LeadRow[]>(`/api/v1/jobs/${selectedJobId}/download?format=json`)
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [selectedJobId]);

  const geoCompanies = useMemo<GeoCompany[]>(() => {
    const q = query.trim().toLowerCase();
    const out: GeoCompany[] = [];
    rows.forEach((row, idx) => {
      const lat = parseFloat(String(row.latitude || "").replace(",", "."));
      const lon = parseFloat(String(row.longitude || "").replace(",", "."));
      if (isNaN(lat) || isNaN(lon) || (lat === 0 && lon === 0)) return;

      const hasSite = Boolean((row.website || "").trim());
      const hasPhone = Boolean((row.phone || "").trim());
      if (filterMode === "no_site" && hasSite) return;
      if (filterMode === "has_site" && !hasSite) return;
      if (filterMode === "has_phone" && !hasPhone) return;

      if (q) {
        const hay = `${row.title || ""} ${row.category || ""} ${row.address || ""} ${row.phone || ""}`.toLowerCase();
        if (!hay.includes(q)) return;
      }
      out.push({ idx, lat, lon, row });
    });
    if (sortByName) {
      out.sort((a, b) =>
        (a.row.title || "").localeCompare(b.row.title || "", "pt-BR", { sensitivity: "base" })
      );
    }
    return out;
  }, [rows, query, filterMode, sortByName]);

  return (
    <div className="space-y-5">
      {/* Barra de controles */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 min-w-[240px] flex-1 max-w-md"
          >
            {jobs.length === 0 ? (
              <option value="">Nenhuma busca com resultados ainda</option>
            ) : (
              jobs.map((j) => (
                <option key={j.ID} value={j.ID}>
                  {j.Name} · {j.Progress?.places || 0} empresas
                </option>
              ))
            )}
          </select>

          <div className="flex items-center h-10 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar empresa ou rua…"
              className="bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "Todas"],
              ["no_site", "Sem site"],
              ["has_site", "Com site"],
              ["has_phone", "Com telefone"],
            ] as [FilterMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setFilterMode(mode);
                setSelectedIdx(null);
              }}
              className={`h-8 px-3 rounded-full text-xs font-semibold border transition ${
                filterMode === mode
                  ? "bg-blue-50 border-blue-300 text-blue-700"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Legenda + contador */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <div>
          Exibindo <strong className="text-slate-900">{geoCompanies.length}</strong> empresa(s)
          localizadas no mapa {loading ? "· carregando…" : ""}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Com site
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Sem site (oportunidade)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Selecionada
          </span>
        </div>
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <MapPin className="w-5 h-5" />
          </div>
          <h3 className="font-display text-base font-bold text-slate-900">
            Nenhuma empresa para exibir no mapa ainda
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Faça uma busca em &ldquo;Buscar Empresas&rdquo; e volte aqui para ver a localização
            exata de cada empresa gratuitamente no mapa interativo.
          </p>
          <Link
            href="/buscar"
            className="inline-flex items-center h-10 px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold"
          >
            Ir para Buscar Empresas
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
          {/* Lista lateral clicável */}
          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-3.5 border-b border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Empresas ({geoCompanies.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSortByName((v) => !v)}
                  title="Ordenar empresas por nome (A–Z)"
                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition ${
                    sortByName
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <ArrowDownAZ className="w-3.5 h-3.5" />
                  A–Z
                </button>
              </div>
              <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 transition">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrar por nome, rua ou telefone…"
                  className="bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none w-full"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Limpar busca"
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-[545px] overflow-y-auto divide-y divide-slate-100">
              {geoCompanies.map((c) => {
                const r = c.row;
                const isSel = c.idx === selectedIdx;
                const hasSite = Boolean((r.website || "").trim());
                const mapsUrl =
                  r.link && /^https?:\/\//i.test(r.link)
                    ? r.link
                    : `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lon}`;
                return (
                  <div
                    key={c.idx}
                    onClick={() => setSelectedIdx(c.idx)}
                    className={`p-4 cursor-pointer transition space-y-1.5 ${
                      isSel ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm text-slate-900 leading-snug">
                        {r.title || "Sem nome"}
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          hasSite
                            ? "bg-blue-50 text-blue-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {hasSite ? "Com site" : "Sem site"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      {r.category && <span className="truncate">{r.category}</span>}
                      {r.review_rating && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold shrink-0">
                          <Star className="w-3 h-3 fill-amber-500" /> {r.review_rating}
                        </span>
                      )}
                    </div>
                    {r.address && (
                      <div className="text-xs text-slate-500 line-clamp-2">{r.address}</div>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-600">
                      {r.phone && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3 text-emerald-600" /> {r.phone}
                        </span>
                      )}
                      {r.emails && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <Mail className="w-3 h-3" /> E-mail
                        </span>
                      )}
                      {hasSite && (
                        <span className="inline-flex items-center gap-1 text-blue-600">
                          <Globe className="w-3 h-3" /> Site
                        </span>
                      )}
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="ml-auto inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                      >
                        Google Maps <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
              {!loading && geoCompanies.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  Nenhuma empresa corresponde ao filtro selecionado.
                </div>
              )}
            </div>
          </div>

          {/* Mapa Leaflet gratuito */}
          <CompaniesMap
            companies={geoCompanies}
            selectedIdx={selectedIdx}
            onSelect={setSelectedIdx}
          />
        </div>
      )}
    </div>
  );
}

export default function MapaPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Carregando mapa…</div>}>
      <MapaInner />
    </Suspense>
  );
}
