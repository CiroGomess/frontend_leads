"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  Bot,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cloud,
  Flame,
  Globe,
  Layers,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Power,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  X,
  XCircle,
} from "lucide-react";
import { JobItem, LeadRow, apiFetch } from "@/lib/api";
import { computeLeadScore } from "@/lib/leadScore";
import { ConfirmModal } from "@/components/ConfirmModal";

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

interface BgCampaign {
  id: string;
  name: string;
  status: string;
  total: number;
  done: number;
  sent_ok: number;
  failed: number;
  batch_cur: number;
  batch_total: number;
  status_text: string;
  created_at: string;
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

  // Painel expansível de Oferta & IA + Guia de segurança
  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [showSafetyGuide, setShowSafetyGuide] = useState(false);

  // Status & QR Code Evolution
  const [status, setStatus] = useState<EvoStatus | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [loadingConn, setLoadingConn] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [connMsg, setConnMsg] = useState("");

  // OpenRouter IA
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [offer, setOffer] = useState(DEFAULT_OFFER);
  const [tone, setTone] = useState<"consultivo" | "direto" | "amigavel">("consultivo");
  const [autoAiDispatch, setAutoAiDispatch] = useState(true);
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
  const [onlyValidWa, setOnlyValidWa] = useState(false);
  const [sortByScore, setSortByScore] = useState(true);
  const [waCheckMap, setWaCheckMap] = useState<Record<string, boolean>>({});
  const [checkingWa, setCheckingWa] = useState(false);
  const [selectedNiche, setSelectedNiche] = useState("__all__");
  const [sentHistory, setSentHistory] = useState<Record<string, SentRecord>>({});
  const [emailSentByPhone, setEmailSentByPhone] = useState<
    Record<string, { email: string; subject: string; sent_at: string }>
  >({});
  const [emailSentByAddr, setEmailSentByAddr] = useState<
    Record<string, { email: string; subject: string; sent_at: string }>
  >({});
  const [selectedIdx, setSelectedIdx] = useState<Set<number>>(new Set());
  const [runInBackground, setRunInBackground] = useState(true);
  const [bgCampaigns, setBgCampaigns] = useState<BgCampaign[]>([]);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);
  const templateRef = useRef<HTMLTextAreaElement | null>(null);
  const [minDelaySec, setMinDelaySec] = useState(45);
  const [maxDelaySec, setMaxDelaySec] = useState(90);
  const [useBatches, setUseBatches] = useState(true);
  const [batchSize, setBatchSize] = useState(5);
  const [batchPauseMin, setBatchPauseMin] = useState(15);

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
  const [errorModal, setErrorModal] = useState<{
    title: string;
    phone: string;
    detail: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ml-evo-cfg") || "{}");
      if (saved.template) setTemplate(saved.template);
      if (saved.offer) setOffer(saved.offer);
      if (saved.tone) setTone(saved.tone);
      if (saved.cadenceV2) {
        if (typeof saved.minDelaySec === "number" && saved.minDelaySec >= 15) {
          setMinDelaySec(saved.minDelaySec);
        }
        if (typeof saved.maxDelaySec === "number" && saved.maxDelaySec >= 25) {
          setMaxDelaySec(saved.maxDelaySec);
        }
        if (typeof saved.useBatches === "boolean") setUseBatches(saved.useBatches);
        if (typeof saved.batchSize === "number" && saved.batchSize <= 15) {
          setBatchSize(saved.batchSize);
        }
        if (typeof saved.batchPauseMin === "number" && saved.batchPauseMin >= 5) {
          setBatchPauseMin(saved.batchPauseMin);
        }
      }
    } catch {}
  }, []);

  function saveEvoCfg(next?: {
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
      localStorage.setItem("ml-evo-cfg", JSON.stringify({ ...cur, ...next, cadenceV2: true }));
    } catch {}
  }

  async function refreshStatus() {
    try {
      const st = await apiFetch<EvoStatus>("/api/v1/whatsapp/status");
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
      const [res, emRes] = await Promise.all([
        apiFetch<{ sent: Record<string, SentRecord> }>("/api/v1/whatsapp/sent"),
        apiFetch<{
          items?: { email: string; phone_digits: string; subject: string; sent_at: string }[];
        }>("/api/v1/email/sent").catch(() => ({ items: [] })),
      ]);
      setSentHistory(res?.sent || {});
      const byPhone: Record<string, { email: string; subject: string; sent_at: string }> = {};
      const byAddr: Record<string, { email: string; subject: string; sent_at: string }> = {};
      for (const it of emRes?.items || []) {
        const rec = { email: it.email, subject: it.subject || "", sent_at: it.sent_at || "" };
        if (it.phone_digits) byPhone[it.phone_digits] = rec;
        if (it.email) byAddr[it.email.toLowerCase()] = rec;
      }
      setEmailSentByPhone(byPhone);
      setEmailSentByAddr(byAddr);
    } catch {}
  }

  async function refreshCampaigns() {
    try {
      const res = await apiFetch<{ campaigns: BgCampaign[] }>("/api/v1/whatsapp/campaigns");
      setBgCampaigns(Array.isArray(res?.campaigns) ? res.campaigns : []);
    } catch {}
  }

  useEffect(() => {
    refreshAiStatus();
    refreshSentHistory();
    refreshCampaigns();
    const id = setInterval(() => {
      refreshCampaigns();
      refreshSentHistory();
    }, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    refreshStatus();
    const id = setInterval(refreshStatus, qrCode ? 4000 : 12000);
    return () => clearInterval(id);
  }, [qrCode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    apiFetch<{ profile?: { offer?: string; tone?: string } }>("/api/v1/ai/profile")
      .then((res) => {
        if (res?.profile?.offer) setOffer(res.profile.offer);
        if (
          res?.profile?.tone === "consultivo" ||
          res?.profile?.tone === "direto" ||
          res?.profile?.tone === "amigavel"
        ) {
          setTone(res.profile.tone);
        }
      })
      .catch(() => {});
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
        setSelectedNiche("__all__");
        setSendMap({});
        setAiMap({});
        setFocusedIdx(null);
      })
      .catch(() => setRows([]));
  }, [selectedJobId]);

  const basePhoneLeads = useMemo(() => {
    const mapped = rows
      .map((row, idx) => {
        const digits = normalizePhoneDigits(row.phone);
        const sentInfo = digits ? sentHistory[digits] : undefined;
        const hasSite = Boolean((row.website || "").trim());
        const niche = (row.category || "").trim() || (row.input_id || "").trim() || "Sem categoria";
        const scoreInfo = computeLeadScore(row);
        const waValid = digits && digits in waCheckMap ? waCheckMap[digits] : undefined;
        return { idx, row, digits, sentInfo, hasSite, niche, scoreInfo, waValid };
      })
      .filter(({ row, hasSite, waValid }) => {
        if (!(row.phone || "").trim()) return false;
        if (onlyNoSite && hasSite) return false;
        if (onlyValidWa && waValid !== true) return false;
        return true;
      });
    if (sortByScore) {
      mapped.sort((a, b) => b.scoreInfo.score - a.scoreInfo.score);
    }
    return mapped;
  }, [rows, sentHistory, onlyNoSite, onlyValidWa, waCheckMap, sortByScore]);

  const validWaCount = useMemo(
    () => Object.values(waCheckMap).filter(Boolean).length,
    [waCheckMap]
  );

  async function handleValidateWhatsApp() {
    if (!status?.conectado) {
      setConnMsg("Conecte seu WhatsApp via QR Code antes de validar os números.");
      return;
    }
    const phones = rows
      .map((r) => normalizePhoneDigits(r.phone))
      .filter((d) => d.length >= 10);
    if (!phones.length) return;
    setCheckingWa(true);
    setConnMsg("");
    try {
      const res = await apiFetch<{ ok: boolean; results: Record<string, boolean> }>(
        "/api/v1/whatsapp/check-numbers",
        { method: "POST", body: JSON.stringify({ phones }) }
      );
      if (res.results) {
        const merged = { ...waCheckMap, ...res.results };
        setWaCheckMap(merged);
        // Remove automaticamente da seleção qualquer número que não tenha WhatsApp ativo
        setSelectedIdx((prev) => {
          const next = new Set<number>();
          for (const item of basePhoneLeads) {
            if (prev.has(item.idx) && merged[item.digits] !== false) {
              next.add(item.idx);
            }
          }
          return next;
        });
        const okTot = Object.values(res.results).filter(Boolean).length;
        if (okTot > 0) setOnlyValidWa(true);
        setConnMsg(
          `Validação concluída: ${okTot} de ${Object.keys(res.results).length} números possuem WhatsApp ativo! Filtro "Só WhatsApp" ativado automaticamente.`
        );
      }
    } catch (e) {
      setConnMsg(e instanceof Error ? e.message : "Erro ao validar números no WhatsApp.");
    } finally {
      setCheckingWa(false);
    }
  }

  async function handleCancelCampaign(cid: string) {
    try {
      await apiFetch(`/api/v1/whatsapp/campaigns/${cid}/cancel`, { method: "POST" });
      refreshCampaigns();
    } catch {}
  }

  const nicheOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of basePhoneLeads) {
      counts.set(item.niche, (counts.get(item.niche) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [basePhoneLeads]);

  const allPhoneLeads = useMemo(() => {
    const q = filterQ.trim().toLowerCase();
    return basePhoneLeads.filter(({ row, niche }) => {
      if (selectedNiche !== "__all__" && niche !== selectedNiche) return false;
      if (!q) return true;
      return `${row.title || ""} ${row.category || ""} ${row.input_id || ""} ${row.phone || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [basePhoneLeads, selectedNiche, filterQ]);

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
    try {
      const res = await apiFetch<EvoConnectRes>("/api/v1/whatsapp/connect", {
        method: "POST",
        body: JSON.stringify({}),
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
    setLoadingConn(true);
    try {
      const res = await apiFetch<EvoConnectRes>("/api/v1/whatsapp/disconnect", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setQrCode(null);
      setConfirmDisconnectOpen(false);
      setConnMsg(res.mensagem || "Desconectado.");
      refreshStatus();
    } finally {
      setLoadingConn(false);
    }
  }

  function toggleOne(idx: number) {
    setSelectedIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else if (next.size < remainingToday) {
        next.add(idx);
      }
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

    const safeMin = Math.max(15, Number(minDelaySec) || 45);
    const safeMax = Math.max(safeMin + 10, Number(maxDelaySec) || 90);
    const safeBatch = Math.min(15, Math.max(1, Number(batchSize) || 5));
    const safePauseMin = Math.max(5, Number(batchPauseMin) || 15);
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

    // Modo recomendado: fila em segundo plano no servidor (pode fechar a aba/PC!)
    if (runInBackground) {
      setDispatching(true);
      try {
        const curJob = jobs.find((j) => j.ID === selectedJobId);
        await apiFetch("/api/v1/whatsapp/campaigns", {
          method: "POST",
          body: JSON.stringify({
            name: `${curJob?.Name || "Campanha"} (${targets.length} empresas)`,
            config: {
              job_id: selectedJobId,
              template,
              use_ai: autoAiDispatch,
              offer,
              tone,
              min_delay_sec: safeMin,
              max_delay_sec: safeMax,
              use_batches: useBatches,
              batch_size: safeBatch,
              batch_pause_min: safePauseMin,
            },
            targets: targets.map((t) => ({
              phone: t.row.phone || "",
              title: t.row.title || "",
              custom_message: aiMap[t.idx]?.mensagem?.trim() || "",
              lead: t.row,
            })),
          }),
        });
        setSelectedIdx(new Set());
        setConnMsg(
          `Campanha em segundo plano iniciada para ${targets.length} empresa(s)! Você pode navegar ou fechar a aba que o servidor continua enviando.`
        );
        refreshCampaigns();
      } catch (err) {
        setConnMsg(err instanceof Error ? err.message : "Erro ao iniciar campanha em segundo plano.");
      } finally {
        setDispatching(false);
      }
      return;
    }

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

  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const resetInfo = useMemo(() => {
    // Fuso oficial de Brasília (America/Sao_Paulo = UTC-3 fixo)
    const BR_OFFSET_MS = 3 * 60 * 60 * 1000;
    const nowBrVirtual = new Date(nowTick - BR_OFFSET_MS);
    const nextBrMidnightUtcMs =
      Date.UTC(
        nowBrVirtual.getUTCFullYear(),
        nowBrVirtual.getUTCMonth(),
        nowBrVirtual.getUTCDate() + 1,
        0,
        0,
        0
      ) + BR_OFFSET_MS;
    const diffMs = Math.max(0, nextBrMidnightUtcMs - nowTick);
    const totalMin = Math.ceil(diffMs / 60000);
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    const countdown =
      hours > 0 ? `${hours}h ${String(mins).padStart(2, "0")}min` : `${Math.max(1, mins)} min`;
    return {
      whenLabel: "amanhã às 00:00 (Brasília)",
      timeStr: "00:00",
      countdown,
    };
  }, [nowTick]);

  const DAILY_LIMIT = 15;
  const sentTodayCount = useMemo(() => {
    const BR_OFFSET_MS = 3 * 60 * 60 * 1000;
    const toBrDay = (ms: number) => new Date(ms - BR_OFFSET_MS).toISOString().slice(0, 10);
    const todayBr = toBrDay(nowTick);
    return Object.values(sentHistory).filter((rec) => {
      const raw = String(rec.sent_at || "").trim();
      if (!raw) return false;
      const ms = Date.parse(raw);
      return Number.isFinite(ms) ? toBrDay(ms) === todayBr : raw.startsWith(todayBr);
    }).length;
  }, [sentHistory, nowTick]);
  const remainingToday = Math.max(0, DAILY_LIMIT - sentTodayCount);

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
      {/* BARRA DE CONEXÃO WHATSAPP */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          {/* Status da conexão */}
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
          </div>

          {/* Ações compactas */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSafetyGuide((v) => !v)}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition ${
                showSafetyGuide
                  ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Proteção da conta
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showSafetyGuide ? "rotate-180" : ""}`}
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
                onClick={() => setConfirmDisconnectOpen(true)}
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

        {/* Guia de boas práticas (sempre visível antes de conectar ou ao clicar em "Proteção da conta") */}
        {(showSafetyGuide || (status && !status.conectado)) && (
          <div className="px-5 py-4 bg-emerald-50/40 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                Boas práticas para manter sua conta WhatsApp segura
              </div>
              <span className="text-[11px] font-medium text-emerald-700">
                Cadência segura ativada por padrão
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-[11px]">
              {[
                {
                  title: "1. Número dedicado",
                  desc: "Use um WhatsApp comercial separado — evite conectar seu número pessoal principal.",
                },
                {
                  title: "2. Volume gradual",
                  desc: "Envie para 10 a 15 novos contatos por dia e responda quem interagir com você.",
                },
                {
                  title: "3. Valide antes",
                  desc: "Clique em Validar WhatsApp para evitar envios a telefones fixos ou inexistentes.",
                },
                {
                  title: "4. Mensagem única",
                  desc: "Mantenha a IA ligada e evite links ou textões genéricos logo na primeira mensagem.",
                },
                {
                  title: "5. Respeite Opt-out",
                  desc: "Se alguém não tiver interesse, bloqueie no chat/CRM para nunca mais abordar.",
                },
              ].map((tip) => (
                <div
                  key={tip.title}
                  className="rounded-xl bg-white border border-slate-200/80 p-2.5 space-y-0.5"
                >
                  <div className="font-bold text-slate-800">{tip.title}</div>
                  <p className="text-slate-500 leading-snug">{tip.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mensagens de status (oculta banner redundante enquanto o painel de QR Code está aberto) */}
        {connMsg && !(qrCode && !status?.conectado) && (
          <div className="px-5 py-2.5 bg-blue-50 border-t border-blue-100 text-xs font-medium text-blue-700">
            {connMsg}
          </div>
        )}

        {qrCode && !status?.conectado && (
          <div className="p-6 sm:p-8 bg-gradient-to-br from-slate-50/90 via-white to-emerald-50/40 border-t border-slate-100">
            <div className="max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-[1fr_auto] items-center gap-8">
              {/* Coluna esquerda: instruções passo a passo */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-semibold">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    Aguardando leitura do celular…
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Lock className="w-3 h-3 text-slate-400" />
                    Conexão oficial criptografada
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 tracking-tight">
                    Conecte seu WhatsApp em 3 passos
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Assim que você escanear o código ao lado, a tela atualiza automaticamente.
                  </p>
                </div>

                <ol className="space-y-2.5">
                  {[
                    {
                      num: "1",
                      content: (
                        <>
                          Abra o <strong className="text-slate-900">WhatsApp</strong> no celular
                          comercial que vai realizar os envios.
                        </>
                      ),
                    },
                    {
                      num: "2",
                      content: (
                        <>
                          Toque em <strong className="text-slate-900">Mais opções (⋮)</strong> ou{" "}
                          <strong className="text-slate-900">Configurações</strong> e selecione{" "}
                          <strong className="text-slate-900">Aparelhos conectados</strong>.
                        </>
                      ),
                    },
                    {
                      num: "3",
                      content: (
                        <>
                          Toque em <strong className="text-slate-900">Conectar um aparelho</strong>{" "}
                          e aponte a câmera para o QR Code ao lado.
                        </>
                      ),
                    },
                  ].map((step) => (
                    <li key={step.num} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {step.num}
                      </span>
                      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                        {step.content}
                      </p>
                    </li>
                  ))}
                </ol>

                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={loadingConn}
                    onClick={handleConnect}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-semibold shadow-2xs transition disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingConn ? "animate-spin" : ""}`} />
                    {loadingConn ? "Gerando novo código…" : "Atualizar QR Code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQrCode(null);
                      setConnMsg("");
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 text-xs font-semibold transition"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancelar
                  </button>
                </div>
              </div>

              {/* Coluna direita: moldura do QR Code */}
              <div className="flex flex-col items-center justify-center">
                <div className="relative p-4 bg-white rounded-2xl border border-slate-200/90 shadow-md">
                  {/* Cantoneiras sutis de leitura */}
                  <span className="pointer-events-none absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-emerald-500 rounded-tl-lg" />
                  <span className="pointer-events-none absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-emerald-500 rounded-tr-lg" />
                  <span className="pointer-events-none absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-emerald-500 rounded-bl-lg" />
                  <span className="pointer-events-none absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-emerald-500 rounded-br-lg" />

                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCode}
                    alt="QR Code WhatsApp"
                    className="w-52 h-52 sm:w-56 sm:h-56 object-contain rounded-lg"
                  />
                </div>
                <div className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                  Código válido por tempo limitado
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* WORKSPACE PRINCIPAL EM 2 COLUNAS EQUILIBRADAS (50% / 50%) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* COLUNA ESQUERDA: LISTA DE EMPRESAS */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          {/* Cabeçalho limpo */}
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                1. Selecionar empresas
              </h2>
              <p className="text-xs text-slate-500">
                Escolha a busca, aplique os filtros desejados e marque quem vai receber a mensagem.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-bold whitespace-nowrap shrink-0">
              {selectedIdx.size} selecionada{selectedIdx.size === 1 ? "" : "s"}
            </span>
          </div>

          {/* Controles organizados em 3 blocos intuitivos */}
          <div className="p-4 border-b border-slate-100 space-y-3.5">
            {/* Bloco A: Origem (Busca + Nicho) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-500">Busca minerada</span>
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-blue-600 transition"
                >
                  {jobs.length === 0 ? (
                    <option value="">Nenhuma busca concluída</option>
                  ) : (
                    jobs.map((j) => (
                      <option key={j.ID} value={j.ID}>
                        {j.Name} ({j.Progress?.places || 0})
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-500">Nicho / Categoria</span>
                <select
                  value={selectedNiche}
                  disabled={nicheOptions.length <= 1}
                  onChange={(e) => {
                    setSelectedNiche(e.target.value);
                    setSelectedIdx(new Set());
                  }}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-blue-600 disabled:opacity-60 transition"
                >
                  <option value="__all__">
                    Todos os nichos ({basePhoneLeads.length})
                  </option>
                  {nicheOptions.map(([niche, count]) => (
                    <option key={niche} value={niche}>
                      {niche} ({count})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Bloco B: Busca + Status (Pendentes / Enviados / Todos) */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 flex-1 min-w-[160px] transition">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  value={filterQ}
                  onChange={(e) => setFilterQ(e.target.value)}
                  placeholder="Buscar por nome ou telefone…"
                  className="bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none w-full"
                />
              </div>

              <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-0.5 shrink-0">
                {(
                  [
                    ["pending", `Pendentes (${pendingCount})`],
                    ["sent", `Enviados (${sentCount})`],
                    ["all", `Todos (${allPhoneLeads.length})`],
                  ] as [LeadStatusFilter, string][]
                ).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                      statusFilter === key
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Bloco C: Filtros rápidos & Validação */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOnlyNoSite((v) => !v);
                    setSelectedNiche("__all__");
                    setSelectedIdx(new Set());
                  }}
                  className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition ${
                    onlyNoSite
                      ? "bg-amber-500 border-amber-500 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-800"
                  }`}
                >
                  <Globe className="w-3 h-3" />
                  Só sem site ({noSiteTotal})
                </button>

                <button
                  type="button"
                  onClick={() => setSortByScore((v) => !v)}
                  title="Ordenar empresas pelo Score de Oportunidade (0-100)"
                  className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition ${
                    sortByScore
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700"
                  }`}
                >
                  <ArrowUpDown className="w-3 h-3" />
                  Ordenar por Score
                </button>

                {validWaCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyValidWa((v) => !v);
                      setSelectedIdx(new Set());
                    }}
                    className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition ${
                      onlyValidWa
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    Só WhatsApp ({validWaCount})
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={checkingWa || rows.length === 0}
                onClick={handleValidateWhatsApp}
                title="Verifica quais números têm WhatsApp ativo (elimina telefones fixos)"
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold transition disabled:opacity-50"
              >
                {checkingWa ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                {checkingWa ? "Validando…" : "Validar WhatsApp"}
              </button>
            </div>
          </div>

          {/* Barra de seleção em lote logo acima da lista */}
          {phoneLeads.length > 0 && (() => {
            const visibleWaOkPending = phoneLeads.filter(
              (x) => !x.sentInfo && waCheckMap[x.digits] === true
            );
            return (
              <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 font-medium">
                  Exibindo <strong className="text-slate-800">{phoneLeads.length}</strong> empresa{phoneLeads.length === 1 ? "" : "s"}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {visibleWaOkPending.length > 0 && remainingToday > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIdx(
                            new Set(
                              visibleWaOkPending.slice(0, remainingToday).map((x) => x.idx)
                            )
                          )
                        }
                        className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                      >
                        Selecionar só WA OK ({Math.min(visibleWaOkPending.length, remainingToday)})
                      </button>
                      <span className="text-slate-300">·</span>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={pendingCount === 0 || remainingToday === 0}
                    onClick={() =>
                      setSelectedIdx(
                        new Set(
                          phoneLeads
                            .filter((x) => !x.sentInfo && waCheckMap[x.digits] !== false)
                            .slice(0, remainingToday)
                            .map((x) => x.idx)
                        )
                      )
                    }
                    className="font-semibold text-blue-600 hover:text-blue-700 hover:underline disabled:opacity-40"
                  >
                    Selecionar até {remainingToday} hoje
                  </button>
                  {selectedIdx.size > 0 && (
                    <>
                      <span className="text-slate-300">·</span>
                      <button
                        type="button"
                        onClick={() => setSelectedIdx(new Set())}
                        className="font-semibold text-slate-500 hover:text-slate-800 hover:underline"
                      >
                        Limpar seleção
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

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
              {phoneLeads.map(({ idx, row, digits, sentInfo, scoreInfo, waValid }) => {
                const isAlreadySent = Boolean(sentInfo);
                const firstEmail = (row.emails || "")
                  .split(/[\s,;]+/)
                  .map((s) => s.trim().toLowerCase())
                  .find((s) => s.includes("@"));
                const emailSentInfo =
                  (digits ? emailSentByPhone[digits] : undefined) ||
                  (firstEmail ? emailSentByAddr[firstEmail] : undefined);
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
                          {emailSentInfo && (
                            <span
                              title={`E-mail enviado para ${emailSentInfo.email}${emailSentInfo.subject ? ` · Assunto: ${emailSentInfo.subject}` : ""}`}
                              className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-semibold"
                            >
                              <Mail className="w-2.5 h-2.5" />
                              E-mail enviado
                            </span>
                          )}
                          {!(row.website || "").trim() && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold">
                              Sem site
                            </span>
                          )}
                          <span
                            title={`Score de oportunidade comercial: ${scoreInfo.score}/100 (${scoreInfo.label})`}
                            className={`shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${scoreInfo.badgeCls}`}
                          >
                            {scoreInfo.score >= 80 && <Flame className="w-2.5 h-2.5" />}
                            {scoreInfo.score}
                          </span>
                          {waValid === true && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                              WA OK
                            </span>
                          )}
                          {waValid === false && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-red-50 text-red-600 text-[10px] font-semibold">
                              Sem WA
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
                        {st?.state === "error" && st.detail && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setErrorModal({
                                title: row.title || "Empresa",
                                phone: row.phone || "—",
                                detail: st.detail || "Erro desconhecido no envio.",
                              });
                            }}
                            className="mt-1 text-left text-[11px] font-medium text-red-600 hover:text-red-700 hover:underline truncate max-w-full block"
                          >
                            Motivo: {st.detail}
                          </button>
                        )}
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
                        st.state === "error" ? (
                          <button
                            type="button"
                            onClick={() =>
                              setErrorModal({
                                title: row.title || "Empresa",
                                phone: row.phone || "—",
                                detail: st.detail || "Erro desconhecido no envio.",
                              })
                            }
                            title="Clique para ver o motivo detalhado do erro"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-600 hover:bg-red-100 border border-red-200/80 transition"
                          >
                            <XCircle className="w-3 h-3" />
                            Ver erro
                          </button>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              st.state === "sent"
                                ? "bg-emerald-50 text-emerald-700"
                                : st.state === "analyzing"
                                ? "bg-violet-50 text-violet-700"
                                : st.state === "sending"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                            title={st.detail || ""}
                          >
                            {st.state === "sent" && <CheckCircle2 className="w-3 h-3" />}
                            {st.state === "sent"
                              ? "Enviado"
                              : st.state === "analyzing"
                              ? "IA…"
                              : st.state === "sending"
                              ? "Enviando"
                              : "Fila"}
                          </span>
                        )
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
                        onClick={() => setShowAiDrawer(true)}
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
              <div className="flex flex-col gap-2">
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

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={runInBackground}
                    disabled={dispatching}
                    onChange={(e) => setRunInBackground(e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                  <Cloud className="w-3.5 h-3.5 text-blue-600" />
                  Disparar em segundo plano no servidor (pode fechar a aba)
                </label>
              </div>

              {/* Card informativo de Proteção Anti-Ban (cadência automática fixa para proteger a conta) */}
              <div className="rounded-xl bg-emerald-50/50 border border-emerald-200/80 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    Proteção Anti-Ban Automática
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Ativa
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2">
                    <div className="text-slate-400 font-medium">Intervalo humano</div>
                    <div className="font-mono font-bold text-slate-800 mt-0.5">
                      {minDelaySec}s a {maxDelaySec}s
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2">
                    <div className="text-slate-400 font-medium">Envio em lotes</div>
                    <div className="font-mono font-bold text-slate-800 mt-0.5">
                      {batchSize} empresas / lote
                    </div>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2">
                    <div className="text-slate-400 font-medium">Pausa entre lotes</div>
                    <div className="font-mono font-bold text-slate-800 mt-0.5">
                      ~{batchPauseMin} min automática
                    </div>
                  </div>
                </div>

                {/* Termômetro diário de proteção (Trava fixa de 15/dia) */}
                <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-600">
                      Limite diário de segurança (máx. 15/dia)
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        sentTodayCount >= DAILY_LIMIT
                          ? "text-red-600"
                          : sentTodayCount >= 10
                          ? "text-amber-600"
                          : "text-emerald-700"
                      }`}
                    >
                      {sentTodayCount} / {DAILY_LIMIT} hoje · restam {remainingToday}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, Math.round((sentTodayCount / DAILY_LIMIT) * 100))}%` }}
                      className={`h-full rounded-full transition-all ${
                        sentTodayCount >= DAILY_LIMIT
                          ? "bg-red-500"
                          : sentTodayCount >= 10
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      Reinicia automaticamente <strong className="text-slate-700">{resetInfo.whenLabel}</strong>
                    </span>
                    <span className="font-mono font-semibold text-slate-600">
                      em {resetInfo.countdown}
                    </span>
                  </div>
                </div>

                {remainingToday === 0 ? (
                  <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700 font-medium leading-relaxed">
                    Limite diário de segurança atingido (<strong>15/15 novos contatos hoje</strong>). Novos disparos serão liberados automaticamente{" "}
                    <strong>{resetInfo.whenLabel}</strong> (em <strong>{resetInfo.countdown}</strong>); você pode continuar respondendo clientes normalmente em <strong>Conversas</strong>.
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Para proteger seu WhatsApp contra restrições, cada conta tem trava automática de até{" "}
                    <strong className="text-slate-800">15 novos contatos por dia</strong>, com simulação de digitação humana e pausas entre lotes.
                  </p>
                )}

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

      {/* PAINEL DE CAMPANHAS EM SEGUNDO PLANO NO SERVIDOR */}
      {bgCampaigns.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-blue-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Disparos em segundo plano no servidor
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">Atualiza automaticamente</span>
          </div>
          <div className="divide-y divide-slate-100">
            {bgCampaigns.slice(0, 6).map((c) => {
              const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
              return (
                <div key={c.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 truncate">{c.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === "working"
                            ? "bg-amber-50 text-amber-700"
                            : c.status === "done"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {c.status === "working"
                          ? `Em andamento · Lote ${c.batch_cur}/${c.batch_total}`
                          : c.status === "done"
                          ? "Concluída"
                          : c.status === "cancelled"
                          ? "Cancelada"
                          : "Erro"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">{c.status_text}</div>
                    <div className="flex items-center gap-3 max-w-md">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                        {c.done}/{c.total} ({c.sent_ok} ok · {c.failed} erro)
                      </span>
                    </div>
                  </div>
                  {c.status === "working" && (
                    <button
                      type="button"
                      onClick={() => handleCancelCampaign(c.id)}
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-xs font-semibold shrink-0"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Parar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <ConfirmModal
        open={confirmDisconnectOpen}
        title="Desconectar WhatsApp?"
        description="Seu número será desconectado do WhatsApp. Para enviar novas mensagens depois, basta gerar um novo QR Code."
        confirmLabel="Sim, desconectar"
        cancelLabel="Manter conectado"
        tone="warning"
        loading={loadingConn}
        onConfirm={handleDisconnect}
        onClose={() => setConfirmDisconnectOpen(false)}
      />

      {/* Modal de detalhe do erro de envio */}
      {errorModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          onClick={() => setErrorModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <XCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                    Falha no envio para {errorModal.title}
                  </h3>
                  <p className="text-xs font-mono text-slate-500">{errorModal.phone}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorModal(null)}
                aria-label="Fechar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="p-3.5 rounded-xl bg-red-50/70 border border-red-200 text-xs text-red-800 leading-relaxed break-words">
                {errorModal.detail}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Dica: telefones fixos (ex.: começando com 3 ou 4) frequentemente não possuem conta ativa no WhatsApp e não conseguem receber mensagens.
              </p>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setErrorModal(null)}
                className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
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
