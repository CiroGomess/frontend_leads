"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  ChevronDown,
  Crosshair,
  Download,
  Globe,
  Hash,
  Mail,
  MapPin,
  MessageCircle,
  Play,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import {
  CityOption,
  JobItem,
  apiFetch,
  downloadJobFile,
  foldText,
} from "@/lib/api";

const RadiusPickerMap = dynamic(() => import("@/components/RadiusPickerMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[380px] rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-500">
      Carregando mapa interativo para marcação de raio…
    </div>
  ),
});

function radiusToZoom(meters: number): number {
  if (meters <= 600) return 16;
  if (meters <= 1500) return 15;
  if (meters <= 3500) return 14;
  if (meters <= 7000) return 13;
  if (meters <= 15000) return 12;
  if (meters <= 30000) return 11;
  return 10;
}

function formatRadius(meters: number): string {
  return meters >= 1000
    ? `${(meters / 1000).toFixed(meters % 1000 === 0 ? 0 : 1)} km`
    : `${meters} m`;
}

const QUICK_NICHES = ["Dentistas", "Advogados", "Imobiliárias", "Clínicas de estética", "Academias"];
const RESULT_PRESETS = [20, 50, 100, 200, 500];
const RADIUS_PRESETS = [500, 1000, 2000, 5000, 10000, 20000, 50000];

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Na fila", cls: "bg-slate-100 text-slate-600" },
  working: { label: "Buscando", cls: "bg-amber-50 text-amber-700" },
  ok: { label: "Concluída", cls: "bg-emerald-50 text-emerald-700" },
  failed: { label: "Falhou", cls: "bg-red-50 text-red-600" },
};

export default function BuscarPage() {
  const { user } = useAuth();
  const [types, setTypes] = useState<string[]>([]);
  const [jobs, setJobs] = useState<JobItem[]>([]);

  const [whatInput, setWhatInput] = useState("");
  const [whatOpen, setWhatOpen] = useState(false);
  const [selectedWhats, setSelectedWhats] = useState<string[]>([]);

  const [whereInput, setWhereInput] = useState("");
  const [whereOpen, setWhereOpen] = useState(false);
  const [cityOpts, setCityOpts] = useState<CityOption[]>([]);
  const [addressOpts, setAddressOpts] = useState<CityOption[]>([]);
  const [loadingAddr, setLoadingAddr] = useState(false);
  const [selectedWheres, setSelectedWheres] = useState<CityOption[]>([]);

  const [useRadiusMap, setUseRadiusMap] = useState(false);
  const [pinLat, setPinLat] = useState(-23.55052);
  const [pinLon, setPinLon] = useState(-46.633308);
  const [pinLabel, setPinLabel] = useState("São Paulo, SP");
  const [radiusMeters, setRadiusMeters] = useState(2000);

  // Total máximo de empresas que o usuário quer puxar (0 = sem limite manual)
  const [maxResults, setMaxResults] = useState(100);

  const [collectEmail, setCollectEmail] = useState(true);
  const [collectSocials, setCollectSocials] = useState(true);
  const [browserSites, setBrowserSites] = useState(false);
  const [verifyEmails, setVerifyEmails] = useState(false);

  const [zoom, setZoom] = useState(15);
  const [lang, setLang] = useState("pt");
  const [country, setCountry] = useState("");
  const [depth, setDepth] = useState(5);
  const [maxTime, setMaxTime] = useState(600);
  const [reviews, setReviews] = useState(0);
  const [proxiesText, setProxiesText] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [filterText, setFilterText] = useState("");
  const [exportModalJob, setExportModalJob] = useState<JobItem | null>(null);
  const [deleteModalJob, setDeleteModalJob] = useState<JobItem | null>(null);
  const [deletingJob, setDeletingJob] = useState(false);
  const cityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const geoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("ml-prefs") || "{}");
      if (p.depth) setDepth(p.depth);
      if (p.zoom) setZoom(p.zoom);
      if (p.lang) setLang(p.lang);
      if (typeof p.email === "boolean") setCollectEmail(p.email);
      if (typeof p.socials === "boolean") setCollectSocials(p.socials);
      const qNicho = new URLSearchParams(window.location.search).get("nicho");
      if (qNicho) setSelectedWhats((prev) => (prev.includes(qNicho) ? prev : [...prev, qNicho]));
    } catch {}
  }, []);

  useEffect(() => {
    apiFetch<string[]>("/api/v1/types")
      .then((list) => setTypes(list || []))
      .catch(() => {});
  }, []);

  const loadJobs = () => {
    apiFetch<JobItem[] | null>("/api/v1/jobs")
      .then((list) => setJobs(list || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadJobs();
    const id = setInterval(loadJobs, 3000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!whereOpen) return;
    const q = whereInput.trim();
    if (cityTimer.current) clearTimeout(cityTimer.current);
    cityTimer.current = setTimeout(() => {
      apiFetch<CityOption[]>(`/api/v1/cities?q=${encodeURIComponent(q)}`)
        .then((res) => setCityOpts((res || []).map((c) => ({ ...c, kind: "city" }))))
        .catch(() => {});
    }, 120);

    if (geoTimer.current) clearTimeout(geoTimer.current);
    if (q.length < 3) {
      setAddressOpts([]);
      setLoadingAddr(false);
      return;
    }
    setLoadingAddr(true);
    geoTimer.current = setTimeout(() => {
      apiFetch<CityOption[]>(`/api/v1/geocode?q=${encodeURIComponent(q)}`)
        .then((res) => setAddressOpts((res || []).map((a) => ({ ...a, kind: "address" }))))
        .catch(() => setAddressOpts([]))
        .finally(() => setLoadingAddr(false));
    }, 380);
  }, [whereInput, whereOpen]);

  const combinedLocationOpts = useMemo(() => {
    const seen = new Set<string>();
    const out: CityOption[] = [];
    // No modo Raio ou quando parece endereço (contém vírgula, número ou "rua/av"), prioriza ruas/endereços
    const looksLikeStreet =
      useRadiusMap ||
      /\d|,|\b(rua|r\.|av\.|avenida|alameda|travessa|estrada|rodovia|pra[cç]a|bairro|cep)\b/i.test(
        whereInput
      );
    const ordered = looksLikeStreet
      ? [...addressOpts, ...cityOpts]
      : [...cityOpts.slice(0, 8), ...addressOpts];
    for (const item of ordered) {
      const k = `${item.label.toLowerCase()}|${item.lat.slice(0, 6)}|${item.lon.slice(0, 6)}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    }
    return out;
  }, [cityOpts, addressOpts, useRadiusMap, whereInput]);

  const whatOpts = useMemo(() => {
    const raw = whatInput.trim();
    const q = foldText(raw);
    const hits = types.filter((t) => foldText(t).includes(q));
    const starts = hits.filter((t) => foldText(t).startsWith(q));
    const merged = [...starts, ...hits.filter((t) => !starts.includes(t))]
      .slice(0, 40)
      .map((label) => ({ label, display: label }));
    if (raw && !hits.some((t) => foldText(t) === q)) {
      merged.push({ label: raw, display: `Usar termo personalizado: "${raw}"` });
    }
    return merged;
  }, [types, whatInput]);

  function addWhat(label: string) {
    if (!selectedWhats.includes(label)) setSelectedWhats((prev) => [...prev, label]);
    setWhatInput("");
    setWhatOpen(false);
    setFeedback(null);
  }

  function addWhere(c: CityOption) {
    const latN = parseFloat(c.lat);
    const lonN = parseFloat(c.lon);
    if (!isNaN(latN) && !isNaN(lonN)) {
      setPinLat(latN);
      setPinLon(lonN);
      setPinLabel(c.label);
    }
    if (!useRadiusMap && !selectedWheres.some((w) => w.label === c.label)) {
      setSelectedWheres((prev) => [...prev, c]);
    }
    setWhereInput("");
    setWhereOpen(false);
    setFeedback(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (whatInput.trim()) {
      setFeedback({ text: `"${whatInput.trim()}" ainda não foi selecionado na lista.`, ok: false });
      return;
    }
    if (!useRadiusMap && whereInput.trim()) {
      setFeedback({ text: `"${whereInput.trim()}" ainda não foi selecionado na lista.`, ok: false });
      return;
    }
    if (!selectedWhats.length) {
      setFeedback({ text: "Selecione pelo menos um segmento de empresa.", ok: false });
      return;
    }
    if (!useRadiusMap && !selectedWheres.length) {
      setFeedback({
        text: "Selecione pelo menos uma cidade ou ative o modo Marcar Raio no Mapa.",
        ok: false,
      });
      return;
    }

    setSubmitting(true);
    const proxies = proxiesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    let started = 0;

    try {
      const l = lang.trim().toLowerCase() || "pt";
      const prep = l === "pt" ? " em " : " in ";
      const targets: CityOption[] = useRadiusMap
        ? [
            {
              label: `${pinLabel} (raio ${formatRadius(radiusMeters)})`,
              lat: String(pinLat),
              lon: String(pinLon),
              country: country.trim().toLowerCase() || "br",
            },
          ]
        : selectedWheres;

      const safeMax = Math.max(0, Math.min(5000, Number(maxResults) || 0));
      const effectiveDepth =
        safeMax > 0 ? Math.max(Number(depth) || 1, Math.ceil(safeMax / 18) + 1) : Number(depth) || 5;

      for (const c of targets) {
        const keywords = useRadiusMap
          ? selectedWhats.map((w) => w)
          : selectedWhats.map((w) => `${w}${prep}${c.label}`);
        const nameBase = useRadiusMap ? `${selectedWhats[0]} — ${c.label}` : keywords[0];
        const name = (
          nameBase + (selectedWhats.length > 1 ? ` +${selectedWhats.length - 1} mais` : "")
        ).slice(0, 200);
        const body: Record<string, unknown> = {
          name,
          keywords,
          lang: l,
          country: country.trim().toLowerCase() || c.country.toLowerCase(),
          lat: c.lat,
          lon: c.lon,
          zoom: useRadiusMap ? radiusToZoom(radiusMeters) : Number(zoom) || 15,
          radius: useRadiusMap ? radiusMeters : undefined,
          max_results: safeMax,
          depth: effectiveDepth,
          max_time: Number(maxTime) || 600,
          email: collectEmail,
          socials: collectSocials,
          browser_sites: browserSites,
          verify_emails: verifyEmails,
          reviews_max: Number(reviews) || 0,
        };
        if (proxies.length) body.proxies = proxies;
        await apiFetch("/api/v1/jobs", { method: "POST", body: JSON.stringify(body) });
        started++;
      }
      setFeedback({
        text:
          started === 1
            ? `Mineração iniciada${safeMax > 0 ? ` (meta de até ${safeMax} empresas)` : ""}! Os leads serão salvos automaticamente no banco.`
            : `${started} minerações iniciadas em sequência.`,
        ok: true,
      });
      loadJobs();
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Erro ao iniciar busca.",
        ok: false,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDeleteJob() {
    if (!deleteModalJob) return;
    setDeletingJob(true);
    try {
      await apiFetch(`/api/v1/jobs/${deleteModalJob.ID}`, { method: "DELETE" });
      setDeleteModalJob(null);
      loadJobs();
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Erro ao excluir busca.",
        ok: false,
      });
    } finally {
      setDeletingJob(false);
    }
  }

  const filteredJobs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return q ? jobs.filter((j) => j.Name.toLowerCase().includes(q)) : jobs;
  }, [jobs, filterText]);

  const totalEmpresas = jobs.reduce((a, j) => a + (j.Progress?.places || 0), 0);

  const summaryText = useMemo(() => {
    const nicho = selectedWhats.length
      ? selectedWhats.length === 1
        ? selectedWhats[0]
        : `${selectedWhats[0]} +${selectedWhats.length - 1}`
      : "Escolha um segmento";
    const local = useRadiusMap
      ? `${pinLabel} · raio ${formatRadius(radiusMeters)}`
      : selectedWheres.length
      ? selectedWheres.length === 1
        ? selectedWheres[0].label
        : `${selectedWheres[0].label} +${selectedWheres.length - 1}`
      : "Escolha a localização";
    const qtd = maxResults > 0 ? `até ${maxResults} empresas` : "sem limite fixo";
    return `${nicho} · ${local} · ${qtd}`;
  }, [selectedWhats, useRadiusMap, pinLabel, radiusMeters, selectedWheres, maxResults]);

  return (
    <div className="space-y-6">
      {/* CARD PRINCIPAL: NOVA BUSCA DE EMPRESAS */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Cabeçalho limpo */}
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Nova busca de empresas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Escolha o segmento, a região e quantas empresas deseja coletar.
            </p>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setUseRadiusMap(false)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition ${
                !useRadiusMap
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              Por Cidade
            </button>
            <button
              type="button"
              onClick={() => setUseRadiusMap(true)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition ${
                useRadiusMap
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 text-blue-600" />
              Raio no Mapa
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* LINHA 1: O QUÊ + ONDE (fluxo natural lado a lado, sem caixas aninhadas) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Segmento */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                O que buscar (segmento)
              </label>
              <div className="relative">
                <div className="flex items-center h-11 px-3.5 gap-2.5 rounded-xl bg-slate-50/70 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/10 transition">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    value={whatInput}
                    onFocus={() => setWhatOpen(true)}
                    onBlur={() => setTimeout(() => setWhatOpen(false), 150)}
                    onChange={(e) => {
                      setWhatInput(e.target.value);
                      setWhatOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && whatOpts.length > 0) {
                        e.preventDefault();
                        addWhat(whatOpts[0].label);
                      }
                    }}
                    placeholder="Ex.: Dentistas, Advogados, Imobiliárias"
                    className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                  />
                </div>
                {whatOpen && whatOpts.length > 0 && (
                  <ul className="absolute z-30 left-0 right-0 mt-1.5 max-h-60 overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-xl p-1.5 space-y-0.5">
                    {whatOpts.map((opt) => (
                      <li
                        key={opt.label}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addWhat(opt.label);
                        }}
                        className="px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer font-medium"
                      >
                        {opt.display}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {selectedWhats.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedWhats.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setSelectedWhats((prev) => prev.filter((x) => x !== w))}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition"
                    >
                      {w} <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {QUICK_NICHES.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => addWhat(n)}
                      className="h-6 px-2.5 rounded-full bg-slate-50 border border-slate-200/80 text-[11px] font-medium text-slate-500 hover:border-blue-300 hover:text-blue-600 transition"
                    >
                      + {n}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Onde buscar */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {useRadiusMap
                  ? "Ir para uma rua, bairro ou cidade no mapa"
                  : "Onde buscar (cidade, bairro ou rua)"}
              </label>
              <div className="relative">
                <div className="flex items-center h-11 px-3.5 gap-2.5 rounded-xl bg-slate-50/70 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/10 transition">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    value={whereInput}
                    onFocus={() => setWhereOpen(true)}
                    onBlur={() => setTimeout(() => setWhereOpen(false), 180)}
                    onChange={(e) => {
                      setWhereInput(e.target.value);
                      setWhereOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && combinedLocationOpts.length > 0) {
                        e.preventDefault();
                        addWhere(combinedLocationOpts[0]);
                      }
                    }}
                    placeholder={
                      useRadiusMap
                        ? "Ex.: Av. Paulista, 1000, São Paulo ou Rua das Flores, João Pessoa"
                        : "Ex.: São Paulo, Av. Paulista, Bairro Manaíra ou CEP"
                    }
                    className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 outline-none"
                  />
                  {loadingAddr && (
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-blue-600 border-t-transparent animate-spin shrink-0" />
                  )}
                </div>
                {whereOpen && (combinedLocationOpts.length > 0 || loadingAddr) && (
                  <ul className="absolute z-30 left-0 right-0 mt-1.5 max-h-64 overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-xl p-1.5 space-y-0.5">
                    {combinedLocationOpts.map((c, idx) => (
                      <li
                        key={`${c.label}-${idx}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addWhere(c);
                        }}
                        className="px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 cursor-pointer flex items-center justify-between gap-2"
                      >
                        <span className="font-medium truncate">{c.label}</span>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            c.kind === "address"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {c.kind === "address" ? "Rua / Endereço" : "Cidade"}
                        </span>
                      </li>
                    ))}
                    {loadingAddr && combinedLocationOpts.length === 0 && (
                      <li className="px-3 py-2 text-xs text-slate-400">
                        Buscando ruas e endereços…
                      </li>
                    )}
                  </ul>
                )}
              </div>

              {!useRadiusMap && selectedWheres.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedWheres.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() =>
                        setSelectedWheres((prev) => prev.filter((x) => x.label !== c.label))
                      }
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition"
                    >
                      {c.label} <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}

              {useRadiusMap && (
                <div className="pt-1 text-[11px] text-slate-500">
                  Centro atual: <strong className="text-slate-700">{pinLabel}</strong> · Raio{" "}
                  <strong className="text-blue-600">{formatRadius(radiusMeters)}</strong>
                </div>
              )}
            </div>
          </div>

          {/* MAPA DE RAIO (aparece apenas quando o modo Raio no Mapa está ativo) */}
          {useRadiusMap && (
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Clique no mapa ou arraste o pin azul para definir a área
                </span>
                <div className="flex flex-wrap gap-1">
                  {RADIUS_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRadiusMeters(m)}
                      className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition ${
                        radiusMeters === m
                          ? "bg-blue-600 text-white"
                          : "bg-white border border-slate-200 text-slate-600 hover:border-blue-300"
                      }`}
                    >
                      {formatRadius(m)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-400">500 m</span>
                <input
                  type="range"
                  min={500}
                  max={50000}
                  step={500}
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(Number(e.target.value))}
                  className="flex-1 accent-blue-600 cursor-pointer"
                />
                <span className="text-[11px] text-slate-400">50 km</span>
                <span className="font-mono text-xs font-bold text-blue-700 w-14 text-right">
                  {formatRadius(radiusMeters)}
                </span>
              </div>

              <RadiusPickerMap
                lat={pinLat}
                lon={pinLon}
                radiusMeters={radiusMeters}
                onChangePoint={(la, lo) => {
                  setPinLat(la);
                  setPinLon(lo);
                  setPinLabel(`Ponto ${la.toFixed(3)}, ${lo.toFixed(3)}`);
                }}
              />
            </div>
          )}

          {/* LINHA 2: QUANTIDADE DE EMPRESAS + CONTATOS EXTRAS (limpo e compacto) */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 items-center">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Quantidade de empresas
                </span>
                <span className="text-[11px] font-medium text-slate-400">
                  {maxResults > 0 ? `Para ao atingir ${maxResults}` : "Busca o máximo possível"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-0.5">
                  {RESULT_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMaxResults(n)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold transition ${
                        maxResults === n
                          ? "bg-white text-blue-600 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setMaxResults(0)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold transition ${
                      maxResults === 0
                        ? "bg-white text-blue-600 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Máx
                  </button>
                </div>
                <div className="flex items-center h-10 px-2.5 gap-1 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600">
                  <Hash className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={maxResults}
                    onChange={(e) =>
                      setMaxResults(Math.max(0, Math.min(5000, Number(e.target.value) || 0)))
                    }
                    title="Quantidade personalizada (0 = máximo)"
                    className="w-14 bg-transparent font-mono text-xs font-bold text-slate-900 outline-none text-right"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Enriquecer automaticamente
              </span>
              <div className="flex flex-wrap gap-2">
                <label
                  className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    collectEmail
                      ? "bg-blue-50/70 border-blue-200 text-blue-700"
                      : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={collectEmail}
                    onChange={(e) => setCollectEmail(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  <Mail className="w-3.5 h-3.5" />
                  E-mails comerciais
                </label>

                <label
                  className={`inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                    collectSocials
                      ? "bg-blue-50/70 border-blue-200 text-blue-700"
                      : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={collectSocials}
                    onChange={(e) => setCollectSocials(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  <Share2 className="w-3.5 h-3.5" />
                  Redes sociais
                </label>
              </div>
            </div>
          </div>

          {/* Opções avançadas recolhidas por padrão (inclui JS, MX, idioma, proxies) */}
          {showAdvanced && (
            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-4">
              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={browserSites}
                    onChange={(e) => setBrowserSites(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  Leitura avançada de sites (JS)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifyEmails}
                    onChange={(e) => setVerifyEmails(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                  Validar domínio do e-mail (MX)
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Profundidade</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={depth}
                    onChange={(e) => setDepth(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Zoom (1–21)</span>
                  <input
                    type="number"
                    min={1}
                    max={21}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Tempo limite (s)</span>
                  <input
                    type="number"
                    min={1}
                    max={86400}
                    value={maxTime}
                    onChange={(e) => setMaxTime(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Idioma</span>
                  <input
                    maxLength={2}
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>País</span>
                  <input
                    maxLength={2}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="auto"
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-slate-600">
                  <span>Avaliações (0–5)</span>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={reviews}
                    onChange={(e) => setReviews(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                  />
                </label>
                <label className="col-span-2 sm:col-span-3 space-y-1 text-xs font-semibold text-slate-600">
                  <span>Proxies (opcional, um por linha)</span>
                  <textarea
                    rows={2}
                    value={proxiesText}
                    onChange={(e) => setProxiesText(e.target.value)}
                    placeholder="http://usuario:senha@proxy.exemplo.com:8000"
                    className="w-full p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-xs"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Barra final limpa: Opções avançadas à esquerda, CTA à direita */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showAdvanced ? "Ocultar opções avançadas" : "Opções avançadas"}
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                />
              </button>
              <span className="hidden sm:inline text-slate-200">|</span>
              <span className="text-xs text-slate-500 truncate max-w-md">{summaryText}</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-sm shadow-sm shadow-blue-600/20 disabled:opacity-60 transition shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {submitting ? "Iniciando…" : "Iniciar mineração"}
            </button>
          </div>

          {feedback && (
            <div
              className={`text-xs font-semibold px-3.5 py-2.5 rounded-xl border ${
                feedback.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {feedback.text}
            </div>
          )}
        </form>
      </section>

      {/* Histórico */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Histórico completo de buscas
            </h2>
            <p className="text-xs text-slate-500">
              {jobs.length} busca(s) · {totalEmpresas.toLocaleString("pt-BR")} empresas salvas
              no banco.
            </p>
          </div>
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filtrar por nicho ou cidade…"
            className="h-9 w-60 max-w-full px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-blue-600 outline-none"
          />
        </div>

        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-4">Busca (Empresas)</th>
                <th className="pb-3 pr-4">Criada em</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3">Relatórios e Planilhas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredJobs.map((j) => {
                const st = STATUS_BADGE[j.Status] || STATUS_BADGE.pending;
                const d = new Date(j.Date);
                return (
                  <tr key={j.ID} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-slate-900">{j.Name}</div>
                      {user?.role === "admin" && j.Owner && (
                        <div className="text-xs text-slate-400">Usuário: {j.Owner}</div>
                      )}
                      {j.Error && (
                        <div className="text-xs text-red-600 mt-0.5 max-w-md">{j.Error}</div>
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
                    <td className="py-4 pr-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            j.Status === "ok"
                              ? "bg-emerald-500"
                              : j.Status === "working"
                              ? "bg-amber-500 animate-pulse"
                              : j.Status === "failed"
                              ? "bg-red-500"
                              : "bg-slate-400"
                          }`}
                        />
                        {st.label}
                      </span>
                      <div className="text-xs text-slate-500 font-mono mt-1.5 tabular-nums">
                        {(j.Progress?.places || 0).toLocaleString("pt-BR")} empresas
                        {j.Status === "working" ? ` · ${j.Progress?.percent || 0}%` : ""}
                      </div>
                      {j.Status === "working" && (
                        <div className="w-40 h-1.5 rounded-full bg-slate-100 overflow-hidden mt-1.5">
                          <div
                            className="h-full bg-gradient-to-r from-blue-500 to-blue-600 transition-all duration-300"
                            style={{ width: `${Math.max(4, j.Progress?.percent || 0)}%` }}
                          />
                        </div>
                      )}
                    </td>
                    <td className="py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(j.Status !== "pending" || (j.Progress?.places || 0) > 0) && (
                          <>
                            <Link
                              href={`/mapa?job=${j.ID}`}
                              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition"
                            >
                              <MapPin className="w-3.5 h-3.5" />
                              Mapa
                            </Link>
                            <Link
                              href={`/analises?job=${j.ID}`}
                              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-blue-50 border border-blue-200/80 text-blue-600 hover:bg-blue-100 text-xs font-semibold transition"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                              Analisar
                            </Link>
                            <Link
                              href={`/whatsapp?job=${j.ID}`}
                              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-green-50 border border-green-200/80 text-green-700 hover:bg-green-100 text-xs font-semibold transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </Link>
                            <button
                              type="button"
                              onClick={() => setExportModalJob(j)}
                              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Exportar
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteModalJob(j)}
                          title="Excluir busca"
                          aria-label="Excluir busca"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredJobs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-slate-400">
                    Nenhuma busca encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Popup (Modal) de Exportação — nunca é cortado pelo overflow da tabela */}
      {exportModalJob && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
          onClick={() => setExportModalJob(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Exportar empresas
                </h3>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {exportModalJob.Name} · {(exportModalJob.Progress?.places || 0).toLocaleString("pt-BR")} empresas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalJob(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  const job = exportModalJob;
                  setExportModalJob(null);
                  downloadJobFile(job, "leads");
                }}
                className="w-full text-left p-4 rounded-xl border border-blue-200 bg-blue-50/50 hover:bg-blue-50 transition flex items-start justify-between gap-3 group"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 group-hover:text-blue-700">
                      Planilha Empresas (CSV)
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                      Recomendado
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Pronta para Excel e CRM: nome, telefone, e-mail, site, endereço, nota e redes sociais.
                  </p>
                </div>
                <Download className="w-4 h-4 text-blue-600 shrink-0 mt-1" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const job = exportModalJob;
                  setExportModalJob(null);
                  downloadJobFile(job, "csv");
                }}
                className="w-full text-left p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition flex items-start justify-between gap-3 group"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    CSV Completo (todos os campos)
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Inclui todos os dados brutos do Google Maps (coordenadas, horários, avaliações e links).
                  </p>
                </div>
                <Download className="w-4 h-4 text-slate-400 group-hover:text-slate-700 shrink-0 mt-1" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const job = exportModalJob;
                  setExportModalJob(null);
                  downloadJobFile(job, "json");
                }}
                className="w-full text-left p-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition flex items-start justify-between gap-3 group"
              >
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Arquivo JSON
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Formato estruturado ideal para integrações via API, automações ou scripts.
                  </p>
                </div>
                <Download className="w-4 h-4 text-slate-400 group-hover:text-slate-700 shrink-0 mt-1" />
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteModalJob)}
        title="Excluir busca e empresas coletadas?"
        description={
          deleteModalJob
            ? `A busca "${deleteModalJob.Name}" (${(deleteModalJob.Progress?.places || 0).toLocaleString("pt-BR")} empresas) será removida permanentemente do banco de dados.`
            : ""
        }
        confirmLabel="Sim, excluir busca"
        cancelLabel="Cancelar"
        tone="danger"
        loading={deletingJob}
        onConfirm={confirmDeleteJob}
        onClose={() => setDeleteModalJob(null)}
      />
    </div>
  );
}
