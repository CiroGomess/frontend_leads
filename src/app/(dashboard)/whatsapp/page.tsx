"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Globe,
  Layers,
  Loader2,
  MessageCircle,
  Phone,
  Power,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { JobItem, LeadRow, apiFetch } from "@/lib/api";

interface EvoStatus {
  configurado: boolean;
  conectado: boolean;
  estado: string;
  instancia: string;
  numero: string;
  perfil: string;
  mensagem: string;
}

interface EvoConnectRes extends EvoStatus {
  sucesso: boolean;
  qrcode?: string | null;
}

interface AiStatus {
  configured: boolean;
  model: string;
  provider: string;
}

interface AiAnalysis {
  diagnostico: string[];
  dor_principal: string;
  mensagem: string;
  model?: string;
}

interface SentRecord {
  phone_digits: string;
  job_id: string;
  lead_title: string;
  sent_at: string;
}

type SendState = "idle" | "analyzing" | "sending" | "sent" | "error";
type LeadStatusFilter = "pending" | "sent" | "all";

function normalizePhoneDigits(phone?: string): string {
  let digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && (digits.length === 11 || digits.length === 12)) {
    digits = digits.slice(1);
  }
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith("55")) {
    digits = "55" + digits;
  }
  return digits;
}

const DEFAULT_TEMPLATE =
  "Olá, equipe da {empresa}! Tudo bem? Encontrei o contato de vocês no Google Maps e gostaria de apresentar uma proposta para ajudar no crescimento da empresa. Podemos conversar?";

const DEFAULT_OFFER =
  "Criação de sites profissionais, posicionamento no Google e automação de atendimento no WhatsApp para gerar mais clientes todos os meses.";

function WhatsAppInner() {
  const searchParams = useSearchParams();
  const initialJob = searchParams.get("job") || "";

  // Painéis expansíveis do topo (evitam poluição visual)
  const [openDrawer, setOpenDrawer] = useState<"none" | "evo" | "ai">("none");

  // Config Evolution
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [instanceName, setInstanceName] = useState("");

  // Status & QR Code Evolution
  const [status, setStatus] = useState<EvoStatus | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [loadingConn, setLoadingConn] = useState(false);
  const [connMsg, setConnMsg] = useState("");

  // OpenRouter IA
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [offer, setOffer] = useState(DEFAULT_OFFER);
  const [tone, setTone] = useState<"consultivo" | "direto" | "amigavel">("consultivo");
  const [autoAiDispatch, setAutoAiDispatch] = useState(false);
  const [aiMap, setAiMap] = useState<Record<number, AiAnalysis>>({});
  const [analyzingIdx, setAnalyzingIdx] = useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const [aiError, setAiError] = useState("");
  const [composerTab, setComposerTab] = useState<"ai" | "template">("ai");

  // Disparo para empresas
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJob);
  const [rows, setRows] = useState<LeadRow[]>([]);
  const [filterQ, setFilterQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeadStatusFilter>("pending");
  const [onlyNoSite, setOnlyNoSite] = useState(false);
  const [sentHistory, setSentHistory] = useState<Record<string, SentRecord>>({});
  const [selectedIdx, setSelectedIdx] = useState<Set<number>>(new Set());
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const templateRef = useRef<HTMLTextAreaElement | null>(null);
  const [minDelaySec, setMinDelaySec] = useState(2);
  const [maxDelaySec, setMaxDelaySec] = useState(5);
  const [useBatches, setUseBatches] = useState(true);
  const [batchSize, setBatchSize] = useState(10);
  const [batchPauseMin, setBatchPauseMin] = useState(5);

  // Execução do disparo
  const [dispatching, setDispatching] = useState(false);
  const cancelRef = useRef(false);
  const [sendMap, setSendMap] = useState<Record<number, { state: SendState; detail?: string }>>({});
  const [progress, setProgress] = useState({
    done: 0,
    total: 0,
    ok: 0,
    fail: 0,
    batchCur: 0,
    batchTotal: 0,
  });
  const [waitBanner, setWaitBanner] = useState<{ label: string; secondsLeft: number } | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ml-evo-cfg") || "{}");
      if (saved.apiUrl) setApiUrl(saved.apiUrl);
      if (saved.apiKey) setApiKey(saved.apiKey);
      if (saved.instanceName) setInstanceName(saved.instanceName);
      if (saved.template) setTemplate(saved.template);
      if (saved.offer) setOffer(saved.offer);
      if (saved.tone) setTone(saved.tone);
      if (typeof saved.minDelaySec === "number") setMinDelaySec(saved.minDelaySec);
      if (typeof saved.maxDelaySec === "number") setMaxDelaySec(saved.maxDelaySec);
      if (typeof saved.useBatches === "boolean") setUseBatches(saved.useBatches);
      if (typeof saved.batchSize === "number") setBatchSize(saved.batchSize);
      if (typeof saved.batchPauseMin === "number") setBatchPauseMin(saved.batchPauseMin);
    } catch {}
  }, []);

  function saveEvoCfg(next?: {
    apiUrl?: string;
    apiKey?: string;
    instanceName?: string;
    template?: string;
    offer?: string;
    tone?: string;
    minDelaySec?: number;
    maxDelaySec?: number;
    useBatches?: boolean;
    batchSize?: number;
    batchPauseMin?: number;
  }) {
    try {
      const cur = JSON.parse(localStorage.getItem("ml-evo-cfg") || "{}");
      localStorage.setItem("ml-evo-cfg", JSON.stringify({ ...cur, ...next }));
    } catch {}
  }

  function evoBody() {
    const b: Record<string, string> = {};
    if (apiUrl.trim()) b.api_url = apiUrl.trim();
    if (apiKey.trim()) b.api_key = apiKey.trim();
    if (instanceName.trim()) b.instance = instanceName.trim();
    return b;
  }

  async function refreshStatus() {
    const qs = new URLSearchParams();
    if (apiUrl.trim()) qs.set("api_url", apiUrl.trim());
    if (apiKey.trim()) qs.set("api_key", apiKey.trim());
    if (instanceName.trim()) qs.set("instance", instanceName.trim());
    try {
      const st = await apiFetch<EvoStatus>(`/api/v1/whatsapp/status?${qs.toString()}`);
      setStatus(st);
      if (st.conectado) setQrCode(null);
    } catch {}
  }

  async function refreshAiStatus() {
    try {
      const st = await apiFetch<AiStatus>("/api/v1/ai/status");
      setAiStatus(st);
    } catch {}
  }

  async function refreshSentHistory() {
    try {
      const res = await apiFetch<{ sent: Record<string, SentRecord> }>("/api/v1/whatsapp/sent");
      setSentHistory(res?.sent || {});
    } catch {}
  }

  useEffect(() => {
    refreshAiStatus();
    refreshSentHistory();
  }, []);

  useEffect(() => {
    refreshStatus();
    const id = setInterval(refreshStatus, qrCode ? 4000 : 12000);
    return () => clearInterval(id);
  }, [qrCode, apiUrl, apiKey, instanceName]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    apiFetch<JobItem[] | null>("/api/v1/jobs")
      .then((list) => {
        const valid = (list || []).filter(
          (j) => j.Status !== "pending" || (j.Progress?.places || 0) > 0
        );
        setJobs(valid);
        if (!initialJob && valid.length > 0) setSelectedJobId(valid[0].ID);
      })
      .catch(() => {});
  }, [initialJob]);

  useEffect(() => {
    if (!selectedJobId) {
      setRows([]);
      setSelectedIdx(new Set());
      setAiMap({});
      setFocusedIdx(null);
      return;
    }
    apiFetch<LeadRow[]>(`/api/v1/jobs/${selectedJobId}/download?format=json`)
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setRows(list);
        setSelectedIdx(new Set());
        setSendMap({});
        setAiMap({});
        setFocusedIdx(null);
      })
      .catch(() => setRows([]));
  }, [selectedJobId]);

  const allPhoneLeads = useMemo(() => {
    const q = filterQ.trim().toLowerCase();
    return rows
      .map((row, idx) => {
        const digits = normalizePhoneDigits(row.phone);
        const sentInfo = digits ? sentHistory[digits] : undefined;
        const hasSite = Boolean((row.website || "").trim());
        return { idx, row, digits, sentInfo, hasSite };
      })
      .filter(({ row, hasSite }) => {
        if (!(row.phone || "").trim()) return false;
        if (onlyNoSite && hasSite) return false;
        if (!q) return true;
        return `${row.title || ""} ${row.category || ""} ${row.phone || ""}`
          .toLowerCase()
          .includes(q);
      });
  }, [rows, filterQ, sentHistory, onlyNoSite]);

  const noSiteTotal = useMemo(
    () =>
      rows.filter((r) => Boolean((r.phone || "").trim()) && !(r.website || "").trim()).length,
    [rows]
  );

  const pendingCount = useMemo(
    () => allPhoneLeads.filter((x) => !x.sentInfo).length,
    [allPhoneLeads]
  );
  const sentCount = allPhoneLeads.length - pendingCount;

  const phoneLeads = useMemo(() => {
    if (statusFilter === "pending") return allPhoneLeads.filter((x) => !x.sentInfo);
    if (statusFilter === "sent") return allPhoneLeads.filter((x) => Boolean(x.sentInfo));
    return allPhoneLeads;
  }, [allPhoneLeads, statusFilter]);

  async function handleUnmarkSent(phone: string) {
    try {
      const digits = normalizePhoneDigits(phone);
      await apiFetch(`/api/v1/whatsapp/sent?phone=${encodeURIComponent(phone)}`, {
        method: "DELETE",
      });
      setSentHistory((prev) => {
        const next = { ...prev };
        delete next[digits];
        return next;
      });
    } catch {}
  }

  function renderMessage(tpl: string, row: LeadRow) {
    return tpl
      .replace(/\{empresa\}/gi, row.title || "sua empresa")
      .replace(/\{categoria\}/gi, row.category || "seu segmento")
      .replace(/\{endereco\}/gi, row.address || "");
  }

  async function analyzeCompany(idx: number, row: LeadRow): Promise<AiAnalysis | null> {
    setAnalyzingIdx(idx);
    setFocusedIdx(idx);
    setComposerTab("ai");
    setAiError("");
    saveEvoCfg({ offer, tone });
    try {
      const res = await apiFetch<{
        ok: boolean;
        diagnostico: string[];
        dor_principal: string;
        mensagem: string;
        model?: string;
        error?: string;
      }>("/api/v1/ai/analyze-lead", {
        method: "POST",
        body: JSON.stringify({ lead: row, offer, tone }),
      });
      const analysis: AiAnalysis = {
        diagnostico: res.diagnostico || [],
        dor_principal: res.dor_principal || "",
        mensagem: res.mensagem || "",
        model: res.model,
      };
      setAiMap((prev) => ({ ...prev, [idx]: analysis }));
      return analysis;
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "Erro ao analisar empresa com a OpenRouter.");
      return null;
    } finally {
      setAnalyzingIdx(null);
    }
  }

  async function handleConnect() {
    setLoadingConn(true);
    setConnMsg("");
    saveEvoCfg({ apiUrl, apiKey, instanceName });
    try {
      const res = await apiFetch<EvoConnectRes>("/api/v1/whatsapp/connect", {
        method: "POST",
        body: JSON.stringify(evoBody()),
      });
      setStatus(res);
      setConnMsg(res.mensagem || "");
      if (res.qrcode) setQrCode(res.qrcode);
      else if (res.conectado) setQrCode(null);
    } catch (e) {
      setConnMsg(e instanceof Error ? e.message : "Erro ao gerar QR Code.");
    } finally {
      setLoadingConn(false);
    }
  }

  async function handleDisconnect() {
    if (!confirm("Desconectar este WhatsApp da Evolution API?")) return;
    setLoadingConn(true);
    try {
      const res = await apiFetch<EvoConnectRes>("/api/v1/whatsapp/disconnect", {
        method: "POST",
        body: JSON.stringify(evoBody()),
      });
      setQrCode(null);
      setConnMsg(res.mensagem || "Desconectado.");
      refreshStatus();
    } finally {
      setLoadingConn(false);
    }
  }

  function toggleOne(idx: number) {
    setSelectedIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  async function sleepCountdown(seconds: number, label: string) {
    let left = Math.max(1, Math.round(seconds));
    setWaitBanner({ label, secondsLeft: left });
    while (left > 0 && !cancelRef.current) {
      await new Promise((r) => setTimeout(r, 1000));
      left--;
      if (!cancelRef.current && left > 0) {
        setWaitBanner({ label, secondsLeft: left });
      }
    }
    setWaitBanner(null);
  }

  function formatCountdown(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${s}s`;
  }

  async function handleDispatch() {
    if (!status?.conectado) {
      setConnMsg("Conecte seu WhatsApp via QR Code antes de iniciar os envios.");
      return;
    }
    const targets = allPhoneLeads.filter((x) => selectedIdx.has(x.idx) && !x.sentInfo);
    if (!targets.length || !template.trim()) return;

    const safeMin = Math.max(1, Number(minDelaySec) || 2);
    const safeMax = Math.max(safeMin, Number(maxDelaySec) || safeMin);
    const safeBatch = Math.max(1, Number(batchSize) || 10);
    const safePauseMin = Math.max(0, Number(batchPauseMin) || 0);
    const totalBatches = useBatches && targets.length > safeBatch ? Math.ceil(targets.length / safeBatch) : 1;

    saveEvoCfg({
      template,
      offer,
      tone,
      minDelaySec: safeMin,
      maxDelaySec: safeMax,
      useBatches,
      batchSize: safeBatch,
      batchPauseMin: safePauseMin,
    });
    setDispatching(true);
    setWaitBanner(null);
    cancelRef.current = false;
    setProgress({
      done: 0,
      total: targets.length,
      ok: 0,
      fail: 0,
      batchCur: 1,
      batchTotal: totalBatches,
    });
    const initialMap: Record<number, { state: SendState; detail?: string }> = {};
    targets.forEach((t) => (initialMap[t.idx] = { state: "idle" }));
    setSendMap(initialMap);

    let ok = 0;
    let fail = 0;

    for (let i = 0; i < targets.length; i++) {
      if (cancelRef.current) break;
      const t = targets[i];
      const currentBatch = useBatches ? Math.floor(i / safeBatch) + 1 : 1;

      let finalMessage = aiMap[t.idx]?.mensagem?.trim() || "";
      if (!finalMessage && autoAiDispatch && aiStatus?.configured) {
        setSendMap((prev) => ({
          ...prev,
          [t.idx]: { state: "analyzing", detail: "Analisando com IA" },
        }));
        const generated = await analyzeCompany(t.idx, t.row);
        if (generated?.mensagem) finalMessage = generated.mensagem;
      }
      if (!finalMessage) {
        finalMessage = renderMessage(template, t.row);
      }

      if (cancelRef.current) break;
      setSendMap((prev) => ({ ...prev, [t.idx]: { state: "sending" } }));
      try {
        const sendRes = await apiFetch<{ ok: boolean; dispatch?: SentRecord }>(
          "/api/v1/whatsapp/send",
          {
            method: "POST",
            body: JSON.stringify({
              ...evoBody(),
              phone: t.row.phone || "",
              text: finalMessage,
              job_id: selectedJobId,
              lead_title: t.row.title || "",
            }),
          }
        );
        ok++;
        setSendMap((prev) => ({
          ...prev,
          [t.idx]: { state: "sent", detail: "Enviada" },
        }));
        if (t.digits) {
          const rec: SentRecord = sendRes.dispatch || {
            phone_digits: t.digits,
            job_id: selectedJobId,
            lead_title: t.row.title || "",
            sent_at: new Date().toISOString(),
          };
          setSentHistory((prev) => ({ ...prev, [t.digits]: rec }));
          setSelectedIdx((prev) => {
            const next = new Set(prev);
            next.delete(t.idx);
            return next;
          });
        }
      } catch (err) {
        fail++;
        setSendMap((prev) => ({
          ...prev,
          [t.idx]: {
            state: "error",
            detail: err instanceof Error ? err.message : "Erro no envio",
          },
        }));
      }
      setProgress({
        done: i + 1,
        total: targets.length,
        ok,
        fail,
        batchCur: currentBatch,
        batchTotal: totalBatches,
      });

      const hasMore = i < targets.length - 1;
      if (hasMore && !cancelRef.current) {
        const finishedBatch = useBatches && safePauseMin > 0 && (i + 1) % safeBatch === 0;
        if (finishedBatch) {
          await sleepCountdown(
            safePauseMin * 60,
            `Pausa anti-ban após lote ${currentBatch}/${totalBatches}`
          );
        } else {
          const randomSec =
            safeMin === safeMax
              ? safeMin
              : Math.floor(Math.random() * (safeMax - safeMin + 1)) + safeMin;
          await sleepCountdown(randomSec, "Intervalo humano entre envios");
        }
      }
    }
    setWaitBanner(null);
    setDispatching(false);
  }

  const activeLead = useMemo(() => {
    if (focusedIdx !== null) {
      const found = phoneLeads.find((x) => x.idx === focusedIdx);
      if (found) return found;
    }
    const sel = phoneLeads.find((x) => selectedIdx.has(x.idx));
    if (sel) return sel;
    return phoneLeads[0] || null;
  }, [focusedIdx, phoneLeads, selectedIdx]);

  const activeAnalysis = activeLead ? aiMap[activeLead.idx] : undefined;
  const previewRow: LeadRow = activeLead?.row || {
    title: "Clínica Exemplo",
    category: "Dentista",
    address: "Av. Paulista, 1000",
  };
  const aiCount = Object.keys(aiMap).length;

  return (
    <div className="space-y-5">
      {/* BARRA UNIFICADA DE CONEXÃO (EVOLUTION API + OPENROUTER IA) */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          {/* Status lado a lado */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <MessageCircle
                className={`w-4 h-4 ${status?.conectado ? "text-emerald-600" : "text-slate-400"}`}
              />
              <span className="text-xs font-semibold text-slate-800">WhatsApp</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  status?.conectado
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-slate-200/70 text-slate-600"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    status?.conectado ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                {status?.conectado ? status.numero || "Conectado" : "Desconectado"}
              </span>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <Bot
                className={`w-4 h-4 ${aiStatus?.configured ? "text-violet-600" : "text-amber-500"}`}
              />
              <span className="text-xs font-semibold text-slate-800">IA OpenRouter</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  aiStatus?.configured
                    ? "bg-violet-100 text-violet-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    aiStatus?.configured ? "bg-violet-600" : "bg-amber-500"
                  }`}
                />
                {aiStatus?.configured ? "Ativa" : "Sem chave"}
              </span>
            </div>
          </div>

          {/* Ações compactas */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenDrawer((d) => (d === "ai" ? "none" : "ai"))}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition ${
                openDrawer === "ai"
                  ? "bg-violet-50 border-violet-300 text-violet-700"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-600" />
              Oferta &amp; IA
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${openDrawer === "ai" ? "rotate-180" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setOpenDrawer((d) => (d === "evo" ? "none" : "evo"))}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition ${
                openDrawer === "evo"
                  ? "bg-blue-50 border-blue-300 text-blue-700"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              Evo API
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${openDrawer === "evo" ? "rotate-180" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                refreshStatus();
                refreshAiStatus();
              }}
              title="Atualizar status"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            {status?.conectado ? (
              <button
                type="button"
                disabled={loadingConn}
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 text-xs font-semibold"
              >
                <Power className="w-3.5 h-3.5" />
                Desconectar
              </button>
            ) : (
              <button
                type="button"
                disabled={loadingConn}
                onClick={handleConnect}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs"
              >
                <QrCode className="w-3.5 h-3.5" />
                {loadingConn ? "Gerando QR…" : "Conectar WhatsApp"}
              </button>
            )}
          </div>
        </div>

        {/* Painel expansível: Oferta & Tom da IA */}
        {openDrawer === "ai" && (
          <div className="px-5 py-4 bg-violet-50/40 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-3">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>O que você vende / oferece para essas empresas?</span>
              <input
                value={offer}
                onChange={(e) => setOffer(e.target.value)}
                onBlur={() => saveEvoCfg({ offer })}
                placeholder="Ex.: Gestão de tráfego pago, criação de site e automação no WhatsApp"
                className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 focus:border-violet-600 text-xs font-normal text-slate-900 outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Tom de voz da IA ({aiStatus?.model || "intellect-4:free"})</span>
              <select
                value={tone}
                onChange={(e) => {
                  const v = e.target.value as "consultivo" | "direto" | "amigavel";
                  setTone(v);
                  saveEvoCfg({ tone: v });
                }}
                className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 focus:border-violet-600 text-xs font-semibold text-slate-900 outline-none"
              >
                <option value="consultivo">Consultivo (Especialista)</option>
                <option value="direto">Direto ao ponto (Executivo)</option>
                <option value="amigavel">Amigável (Conversa natural)</option>
              </select>
            </label>
          </div>
        )}

        {/* Painel expansível: Servidor Evolution API */}
        {openDrawer === "evo" && (
          <div className="px-5 py-4 bg-slate-50 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>URL da Evolution API</span>
              <input
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://sua-evolution.up.railway.app"
                className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>API Key Global</span>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Chave da Evolution API"
                className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Instância (opcional)</span>
              <input
                value={instanceName}
                onChange={(e) => setInstanceName(e.target.value)}
                placeholder={status?.instancia || "automático por usuário"}
                className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono"
              />
            </label>
          </div>
        )}

        {/* Mensagens de status / QR Code */}
        {connMsg && (
          <div className="px-5 py-2.5 bg-blue-50 border-t border-blue-100 text-xs font-medium text-blue-700">
            {connMsg}
          </div>
        )}

        {qrCode && !status?.conectado && (
          <div className="p-5 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center gap-6">
            <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrCode} alt="QR Code WhatsApp" className="w-48 h-48 object-contain" />
            </div>
            <div className="space-y-1.5 text-sm">
              <h3 className="font-display font-bold text-slate-900">
                Escaneie o QR Code no seu WhatsApp
              </h3>
              <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600">
                <li>Abra o WhatsApp no celular.</li>
                <li>
                  Toque em <strong>Dispositivos conectados</strong> →{" "}
                  <strong>Conectar um dispositivo</strong>.
                </li>
                <li>Aponte a câmera para o código ao lado.</li>
              </ol>
            </div>
          </div>
        )}
      </section>

      {/* WORKSPACE PRINCIPAL EM 2 COLUNAS EQUILIBRADAS (50% / 50%) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* COLUNA ESQUERDA: LISTA DE EMPRESAS */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                1. Empresas com telefone ({allPhoneLeads.length})
              </h2>
              <p className="text-xs text-slate-500">
                Empresas já contatadas ficam marcadas e bloqueadas contra envio duplicado.
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={pendingCount === 0}
                onClick={() =>
                  setSelectedIdx(new Set(allPhoneLeads.filter((x) => !x.sentInfo).map((x) => x.idx)))
                }
                className="h-8 px-2.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold disabled:opacity-50"
              >
                Selecionar pendentes ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setSelectedIdx(new Set())}
                className="h-8 px-2.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200/70 text-xs font-semibold"
              >
                Limpar
              </button>
            </div>
          </div>

          <div className="p-4 border-b border-slate-100 space-y-2.5">
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="flex-1 min-w-[200px] h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-blue-600"
              >
                {jobs.length === 0 ? (
                  <option value="">Nenhuma busca concluída</option>
                ) : (
                  jobs.map((j) => (
                    <option key={j.ID} value={j.ID}>
                      {j.Name} · {j.Progress?.places || 0} empresas
                    </option>
                  ))
                )}
              </select>
              <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 w-48 max-w-full">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  value={filterQ}
                  onChange={(e) => setFilterQ(e.target.value)}
                  placeholder="Filtrar…"
                  className="bg-transparent text-xs outline-none w-full"
                />
              </div>
            </div>

            {/* Filtro Pendentes / Já enviados / Todos + Filtro Só sem site */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-0.5">
                {(
                  [
                    ["pending", `Pendentes (${pendingCount})`],
                    ["sent", `Já enviados (${sentCount})`],
                    ["all", `Todos (${allPhoneLeads.length})`],
                  ] as [LeadStatusFilter, string][]
                ).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`h-7 px-3 rounded-lg text-xs font-semibold transition ${
                      statusFilter === key
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setOnlyNoSite((v) => !v);
                  setSelectedIdx(new Set());
                }}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border text-xs font-semibold transition ${
                  onlyNoSite
                    ? "bg-amber-500 border-amber-500 text-white shadow-xs"
                    : "bg-amber-50/70 border-amber-200 text-amber-800 hover:bg-amber-100/70"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Só sem site ({noSiteTotal})
              </button>
            </div>
          </div>

          {jobs.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <p className="text-xs text-slate-500">
                Faça uma busca de empresas primeiro para liberar os contatos.
              </p>
              <Link
                href="/buscar"
                className="inline-flex items-center h-9 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                Ir para Buscar Empresas
              </Link>
            </div>
          ) : (
            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
              {phoneLeads.map(({ idx, row, sentInfo }) => {
                const isAlreadySent = Boolean(sentInfo);
                const checked = !isAlreadySent && selectedIdx.has(idx);
                const st = sendMap[idx];
                const hasAi = Boolean(aiMap[idx]);
                const isAnalyzing = analyzingIdx === idx;
                const isFocused = activeLead?.idx === idx;
                const sentDateLabel = sentInfo?.sent_at
                  ? new Date(sentInfo.sent_at).toLocaleString("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })
                  : "";
                return (
                  <div
                    key={idx}
                    onClick={() => setFocusedIdx(idx)}
                    className={`flex items-center justify-between gap-2.5 px-4 py-3 cursor-pointer transition ${
                      isAlreadySent
                        ? "bg-emerald-50/25 opacity-85 hover:opacity-100"
                        : isFocused
                        ? "bg-violet-50/50"
                        : checked
                        ? "bg-blue-50/40"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={dispatching || isAlreadySent}
                        title={
                          isAlreadySent
                            ? `Já enviado em ${sentDateLabel}. Clique em Liberar reenvio se quiser enviar novamente.`
                            : "Selecionar para disparo"
                        }
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleOne(idx)}
                        className="mt-1 w-4 h-4 accent-blue-600 shrink-0 disabled:opacity-40"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {row.title || "Sem nome"}
                          </span>
                          {isAlreadySent && (
                            <span
                              title={sentDateLabel ? `Enviado em ${sentDateLabel}` : "Já enviado"}
                              className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-semibold"
                            >
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Já enviado
                            </span>
                          )}
                          {!(row.website || "").trim() && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold">
                              Sem site
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                          <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                            <Phone className="w-3 h-3 text-emerald-600" /> {row.phone}
                          </span>
                          {row.category && <span className="truncate">· {row.category}</span>}
                          {sentDateLabel && (
                            <span className="text-[10px] text-emerald-700/80 font-mono">
                              · {sentDateLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isAlreadySent ? (
                        <button
                          type="button"
                          disabled={dispatching}
                          onClick={() => handleUnmarkSent(row.phone || "")}
                          title="Desmarcar envio para permitir enviar novamente"
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white border border-slate-200 hover:border-amber-300 hover:text-amber-700 text-slate-500 text-[11px] font-semibold transition"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Liberar
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={dispatching || isAnalyzing}
                          onClick={() => analyzeCompany(idx, row)}
                          className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold transition ${
                            hasAi
                              ? "bg-violet-100 text-violet-700 hover:bg-violet-200"
                              : "bg-slate-50 text-violet-700 hover:bg-violet-50 border border-slate-200"
                          }`}
                        >
                          {isAnalyzing ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          {isAnalyzing ? "IA…" : hasAi ? "IA pronta" : "IA"}
                        </button>
                      )}

                      {st && !isAlreadySent && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            st.state === "sent"
                              ? "bg-emerald-50 text-emerald-700"
                              : st.state === "error"
                              ? "bg-red-50 text-red-600"
                              : st.state === "analyzing"
                              ? "bg-violet-50 text-violet-700"
                              : st.state === "sending"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                          title={st.detail || ""}
                        >
                          {st.state === "sent" && <CheckCircle2 className="w-3 h-3" />}
                          {st.state === "error" && <XCircle className="w-3 h-3" />}
                          {st.state === "sent"
                            ? "Enviado"
                            : st.state === "error"
                            ? "Erro"
                            : st.state === "analyzing"
                            ? "IA…"
                            : st.state === "sending"
                            ? "Enviando"
                            : "Fila"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {phoneLeads.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  {statusFilter === "pending" && sentCount > 0
                    ? "Todas as empresas desta busca já receberam mensagem!"
                    : statusFilter === "sent"
                    ? "Nenhuma empresa desta busca recebeu mensagem ainda."
                    : "Nenhuma empresa com telefone encontrada nesta busca."}
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLUNA DIREITA: COMPOSITOR DE MENSAGEM + DIAGNÓSTICO IA + DISPARO */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Cabeçalho com abas limpas */}
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900">
              2. Mensagem e disparo
            </h2>

            <div className="inline-flex p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setComposerTab("ai")}
                className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-lg text-xs font-semibold transition ${
                  composerTab === "ai"
                    ? "bg-white text-violet-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Sparkles className="w-3 h-3" />
                Análise IA {aiCount > 0 ? `(${aiCount})` : ""}
              </button>
              <button
                type="button"
                onClick={() => setComposerTab("template")}
                className={`h-7 px-3 rounded-lg text-xs font-semibold transition ${
                  composerTab === "template"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Mensagem padrão
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {aiError && (
              <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xl">
                {aiError}
              </div>
            )}

            {composerTab === "ai" ? (
              <div className="space-y-3.5">
                {/* Empresa em foco + botão analisar */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-400">Empresa em foco</div>
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {previewRow.title}
                    </div>
                  </div>
                  {activeLead && (
                    <button
                      type="button"
                      disabled={analyzingIdx !== null}
                      onClick={() => analyzeCompany(activeLead.idx, activeLead.row)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 shrink-0"
                    >
                      {analyzingIdx === activeLead.idx ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {analyzingIdx === activeLead.idx
                        ? "Analisando empresa…"
                        : activeAnalysis
                        ? "Gerar nova análise"
                        : "Analisar com IA"}
                    </button>
                  )}
                </div>

                {activeAnalysis && activeLead ? (
                  <div className="space-y-3">
                    {activeAnalysis.dor_principal && (
                      <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-200/80 text-xs text-slate-800">
                        <span className="font-bold text-violet-700">Oportunidade: </span>
                        {activeAnalysis.dor_principal}
                      </div>
                    )}

                    {activeAnalysis.diagnostico.length > 0 && (
                      <ul className="space-y-1 text-xs text-slate-600 list-disc list-inside px-1">
                        {activeAnalysis.diagnostico.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700">
                        Mensagem personalizada para {activeLead.row.title}
                      </label>
                      <textarea
                        rows={5}
                        value={activeAnalysis.mensagem}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAiMap((prev) => ({
                            ...prev,
                            [activeLead.idx]: { ...activeAnalysis, mensagem: val },
                          }));
                        }}
                        className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-sm text-slate-900 outline-none resize-y leading-relaxed"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 text-center space-y-2">
                    <Sparkles className="w-6 h-6 text-violet-500 mx-auto" />
                    <div className="text-xs font-semibold text-slate-800">
                      Clique em &ldquo;Analisar com IA&rdquo; para gerar uma abordagem sob medida
                    </div>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                      A OpenRouter lê o site, avaliações, categoria e contatos da empresa para criar uma mensagem que converte.{" "}
                      <button
                        type="button"
                        onClick={() => setOpenDrawer("ai")}
                        className="text-violet-600 font-semibold hover:underline"
                      >
                        Editar minha oferta
                      </button>
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {["{empresa}", "{categoria}", "{endereco}"].map((v) => {
                      const alreadyUsed = template.toLowerCase().includes(v.toLowerCase());
                      return (
                        <button
                          key={v}
                          type="button"
                          disabled={alreadyUsed}
                          title={
                            alreadyUsed
                              ? `${v} já está incluído na mensagem`
                              : `Inserir ${v} na mensagem`
                          }
                          onClick={() => {
                            if (alreadyUsed) return;
                            const el = templateRef.current;
                            if (el && typeof el.selectionStart === "number") {
                              const start = el.selectionStart;
                              const end = el.selectionEnd;
                              const before = template.slice(0, start);
                              const after = template.slice(end);
                              const sep = before && !before.endsWith(" ") ? " " : "";
                              const next = `${before}${sep}${v}${after}`;
                              setTemplate(next);
                              setTimeout(() => {
                                el.focus();
                                const pos = start + sep.length + v.length;
                                el.setSelectionRange(pos, pos);
                              }, 0);
                            } else {
                              setTemplate((t) => `${t.trimEnd()} ${v}`);
                            }
                          }}
                          className={`h-7 px-2.5 rounded-lg font-mono text-xs font-semibold transition ${
                            alreadyUsed
                              ? "bg-blue-50 text-blue-600 border border-blue-200 cursor-default"
                              : "bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700"
                          }`}
                        >
                          {alreadyUsed ? `✓ ${v}` : `+ ${v}`}
                        </button>
                      );
                    })}
                  </div>
                  {template !== DEFAULT_TEMPLATE && (
                    <button
                      type="button"
                      onClick={() => setTemplate(DEFAULT_TEMPLATE)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-700 transition"
                    >
                      Restaurar padrão
                    </button>
                  )}
                </div>

                <textarea
                  ref={templateRef}
                  rows={5}
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-600 text-sm text-slate-900 outline-none resize-y"
                />

                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Prévia para {previewRow.title}
                  </div>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {renderMessage(template, previewRow)}
                  </p>
                </div>
              </div>
            )}

            {/* Rodapé de disparo — Cadência Anti-Ban (Intervalo aleatório + Lotes) */}
            <div className="pt-4 border-t border-slate-100 space-y-3.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAiDispatch}
                  disabled={dispatching}
                  onChange={(e) => setAutoAiDispatch(e.target.checked)}
                  className="w-4 h-4 accent-violet-600"
                />
                Personalizar cada empresa com IA automaticamente no disparo
              </label>

              {/* Painel de Cadência Anti-Ban */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    Cadência anti-ban (evita parecer robô)
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { lbl: "2–5s · Lote 10", min: 2, max: 5, bs: 10, pm: 5 },
                      { lbl: "5–12s · Lote 15", min: 5, max: 12, bs: 15, pm: 5 },
                      { lbl: "10–20s · Lote 10", min: 10, max: 20, bs: 10, pm: 10 },
                    ].map((p) => (
                      <button
                        key={p.lbl}
                        type="button"
                        disabled={dispatching}
                        onClick={() => {
                          setMinDelaySec(p.min);
                          setMaxDelaySec(p.max);
                          setUseBatches(true);
                          setBatchSize(p.bs);
                          setBatchPauseMin(p.pm);
                        }}
                        className="h-6 px-2 rounded-md bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-700 text-[10px] font-semibold text-slate-600 transition"
                      >
                        {p.lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Intervalo aleatório entre envios */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 font-medium">
                    Intervalo aleatório entre mensagens:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400">de</span>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      disabled={dispatching}
                      value={minDelaySec}
                      onChange={(e) => {
                        const v = Math.max(1, Number(e.target.value) || 1);
                        setMinDelaySec(v);
                        if (v > maxDelaySec) setMaxDelaySec(v);
                      }}
                      className="w-14 h-8 px-2 rounded-lg bg-white border border-slate-200 font-mono text-xs text-center font-semibold"
                    />
                    <span className="text-slate-400">a</span>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      disabled={dispatching}
                      value={maxDelaySec}
                      onChange={(e) =>
                        setMaxDelaySec(Math.max(minDelaySec, Number(e.target.value) || minDelaySec))
                      }
                      className="w-14 h-8 px-2 rounded-lg bg-white border border-slate-200 font-mono text-xs text-center font-semibold"
                    />
                    <span className="text-slate-400">seg</span>
                  </div>
                </div>

                {/* Divisão em lotes */}
                <div className="pt-2.5 border-t border-slate-200/70 space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useBatches}
                      disabled={dispatching}
                      onChange={(e) => setUseBatches(e.target.checked)}
                      className="w-3.5 h-3.5 accent-blue-600"
                    />
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    Dividir disparos grandes em lotes com pausa
                  </label>

                  {useBatches && (
                    <div className="flex flex-wrap items-center gap-3 pl-5 text-xs text-slate-600">
                      <label className="inline-flex items-center gap-1.5">
                        <span>Enviar</span>
                        <input
                          type="number"
                          min={2}
                          max={200}
                          disabled={dispatching}
                          value={batchSize}
                          onChange={(e) => setBatchSize(Math.max(2, Number(e.target.value) || 10))}
                          className="w-14 h-8 px-2 rounded-lg bg-white border border-slate-200 font-mono text-xs text-center font-semibold"
                        />
                        <span>por lote</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <span>e pausar</span>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          disabled={dispatching}
                          value={batchPauseMin}
                          onChange={(e) => setBatchPauseMin(Math.max(1, Number(e.target.value) || 5))}
                          className="w-14 h-8 px-2 rounded-lg bg-white border border-slate-200 font-mono text-xs text-center font-semibold"
                        />
                        <span>min entre lotes</span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Resumo da cadência para a seleção atual */}
                {selectedIdx.size > 0 && (
                  <div className="text-[11px] text-slate-500 pt-1">
                    Plano:{" "}
                    <strong className="text-slate-700">
                      {selectedIdx.size} empresa(s)
                    </strong>
                    {useBatches && selectedIdx.size > batchSize ? (
                      <>
                        {" "}
                        em{" "}
                        <strong className="text-blue-700">
                          {Math.ceil(selectedIdx.size / Math.max(1, batchSize))} lotes de {batchSize}
                        </strong>{" "}
                        (pausa de {batchPauseMin} min entre lotes)
                      </>
                    ) : null}{" "}
                    · intervalo aleatório de{" "}
                    <strong className="text-slate-700">
                      {minDelaySec}s–{maxDelaySec}s
                    </strong>
                    .
                  </div>
                )}
              </div>

              {/* Banner de contagem regressiva ao vivo durante o disparo */}
              {waitBanner && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <Clock className="w-3.5 h-3.5 animate-pulse shrink-0" />
                    {waitBanner.label}
                  </span>
                  <span className="font-mono font-bold text-amber-900 tabular-nums">
                    {formatCountdown(waitBanner.secondsLeft)}
                  </span>
                </div>
              )}

              {progress.total > 0 && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono text-slate-600">
                    <span>
                      Progresso: {progress.done}/{progress.total}
                      {progress.batchTotal > 1
                        ? ` · Lote ${progress.batchCur}/${progress.batchTotal}`
                        : ""}
                    </span>
                    <span className="text-emerald-700">
                      {progress.ok} enviadas · {progress.fail} erros
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{
                        width: `${Math.round((progress.done / progress.total) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {!dispatching ? (
                <button
                  type="button"
                  disabled={selectedIdx.size === 0 || !template.trim()}
                  onClick={handleDispatch}
                  className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm shadow-sm shadow-emerald-600/20 disabled:opacity-50 transition"
                >
                  <Send className="w-4 h-4" />
                  Disparar para {selectedIdx.size} empresa(s)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    cancelRef.current = true;
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-display font-bold text-sm"
                >
                  <Square className="w-4 h-4 fill-current" />
                  Parar disparo
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function WhatsAppPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Carregando WhatsApp…</div>}>
      <WhatsAppInner />
    </Suspense>
  );
}
