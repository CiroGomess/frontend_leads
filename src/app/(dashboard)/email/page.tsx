"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  Cloud,
  Code2,
  Flame,
  Loader2,
  Mail,
  MessageCircle,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { JobItem, LeadRow, apiFetch } from "@/lib/api";
import { computeLeadScore } from "@/lib/leadScore";

interface EmailStatus {
  configured: boolean;
  from_email: string;
  daily_limit: number;
  sent_today: number;
  remaining_today: number;
}

interface EmailSentRecord {
  email: string;
  phone_digits: string;
  job_id: string;
  lead_title: string;
  subject: string;
  resend_id: string;
  sent_at: string;
}

interface WaSentRecord {
  phone_digits: string;
  job_id: string;
  lead_title: string;
  sent_at: string;
}

interface AiEmailDraft {
  assunto: string;
  preheader: string;
  diagnostico: string[];
  dor_principal: string;
  html: string;
  texto: string;
  model?: string;
}

interface EmailCampaign {
  id: string;
  name: string;
  status: string;
  total: number;
  done: number;
  sent_ok: number;
  failed: number;
  status_text: string;
  created_at: string;
}

type EmailFilter = "pending" | "sent" | "all";
type PreviewDevice = "web" | "mobile" | "code";

const BRAND_COLORS = [
  { label: "Azul", hex: "#2563eb" },
  { label: "Esmeralda", hex: "#059669" },
  { label: "Índigo", hex: "#4f46e5" },
  { label: "Roxo", hex: "#7c3aed" },
  { label: "Âmbar", hex: "#d97706" },
  { label: "Grafite", hex: "#0f172a" },
];

const DEFAULT_SUBJECT = "Uma ideia prática para a {empresa}";
const DEFAULT_BODY = `Olá, equipe da {empresa}! Tudo bem?

Vi o trabalho de vocês no segmento de {categoria} e identifiquei uma oportunidade prática para gerar ainda mais resultados.

Posso compartilhar uma apresentação rápida de 2 minutos sem compromisso?`;

function normalizePhoneDigits(phone?: string): string {
  const digits = (phone || "").replace(/\D+/g, "");
  if (!digits) return "";
  if (digits.length === 10 || digits.length === 11) return "55" + digits;
  return digits;
}

function extractPrimaryEmail(raw?: string): string {
  if (!raw) return "";
  const parts = raw.split(/[\s,;]+/);
  for (const p of parts) {
    const clean = p.trim().toLowerCase().replace(/^["'<(]+|[>"'),;]+$/g, "");
    if (/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(clean)) return clean;
  }
  return "";
}

function buildClientPreviewHtml(
  subject: string,
  bodyText: string,
  leadTitle: string,
  senderName: string,
  brandColor: string
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const paras = bodyText
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map(
      (b) =>
        `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#334155;">${b
          .split("\n")
          .map((l) => esc(l.trim()))
          .join("<br/>")}</p>`
    )
    .join("");
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
        <tr><td style="height:4px;background:${brandColor};font-size:0;">&nbsp;</td></tr>
        <tr><td style="padding:28px 28px 20px 28px;">
          ${
            leadTitle
              ? `<div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${brandColor};margin-bottom:6px;">Para ${esc(leadTitle)}</div>`
              : ""
          }
          <h1 style="margin:0 0 18px 0;font-size:20px;line-height:1.3;color:#0f172a;font-weight:700;">${esc(subject || "Proposta comercial")}</h1>
          ${paras || '<p style="margin:0;font-size:15px;color:#334155;">Escreva sua mensagem…</p>'}
        </td></tr>
        <tr><td style="padding:16px 28px 22px 28px;border-top:1px solid #f1f5f9;background:#f8fafc;">
          <p style="margin:0;font-size:13px;font-weight:600;color:#0f172a;">${esc(senderName || "Equipe Comercial")}</p>
          <p style="margin:4px 0 0 0;font-size:11px;color:#94a3b8;">Se preferir não receber novas mensagens, basta responder este e-mail avisando.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function EmailContent() {
  const searchParams = useSearchParams();
  const initialJob = searchParams.get("job") || "";

  const [emailStatus, setEmailStatus] = useState<EmailStatus | null>(null);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState(initialJob);
  const [rows, setRows] = useState<LeadRow[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<Set<number>>(new Set());
  const [filterQ, setFilterQ] = useState("");
  const [selectedNiche, setSelectedNiche] = useState("__all__");
  const [statusFilter, setStatusFilter] = useState<EmailFilter>("pending");
  const [onlyWithWaSent, setOnlyWithWaSent] = useState(false);

  // Histórico cruzado (E-mail + WhatsApp)
  const [emailSentMap, setEmailSentMap] = useState<Record<string, EmailSentRecord>>({});
  const [waSentMap, setWaSentMap] = useState<Record<string, WaSentRecord>>({});

  // Perfil IA e personalização do e-mail
  const [offer, setOffer] = useState("");
  const [tone, setTone] = useState<"consultivo" | "direto" | "amigavel">("consultivo");
  const [senderName, setSenderName] = useState("Equipe Comercial");
  const [replyTo, setReplyTo] = useState("");
  const [brandColor, setBrandColor] = useState("#2563eb");
  const [customInstructions, setCustomInstructions] = useState("");

  // Compositor & Preview Web/Mobile
  const [composerMode, setComposerMode] = useState<"ai" | "template">("ai");
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("web");
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const [aiDrafts, setAiDrafts] = useState<Record<number, AiEmailDraft>>({});
  const [generatingIdx, setGeneratingIdx] = useState<number | null>(null);
  const [aiError, setAiError] = useState("");

  const [subjectTpl, setSubjectTpl] = useState(DEFAULT_SUBJECT);
  const [bodyTpl, setBodyTpl] = useState(DEFAULT_BODY);
  const [autoAiCampaign, setAutoAiCampaign] = useState(true);

  // Campanhas e feedback
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [sendingSingle, setSendingSingle] = useState(false);
  const [launchingCamp, setLaunchingCamp] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function refreshEmailStatus() {
    try {
      const st = await apiFetch<EmailStatus>("/api/v1/email/status");
      setEmailStatus(st);
    } catch {}
  }

  async function refreshSentHistories() {
    try {
      const [emRes, waRes] = await Promise.all([
        apiFetch<{ items: EmailSentRecord[] }>("/api/v1/email/sent"),
        apiFetch<{ sent?: Record<string, WaSentRecord>; items?: WaSentRecord[] }>("/api/v1/whatsapp/sent"),
      ]);
      const emMap: Record<string, EmailSentRecord> = {};
      for (const it of emRes?.items || []) {
        if (it.email) emMap[it.email.toLowerCase()] = it;
      }
      setEmailSentMap(emMap);

      const wMap: Record<string, WaSentRecord> = {};
      if (waRes?.sent && typeof waRes.sent === "object") {
        for (const [k, v] of Object.entries(waRes.sent)) {
          if (k) wMap[k] = v;
        }
      }
      for (const it of waRes?.items || []) {
        if (it.phone_digits) wMap[it.phone_digits] = it;
      }
      setWaSentMap(wMap);
    } catch {}
  }

  async function refreshCampaigns() {
    try {
      const res = await apiFetch<{ campaigns: EmailCampaign[] }>("/api/v1/email/campaigns");
      setCampaigns(res.campaigns || []);
    } catch {}
  }

  useEffect(() => {
    refreshEmailStatus();
    refreshSentHistories();
    refreshCampaigns();

    apiFetch<{
      profile?: { offer?: string; tone?: string; companyName?: string };
    }>("/api/v1/ai/profile")
      .then((res) => {
        if (res?.profile?.offer) setOffer(res.profile.offer);
        if (res?.profile?.companyName) setSenderName(res.profile.companyName);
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

    const id = setInterval(() => {
      refreshCampaigns();
      refreshSentHistories();
      refreshEmailStatus();
    }, 5000);
    return () => clearInterval(id);
  }, [initialJob]);

  useEffect(() => {
    if (!selectedJobId) {
      setRows([]);
      setSelectedIdx(new Set());
      setAiDrafts({});
      setFocusedIdx(null);
      return;
    }
    apiFetch<LeadRow[]>(`/api/v1/jobs/${selectedJobId}/download?format=json`)
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setRows(list);
        setSelectedIdx(new Set());
        setSelectedNiche("__all__");
        setAiDrafts({});
        setFocusedIdx(null);
      })
      .catch(() => setRows([]));
  }, [selectedJobId]);

  const baseEmailLeads = useMemo(() => {
    return rows
      .map((row, idx) => {
        const email = extractPrimaryEmail(row.emails);
        const phoneDigits = normalizePhoneDigits(row.phone);
        const emailSent = email ? emailSentMap[email] : undefined;
        const waSent = phoneDigits ? waSentMap[phoneDigits] : undefined;
        const niche = (row.category || "").trim() || (row.input_id || "").trim() || "Sem categoria";
        const scoreInfo = computeLeadScore(row);
        return { idx, row, email, phoneDigits, emailSent, waSent, niche, scoreInfo };
      })
      .filter(({ email, waSent }) => {
        if (!email) return false;
        if (onlyWithWaSent && !waSent) return false;
        return true;
      });
  }, [rows, emailSentMap, waSentMap, onlyWithWaSent]);

  const nicheOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of baseEmailLeads) {
      counts.set(item.niche, (counts.get(item.niche) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [baseEmailLeads]);

  const allEmailLeads = useMemo(() => {
    if (selectedNiche === "__all__") return baseEmailLeads;
    return baseEmailLeads.filter((x) => x.niche === selectedNiche);
  }, [baseEmailLeads, selectedNiche]);

  const sentCount = useMemo(() => allEmailLeads.filter((x) => !!x.emailSent).length, [allEmailLeads]);
  const pendingCount = allEmailLeads.length - sentCount;
  const waCrossCount = useMemo(() => allEmailLeads.filter((x) => !!x.waSent).length, [allEmailLeads]);

  const visibleLeads = useMemo(() => {
    const q = filterQ.trim().toLowerCase();
    return allEmailLeads
      .filter(({ row, email, emailSent }) => {
        if (statusFilter === "pending" && emailSent) return false;
        if (statusFilter === "sent" && !emailSent) return false;
        if (!q) return true;
        return (
          (row.title || "").toLowerCase().includes(q) ||
          email.includes(q) ||
          (row.category || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.scoreInfo.score - a.scoreInfo.score);
  }, [allEmailLeads, filterQ, statusFilter]);

  const focusedLead = useMemo(() => {
    if (focusedIdx !== null) {
      const hit = allEmailLeads.find((x) => x.idx === focusedIdx);
      if (hit) return hit;
    }
    return visibleLeads[0] || allEmailLeads[0] || null;
  }, [focusedIdx, allEmailLeads, visibleLeads]);

  const dailyLimit = emailStatus?.daily_limit ?? 50;
  const sentToday = emailStatus?.sent_today ?? 0;
  const remainingToday = emailStatus?.remaining_today ?? Math.max(0, dailyLimit - sentToday);

  function renderVars(tpl: string, row?: LeadRow) {
    return tpl
      .replace(/\{empresa\}/gi, row?.title || "sua empresa")
      .replace(/\{categoria\}/gi, row?.category || "seu segmento")
      .replace(/\{endereco\}/gi, row?.address || "");
  }

  function toggleOne(idx: number) {
    setSelectedIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else if (next.size < remainingToday) next.add(idx);
      return next;
    });
  }

  function selectPending() {
    const pend = visibleLeads.filter((x) => !x.emailSent).slice(0, remainingToday);
    setSelectedIdx(new Set(pend.map((x) => x.idx)));
  }

  async function generateAiEmailForLead(idx: number, row: LeadRow) {
    setGeneratingIdx(idx);
    setFocusedIdx(idx);
    setComposerMode("ai");
    setAiError("");
    try {
      const res = await apiFetch<{
        ok: boolean;
        assunto: string;
        preheader: string;
        diagnostico: string[];
        dor_principal: string;
        html: string;
        texto: string;
        model?: string;
        error?: string;
      }>("/api/v1/ai/generate-email", {
        method: "POST",
        body: JSON.stringify({
          lead: row,
          offer,
          tone,
          sender_name: senderName,
          brand_color: brandColor,
          custom_instructions: customInstructions,
        }),
      });
      setAiDrafts((prev) => ({
        ...prev,
        [idx]: {
          assunto: res.assunto || "",
          preheader: res.preheader || "",
          diagnostico: res.diagnostico || [],
          dor_principal: res.dor_principal || "",
          html: res.html || "",
          texto: res.texto || "",
          model: res.model,
        },
      }));
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "Erro ao gerar e-mail HTML com a IA.");
    } finally {
      setGeneratingIdx(null);
    }
  }

  async function handleUnmarkEmail(email: string) {
    try {
      await apiFetch(`/api/v1/email/sent?email=${encodeURIComponent(email)}`, { method: "DELETE" });
      setEmailSentMap((prev) => {
        const next = { ...prev };
        delete next[email.toLowerCase()];
        return next;
      });
    } catch {}
  }

  const activeDraft = focusedLead ? aiDrafts[focusedLead.idx] : undefined;

  const previewSubject =
    composerMode === "ai" && activeDraft
      ? activeDraft.assunto
      : renderVars(subjectTpl, focusedLead?.row);

  const previewHtml = useMemo(() => {
    if (composerMode === "ai" && activeDraft?.html) {
      return activeDraft.html;
    }
    return buildClientPreviewHtml(
      renderVars(subjectTpl, focusedLead?.row),
      renderVars(bodyTpl, focusedLead?.row),
      focusedLead?.row?.title || "Empresa Exemplo",
      senderName,
      brandColor
    );
  }, [composerMode, activeDraft, subjectTpl, bodyTpl, focusedLead, senderName, brandColor]);

  function updateFocusedDraft(patch: Partial<AiEmailDraft>) {
    if (!focusedLead) return;
    setAiDrafts((prev) => {
      const cur = prev[focusedLead.idx] || {
        assunto: previewSubject,
        preheader: "",
        diagnostico: [],
        dor_principal: "",
        html: previewHtml,
        texto: "",
      };
      return { ...prev, [focusedLead.idx]: { ...cur, ...patch } };
    });
  }

  async function handleSendFocused() {
    if (!focusedLead || !focusedLead.email) return;
    if (!emailStatus?.configured) {
      setFeedbackMsg({ tone: "err", text: "RESEND_API_KEY não configurada no servidor." });
      return;
    }
    setSendingSingle(true);
    setFeedbackMsg(null);
    try {
      await apiFetch("/api/v1/email/send", {
        method: "POST",
        body: JSON.stringify({
          email: focusedLead.email,
          phone: focusedLead.row.phone || "",
          job_id: selectedJobId,
          lead_title: focusedLead.row.title || "",
          lead_category: focusedLead.row.category || "",
          subject: previewSubject,
          html: previewHtml,
          sender_name: senderName,
          brand_color: brandColor,
          reply_to: replyTo,
          force: Boolean(focusedLead.emailSent),
        }),
      });
      setFeedbackMsg({
        tone: "ok",
        text: `E-mail enviado com sucesso para ${focusedLead.row.title} (${focusedLead.email})!`,
      });
      refreshSentHistories();
      refreshEmailStatus();
    } catch (e) {
      setFeedbackMsg({
        tone: "err",
        text: e instanceof Error ? e.message : "Erro ao enviar e-mail.",
      });
    } finally {
      setSendingSingle(false);
    }
  }

  async function handleStartCampaign() {
    if (!emailStatus?.configured) {
      setFeedbackMsg({ tone: "err", text: "RESEND_API_KEY não configurada no servidor." });
      return;
    }
    const targets = allEmailLeads.filter((x) => selectedIdx.has(x.idx) && !x.emailSent);
    if (!targets.length) return;
    setLaunchingCamp(true);
    setFeedbackMsg(null);
    try {
      const curJob = jobs.find((j) => j.ID === selectedJobId);
      await apiFetch("/api/v1/email/campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: `${curJob?.Name || "Campanha E-mail"} (${targets.length})`,
          config: {
            job_id: selectedJobId,
            use_ai: composerMode === "ai" && autoAiCampaign,
            offer,
            tone,
            sender_name: senderName,
            brand_color: brandColor,
            custom_instructions: customInstructions,
            reply_to: replyTo,
            subject: subjectTpl,
            body_text: bodyTpl,
            min_delay_sec: 6,
            max_delay_sec: 14,
          },
          targets: targets.map((t) => ({
            email: t.email,
            phone: t.row.phone || "",
            title: t.row.title || "",
            custom_subject: aiDrafts[t.idx]?.assunto || "",
            custom_html: aiDrafts[t.idx]?.html || "",
            lead: t.row,
          })),
        }),
      });
      setSelectedIdx(new Set());
      setFeedbackMsg({
        tone: "ok",
        text: `Campanha de e-mail iniciada para ${targets.length} empresa(s)! O servidor continua enviando mesmo se você mudar de aba.`,
      });
      refreshCampaigns();
      refreshEmailStatus();
    } catch (e) {
      setFeedbackMsg({
        tone: "err",
        text: e instanceof Error ? e.message : "Erro ao iniciar campanha de e-mail.",
      });
    } finally {
      setLaunchingCamp(false);
    }
  }

  async function handleCancelCampaign(cid: string) {
    try {
      await apiFetch(`/api/v1/email/campaigns/${cid}/cancel`, { method: "POST" });
      refreshCampaigns();
    } catch {}
  }

  const runningCampaigns = campaigns.filter((c) => c.status === "running");

  return (
    <div className="space-y-5">
      {/* BARRA SUPERIOR: STATUS DO SERVIÇO DE E-MAIL + LIMITE DIÁRIO DEFINIDO PELO ADMIN */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <Mail
                className={`w-4 h-4 ${emailStatus?.configured ? "text-blue-600" : "text-slate-400"}`}
              />
              <span className="text-xs font-semibold text-slate-800">Disparo de E-mail</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  emailStatus?.configured
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    emailStatus?.configured ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                {emailStatus?.configured ? "Ativo" : "Aguardando chave"}
              </span>
            </div>

            {emailStatus?.from_email && (
              <span className="text-xs text-slate-500 hidden sm:inline">
                Remetente: <strong className="text-slate-700">{emailStatus.from_email}</strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Termômetro de cota diária controlada pelo Admin */}
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                remainingToday === 0
                  ? "bg-red-50 border-red-200 text-red-700"
                  : "bg-blue-50/70 border-blue-200/80 text-blue-700"
              }`}
              title="Limite diário configurado pelo administrador em Configurações"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {sentToday} / {dailyLimit} hoje
              </span>
              <span className="opacity-75">· restam {remainingToday}</span>
            </div>

            <Link
              href="/agente-ia"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <Bot className="w-3.5 h-3.5 text-purple-600" />
              Perfil IA
            </Link>

            <button
              type="button"
              onClick={() => {
                refreshEmailStatus();
                refreshSentHistories();
                refreshCampaigns();
              }}
              title="Atualizar status"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {feedbackMsg && (
          <div
            className={`px-5 py-2.5 border-t text-xs font-medium flex items-center justify-between gap-3 ${
              feedbackMsg.tone === "ok"
                ? "bg-emerald-50 border-emerald-100 text-emerald-800"
                : "bg-red-50 border-red-100 text-red-700"
            }`}
          >
            <span>{feedbackMsg.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackMsg(null)}
              className="text-[11px] font-bold opacity-70 hover:opacity-100"
            >
              Fechar
            </button>
          </div>
        )}
      </section>

      {/* CAMPANHAS EM ANDAMENTO */}
      {runningCampaigns.length > 0 && (
        <section className="rounded-2xl bg-blue-50/70 border border-blue-200 p-4 space-y-2.5">
          {runningCampaigns.map((c) => {
            const pct = c.total > 0 ? Math.min(100, Math.round((c.done / c.total) * 100)) : 0;
            return (
              <div key={c.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-950">
                    <Cloud className="w-4 h-4 text-blue-600 animate-pulse" />
                    <span>{c.name}</span>
                    <span className="font-normal text-blue-700">— {c.status_text}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-800">
                      {c.done}/{c.total} ({pct}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCancelCampaign(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 text-[11px] font-semibold"
                    >
                      <Square className="w-3 h-3" />
                      Cancelar
                    </button>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-blue-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* WORKSPACE PRINCIPAL EM 2 COLUNAS */}
      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-5 items-start">
        {/* COLUNA ESQUERDA: LISTA DE EMPRESAS COM E-MAIL + STATUS CRUZADO WHATSAPP */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                1. Selecionar empresas com e-mail
              </h2>
              <p className="text-xs text-slate-500">
                Veja quem já recebeu WhatsApp e escolha quais leads abordar por e-mail.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-bold whitespace-nowrap shrink-0">
              {selectedIdx.size} selecionada{selectedIdx.size === 1 ? "" : "s"}
            </span>
          </div>

          <div className="p-4 border-b border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-500">Busca minerada</span>
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-blue-600"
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
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-blue-600 disabled:opacity-60"
                >
                  <option value="__all__">Todos os nichos ({baseEmailLeads.length})</option>
                  {nicheOptions.map(([niche, count]) => (
                    <option key={niche} value={niche}>
                      {niche} ({count})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  value={filterQ}
                  onChange={(e) => setFilterQ(e.target.value)}
                  placeholder="Buscar por empresa ou e-mail…"
                  className="bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none w-full"
                />
              </div>

              <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-0.5 shrink-0">
                {(
                  [
                    ["pending", `Pendentes (${pendingCount})`],
                    ["sent", `Enviados (${sentCount})`],
                    ["all", `Todos (${allEmailLeads.length})`],
                  ] as [EmailFilter, string][]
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

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setOnlyWithWaSent((v) => !v)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border text-[11px] font-semibold transition ${
                  onlyWithWaSent
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-emerald-50/70 border-emerald-200 text-emerald-700 hover:bg-emerald-100/70"
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Já abordado no WhatsApp ({waCrossCount})
              </button>

              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={selectPending}
                  disabled={remainingToday <= 0 || pendingCount === 0}
                  className="font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-40"
                >
                  Selecionar pendentes (máx {remainingToday})
                </button>
                {selectedIdx.size > 0 && (
                  <>
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => setSelectedIdx(new Set())}
                      className="font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Limpar
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="max-h-[600px] overflow-y-auto divide-y divide-slate-100">
            {visibleLeads.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Mail className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Nenhuma empresa com e-mail neste filtro
                </p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Selecione uma busca onde o enriquecimento de e-mails foi ativado ou limpe os filtros acima.
                </p>
              </div>
            ) : (
              visibleLeads.map(({ idx, row, email, emailSent, waSent, scoreInfo }) => {
                const isSelected = selectedIdx.has(idx);
                const isFocused = focusedLead?.idx === idx;
                const hasAi = Boolean(aiDrafts[idx]);
                return (
                  <div
                    key={`${idx}-${email}`}
                    onClick={() => setFocusedIdx(idx)}
                    className={`px-4 py-3 flex items-start gap-3 cursor-pointer transition ${
                      isFocused ? "bg-blue-50/60" : "hover:bg-slate-50/80"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={Boolean(emailSent) || (!isSelected && selectedIdx.size >= remainingToday)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleOne(idx)}
                      className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-40"
                    />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate max-w-[230px]">
                          {row.title || "Empresa"}
                        </span>

                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-amber-800 text-[10px] font-bold">
                          <Flame className="w-2.5 h-2.5" />
                          {scoreInfo.score}
                        </span>

                        {emailSent && (
                          <span
                            title={`E-mail enviado em ${emailSent.sent_at} · Assunto: ${emailSent.subject}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            E-mail enviado
                          </span>
                        )}

                        {waSent && (
                          <span
                            title={`Mensagem WhatsApp enviada em ${waSent.sent_at}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold"
                          >
                            <MessageCircle className="w-2.5 h-2.5" />
                            WA enviado
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                        <span className="font-medium text-slate-700 truncate max-w-[220px]">
                          {email}
                        </span>
                        {row.category && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[160px]">{row.category}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {emailSent && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUnmarkEmail(email);
                          }}
                          title="Liberar para reenvio"
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={generatingIdx === idx}
                        onClick={(e) => {
                          e.stopPropagation();
                          generateAiEmailForLead(idx, row);
                        }}
                        className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-xl border text-[11px] font-semibold transition ${
                          hasAi
                            ? "bg-purple-50 border-purple-200 text-purple-700"
                            : "bg-white border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-700"
                        }`}
                      >
                        {generatingIdx === idx ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        {hasAi ? "HTML pronto" : "Criar HTML IA"}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* COLUNA DIREITA: PERSONALIZAR E-MAIL + PREVIEW WEB / MOBILE / CÓDIGO HTML */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                2. Personalizar e-mail &amp; Preview Web / Mobile
              </h2>
              <p className="text-xs text-slate-500">
                {focusedLead
                  ? `Visualizando para: ${focusedLead.row.title} (${focusedLead.email})`
                  : "Selecione uma empresa à esquerda para personalizar o HTML."}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-0.5">
              <button
                type="button"
                onClick={() => setComposerMode("ai")}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition ${
                  composerMode === "ai"
                    ? "bg-white text-purple-700 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                HTML com IA
              </button>
              <button
                type="button"
                onClick={() => setComposerMode("template")}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition ${
                  composerMode === "template"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                Modelo padrão
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4">
            {/* Personalização visual do e-mail */}
            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Assinatura / Nome do remetente
                  </span>
                  <input
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Ex.: Ciro · Equipe Comercial"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-600"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Responder para (Reply-To opcional)
                  </span>
                  <input
                    value={replyTo}
                    onChange={(e) => setReplyTo(e.target.value)}
                    placeholder="seuemail@suaempresa.com.br"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none focus:border-blue-600"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                    <Palette className="w-3.5 h-3.5 text-slate-400" />
                    Cor principal:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {BRAND_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.label}
                        onClick={() => setBrandColor(c.hex)}
                        className={`w-5 h-5 rounded-full border-2 transition ${
                          brandColor === c.hex
                            ? "border-slate-900 scale-110"
                            : "border-white shadow-xs"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      title="Escolher outra cor"
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>
                </div>

                {composerMode === "ai" && focusedLead && (
                  <button
                    type="button"
                    disabled={generatingIdx === focusedLead.idx}
                    onClick={() => generateAiEmailForLead(focusedLead.idx, focusedLead.row)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs disabled:opacity-60"
                  >
                    {generatingIdx === focusedLead.idx ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {activeDraft ? "Regerar HTML com IA" : "Gerar HTML personalizado"}
                  </button>
                )}
              </div>

              {composerMode === "ai" && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Instruções extras de personalização para a IA (opcional)
                  </span>
                  <input
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    placeholder="Ex.: Destacar atendimento rápido, incluir botão para agendar conversa de 10 min…"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none focus:border-purple-600"
                  />
                </label>
              )}
            </div>

            {aiError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>{aiError}</span>
              </div>
            )}

            {/* Campos editáveis (Assunto + Texto no modo modelo padrão) */}
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Assunto do e-mail</span>
                <input
                  value={composerMode === "ai" && activeDraft ? activeDraft.assunto : subjectTpl}
                  onChange={(e) => {
                    if (composerMode === "ai" && activeDraft) {
                      updateFocusedDraft({ assunto: e.target.value });
                    } else {
                      setSubjectTpl(e.target.value);
                    }
                  }}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-blue-600"
                />
              </label>

              {composerMode === "template" && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Conteúdo do e-mail (variáveis: {"{empresa}"}, {"{categoria}"}, {"{endereco}"})
                  </span>
                  <textarea
                    rows={4}
                    value={bodyTpl}
                    onChange={(e) => setBodyTpl(e.target.value)}
                    className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-600"
                  />
                </label>
              )}
            </div>

            {/* BARRA DE PREVIEW: WEB (DESKTOP) / MOBILE (CELULAR) / CÓDIGO HTML */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100/80">
              <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-800 truncate">
                    Assunto: {previewSubject || "(Sem assunto)"}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    Para: {focusedLead?.email || "contato@empresa.com.br"}
                    {focusedLead?.waSent ? " · ✓ Também abordado no WhatsApp" : ""}
                  </div>
                </div>

                <div className="inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200/80 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("web")}
                    className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold transition ${
                      previewDevice === "web"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    Web
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("mobile")}
                    className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold transition ${
                      previewDevice === "mobile"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Mobile
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice("code")}
                    className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold transition ${
                      previewDevice === "code"
                        ? "bg-white text-purple-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    HTML
                  </button>
                </div>
              </div>

              {previewDevice === "code" ? (
                <div className="p-3 bg-slate-950">
                  <textarea
                    rows={14}
                    value={previewHtml}
                    onChange={(e) => {
                      if (composerMode !== "ai") setComposerMode("ai");
                      updateFocusedDraft({ html: e.target.value });
                    }}
                    className="w-full bg-slate-900 text-emerald-300 font-mono text-[11px] leading-relaxed p-3 rounded-xl border border-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              ) : (
                <div className="p-4 flex justify-center overflow-x-auto">
                  <div
                    className={`transition-all duration-300 bg-white overflow-hidden shadow-md border border-slate-200 ${
                      previewDevice === "mobile"
                        ? "w-[360px] rounded-[28px] border-[6px] border-slate-800"
                        : "w-full rounded-xl"
                    }`}
                  >
                    {previewDevice === "mobile" && (
                      <div className="h-5 bg-slate-800 flex items-center justify-center">
                        <span className="w-16 h-1.5 rounded-full bg-slate-600" />
                      </div>
                    )}
                    <iframe
                      title="Preview do e-mail"
                      sandbox=""
                      srcDoc={previewHtml}
                      className={`w-full border-0 bg-slate-100 ${
                        previewDevice === "mobile" ? "h-[460px]" : "h-[420px]"
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Opção de geração automática pela IA em lote + botões de envio */}
            {composerMode === "ai" && (
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoAiCampaign}
                  onChange={(e) => setAutoAiCampaign(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                />
                <span>
                  Ao disparar em lote, gerar <strong>HTML exclusivo com IA</strong> automaticamente para cada empresa selecionada
                </span>
              </label>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {focusedLead && (
                <button
                  type="button"
                  disabled={sendingSingle || !emailStatus?.configured || remainingToday <= 0}
                  onClick={handleSendFocused}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold disabled:opacity-50 transition"
                >
                  {sendingSingle ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4 text-blue-600" />
                  )}
                  Enviar só para esta empresa
                </button>
              )}

              <button
                type="button"
                disabled={
                  launchingCamp ||
                  selectedIdx.size === 0 ||
                  !emailStatus?.configured ||
                  remainingToday <= 0
                }
                onClick={handleStartCampaign}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs disabled:opacity-50 transition"
              >
                {launchingCamp ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Disparar e-mail para {selectedIdx.size} empresa(s)
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function EmailPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 flex items-center justify-center text-slate-500 text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Carregando Disparo de E-mail…
        </div>
      }
    >
      <EmailContent />
    </Suspense>
  );
}
