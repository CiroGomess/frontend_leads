"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bot,
  Check,
  CheckCircle2,
  Coins,
  Cpu,
  Database,
  Lock,
  Mail,
  RefreshCw,
  Save,
  Server,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { API_BASE, HealthStatus, apiFetch } from "@/lib/api";

interface OpenRouterCredits {
  ok: boolean;
  error?: string;
  total_credits?: number | null;
  total_usage?: number | null;
  remaining_credits?: number | null;
  key_label?: string;
  key_usage?: number | null;
  key_usage_daily?: number | null;
  key_usage_monthly?: number | null;
  key_limit?: number | null;
  key_limit_remaining?: number | null;
  is_free_tier?: boolean | null;
}

interface AiUserUsage {
  owner_user: string;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  last_used_at: string;
}

interface ModelPriceInfo {
  prompt_per_m: number;
  completion_per_m: number;
  context_length: number;
  is_free: boolean;
}

interface AiDayUsage {
  date: string;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
}

interface AiDashboardData {
  configured: boolean;
  active_model: string;
  credits: OpenRouterCredits;
  usage: {
    totals: {
      requests: number;
      prompt_tokens: number;
      completion_tokens: number;
      total_tokens: number;
      cost_usd: number;
    };
    by_day?: AiDayUsage[];
    by_user: AiUserUsage[];
  };
  model_prices?: Record<string, ModelPriceInfo>;
  usd_brl_rate?: number;
  usd_brl_source?: string;
}

interface ModelOption {
  id: string;
  name: string;
  tier: "free" | "paid";
  tag: string;
  desc: string;
}

const MODEL_CATALOG: ModelOption[] = [
  {
    id: "prime-intellect/intellect-4:free",
    name: "Prime Intellect 4",
    tier: "free",
    tag: "Custo zero · Testes",
    desc: "Bom equilíbrio geral, latência baixa e janela longa. Ideal para validar copy antes de escalar.",
  },
  {
    id: "scaledown/toolcall-fast:free",
    name: "ScaleDown ToolCall Fast",
    tier: "free",
    tag: "Gratuito · Tool Calling",
    desc: "Gratuito com suporte a tool/function calling e fluxos estruturados.",
  },
  {
    id: "meta-llama/llama-3.3-70b-instruct:free",
    name: "Llama 3.3 70B Instruct",
    tier: "free",
    tag: "Gratuito · PT-BR Natural",
    desc: "Excelente português brasileiro e escrita consultiva natural para prospecção.",
  },
  {
    id: "google/gemma-3-27b-it:free",
    name: "Gemma 3 27B",
    tier: "free",
    tag: "Gratuito · Estável",
    desc: "Rápido e consistente para mensagens curtas de WhatsApp.",
  },
  {
    id: "qwen/qwen4-35b-a3b",
    name: "Qwen 4 35B A3B",
    tier: "paid",
    tag: "Menor custo na entrada",
    desc: "Ótimo para textos curtos, variações de mensagem ou saída em JSON sem estourar o orçamento.",
  },
  {
    id: "mistralai/mistral-5-nano",
    name: "Mistral 5 Nano",
    tier: "paid",
    tag: "Menor custo saída / veloz",
    desc: "Forte para gerar várias variações de disparo rápido e reduzir repetição em campanhas.",
  },
  {
    id: "deepseek/deepseek-v4.1-flash-1214",
    name: "DeepSeek V4.1 Flash",
    tier: "paid",
    tag: "Resposta imediata",
    desc: "Prioridade em baixíssima latência para WhatsApp interativo e atendimento ao vivo.",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    name: "Claude Haiku 5.5",
    tier: "paid",
    tag: "Resposta imediata · Pro",
    desc: "Altíssima qualidade comercial e baixa latência para WhatsApp ao vivo.",
  },
  {
    id: "openai/gpt-4o-mini",
    name: "GPT-4o Mini",
    tier: "paid",
    tag: "Clássico B2B",
    desc: "Ultra-confiável, econômico e muito consistente seguindo instruções JSON.",
  },
  {
    id: "google/gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    tier: "paid",
    tag: "Rápido · PT-BR Top",
    desc: "Ótima velocidade, baixo custo e excelente naturalidade em português.",
  },
  {
    id: "anthropic/claude-3.5-sonnet",
    name: "Claude 3.5 Sonnet",
    tier: "paid",
    tag: "Copywriting Premium",
    desc: "Máxima persuasão e precisão para abordagens comerciais de alto ticket.",
  },
];

const LOBE_CDN = "https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons";

function getOfficialLogoUrl(modelId: string): string {
  const low = modelId.toLowerCase();
  const prefix = low.split("/")[0] || "";
  if (low.startsWith("google/gemma")) return `${LOBE_CDN}/gemma-color.svg`;
  if (prefix === "google") return `${LOBE_CDN}/gemini-color.svg`;
  if (prefix === "anthropic") return `${LOBE_CDN}/claude-color.svg`;
  if (prefix === "openai") return `${LOBE_CDN}/openai.svg`;
  if (prefix === "meta-llama") return `${LOBE_CDN}/meta-color.svg`;
  if (prefix === "deepseek") return `${LOBE_CDN}/deepseek-color.svg`;
  if (prefix === "mistralai") return `${LOBE_CDN}/mistral-color.svg`;
  if (prefix === "qwen") return `${LOBE_CDN}/qwen-color.svg`;
  if (prefix === "prime-intellect") {
    return "https://www.google.com/s2/favicons?domain=primeintellect.ai&sz=64";
  }
  if (prefix === "scaledown") {
    return "https://www.google.com/s2/favicons?domain=scaledown.ai&sz=64";
  }
  return `${LOBE_CDN}/openrouter.svg`;
}

function ProviderLogo({ modelId }: { modelId: string }) {
  const [broken, setBroken] = useState(false);
  const logoUrl = getOfficialLogoUrl(modelId);
  const label = (modelId.split("/")[0] || "AI").slice(0, 2).toUpperCase();

  if (!broken) {
    return (
      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/90 shadow-2xs flex items-center justify-center shrink-0 p-1.5 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoUrl}
          alt={modelId}
          loading="lazy"
          onError={() => setBroken(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className="w-8 h-8 rounded-lg bg-violet-50 border border-violet-200 text-violet-700 font-display text-[11px] font-bold flex items-center justify-center shrink-0">
      {label}
    </div>
  );
}

function fmtUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  return `$${Number(v).toFixed(4)}`;
}

function fmtBrl(usd: number | null | undefined, rate: number): string {
  if (usd === null || usd === undefined || Number.isNaN(Number(usd))) return "—";
  const val = Number(usd) * (rate || 5.8);
  const digits = val > 0 && val < 0.1 ? 4 : 2;
  return val.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtDayLabel(iso: string): string {
  const parts = (iso || "").split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

function fmtPerM(v: number): string {
  if (v <= 0) return "$0";
  if (v < 0.01) return `$${v.toFixed(4)}`;
  if (v < 1) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(2)}`;
}

function fmtCtx(n: number): string {
  if (!n) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".0", "")}M ctx`;
  return `${Math.round(n / 1000)}k ctx`;
}

function fmtNum(v: number | null | undefined): string {
  return (Number(v) || 0).toLocaleString("pt-BR");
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

  // OpenRouter Admin Dashboard
  const [aiDash, setAiDash] = useState<AiDashboardData | null>(null);
  const [loadingAi, setLoadingAi] = useState(true);
  const [selectedModel, setSelectedModel] = useState("prime-intellect/intellect-4:free");
  const [customModel, setCustomModel] = useState("");
  const [savingModel, setSavingModel] = useState(false);
  const [modelSavedMsg, setModelSavedMsg] = useState("");
  const [modelFilter, setModelFilter] = useState<"all" | "free" | "paid">("all");
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  // Controle Admin de E-mail (Resend + Limite diário)
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [emailDailyLimit, setEmailDailyLimit] = useState(50);
  const [emailFromAddr, setEmailFromAddr] = useState("");
  const [emailSentTodayTotal, setEmailSentTodayTotal] = useState(0);
  const [savingEmailCfg, setSavingEmailCfg] = useState(false);
  const [emailCfgSavedMsg, setEmailCfgSavedMsg] = useState("");

  async function loadEmailSettings() {
    try {
      const d = await apiFetch<{
        configured: boolean;
        daily_limit: number;
        from_email: string;
        sent_today_total: number;
      }>("/api/v1/admin/email-settings");
      setEmailConfigured(Boolean(d.configured));
      if (d.daily_limit) setEmailDailyLimit(d.daily_limit);
      setEmailFromAddr(d.from_email || "");
      setEmailSentTodayTotal(Number(d.sent_today_total || 0));
    } catch {}
  }

  async function handleSaveEmailSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingEmailCfg(true);
    setEmailCfgSavedMsg("");
    try {
      const res = await apiFetch<{ ok: boolean; daily_limit: number; from_email: string }>(
        "/api/v1/admin/email-settings",
        {
          method: "POST",
          body: JSON.stringify({
            daily_limit: Number(emailDailyLimit) || 50,
            from_email: emailFromAddr.trim(),
          }),
        }
      );
      if (res.daily_limit) setEmailDailyLimit(res.daily_limit);
      if (res.from_email) setEmailFromAddr(res.from_email);
      setEmailCfgSavedMsg("Configurações de e-mail salvas no banco!");
      setTimeout(() => setEmailCfgSavedMsg(""), 3500);
    } catch (err) {
      setEmailCfgSavedMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingEmailCfg(false);
    }
  }

  async function loadAiDashboard() {
    setLoadingAi(true);
    try {
      const d = await apiFetch<AiDashboardData>("/api/v1/admin/ai-dashboard");
      setAiDash(d);
      if (d.active_model) {
        setSelectedModel(d.active_model);
        if (!MODEL_CATALOG.some((m) => m.id === d.active_model)) {
          setCustomModel(d.active_model);
        }
      }
    } catch {
    } finally {
      setLoadingAi(false);
    }
  }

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
    loadAiDashboard();
    loadEmailSettings();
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

  function handleSavePrefs(e: React.FormEvent) {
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

  async function handleSaveModel(modelId?: string) {
    const target = (modelId || customModel.trim() || selectedModel).trim();
    if (!target || !target.includes("/")) return;
    setSavingModel(true);
    setModelSavedMsg("");
    try {
      await apiFetch("/api/v1/admin/ai-model", {
        method: "POST",
        body: JSON.stringify({ model: target }),
      });
      setSelectedModel(target);
      setModelSavedMsg(`Modelo ativo atualizado para ${target}`);
      loadAiDashboard();
      setTimeout(() => setModelSavedMsg(""), 4000);
    } catch (err) {
      setModelSavedMsg(err instanceof Error ? err.message : "Erro ao salvar modelo.");
    } finally {
      setSavingModel(false);
    }
  }

  const pgOk = Boolean(health?.database?.connected);
  const credits = aiDash?.credits;
  const totals = aiDash?.usage?.totals;
  const byUser = aiDash?.usage?.by_user || [];
  const byDay = aiDash?.usage?.by_day || [];
  const usdBrlRate = Number(aiDash?.usd_brl_rate || 5.8);
  const visibleModels = MODEL_CATALOG.filter((m) =>
    modelFilter === "all" ? true : m.tier === modelFilter
  );

  const balanceUsdNum =
    credits?.remaining_credits !== null && credits?.remaining_credits !== undefined
      ? Number(credits.remaining_credits)
      : credits?.key_limit_remaining !== null && credits?.key_limit_remaining !== undefined
      ? Number(credits.key_limit_remaining)
      : null;

  const spentUsdNum =
    credits?.total_usage !== null && credits?.total_usage !== undefined
      ? Number(credits.total_usage)
      : credits?.key_usage !== null && credits?.key_usage !== undefined
      ? Number(credits.key_usage)
      : Number(totals?.cost_usd || 0);

  const displayBalance =
    balanceUsdNum !== null
      ? fmtUsd(balanceUsdNum)
      : credits?.is_free_tier
      ? "Conta Free"
      : "—";

  const displaySpent = fmtUsd(spentUsdNum);

  const activeDayItem =
    byDay.find((d) => d.date === hoveredDay) ||
    [...byDay].reverse().find((d) => d.total_tokens > 0 || d.cost_usd > 0) ||
    byDay[byDay.length - 1] ||
    null;

  const period14Tokens = byDay.reduce((acc, d) => acc + d.total_tokens, 0);
  const period14CostUsd = byDay.reduce((acc, d) => acc + d.cost_usd, 0);
  const maxCostUsd = Math.max(0.0001, ...byDay.map((d) => d.cost_usd));
  const maxTokens = Math.max(1, ...byDay.map((d) => d.total_tokens));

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
            value: aiDash?.configured ? "Conectada" : "Sem chave no .env",
            sub: aiDash?.active_model || selectedModel,
            ok: Boolean(aiDash?.configured),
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

      {/* PAINEL OPENROUTER: CRÉDITOS, MODELOS (FREE/PAGOS) E CONSUMO DE TOKENS POR USUÁRIO */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                OpenRouter — Modelos, Créditos &amp; Tokens por Usuário
              </h2>
              <p className="text-xs text-slate-500">
                Troque o modelo da IA em tempo real (gratuitos ou pagos) e acompanhe saldo e consumo de cada usuário.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadAiDashboard}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAi ? "animate-spin" : ""}`} />
            Atualizar conta
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* KPIs da conta OpenRouter e Tokens */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">Créditos OpenRouter</div>
                <div className="mt-1 font-display text-xl font-bold text-emerald-600 font-mono">
                  {displayBalance}
                </div>
                <div className="text-[11px] font-semibold text-emerald-700/90 font-mono">
                  {balanceUsdNum !== null ? `≈ ${fmtBrl(balanceUsdNum, usdBrlRate)}` : ""}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {credits?.total_credits != null
                    ? `Total carregado: ${fmtUsd(credits.total_credits)} (${fmtBrl(credits.total_credits, usdBrlRate)})`
                    : credits?.key_limit != null
                    ? `Limite da chave: ${fmtUsd(credits.key_limit)}`
                    : credits?.key_label || "Saldo em tempo real"}
                </div>
              </div>
              <Wallet className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">Gasto na Conta (USD / BRL)</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900 font-mono">
                  {displaySpent}
                </div>
                <div className="text-[11px] font-semibold text-blue-700 font-mono">
                  ≈ {fmtBrl(spentUsdNum, usdBrlRate)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {credits?.key_usage_monthly != null
                    ? `Mês: ${fmtUsd(credits.key_usage_monthly)} (${fmtBrl(credits.key_usage_monthly, usdBrlRate)})`
                    : `Cotação: 1 USD = R$ ${usdBrlRate.toFixed(2).replace(".", ",")}`}
                </div>
              </div>
              <Coins className="w-4 h-4 text-amber-500 shrink-0" />
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">Tokens Consumidos</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900 font-mono">
                  {fmtNum(totals?.total_tokens)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  In: {fmtNum(totals?.prompt_tokens)} · Out: {fmtNum(totals?.completion_tokens)}
                </div>
              </div>
              <Cpu className="w-4 h-4 text-violet-600 shrink-0" />
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">Chamadas de IA</div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900 font-mono">
                  {fmtNum(totals?.requests)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {byUser.length} usuário(s) ativos na IA
                </div>
              </div>
              <Activity className="w-4 h-4 text-blue-600 shrink-0" />
            </div>
          </div>

          {/* GRÁFICO DE BARRAS DIÁRIO: GASTOS (USD + BRL) & TOKENS (ÚLTIMOS 14 DIAS) */}
          <div className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs font-bold text-slate-900">
                    Consumo Diário de IA (Últimos 14 dias)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-mono font-semibold text-slate-600">
                    1 USD = R$ {usdBrlRate.toFixed(2).replace(".", ",")}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Período (14d):{" "}
                  <strong className="text-slate-800">{fmtNum(period14Tokens)} tokens</strong> ·{" "}
                  <strong className="text-emerald-700">{fmtUsd(period14CostUsd)}</strong>{" "}
                  (<strong className="text-blue-700">{fmtBrl(period14CostUsd, usdBrlRate)}</strong>)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shrink-0" />
                  Gasto (USD / R$)
                </span>
                <span className="inline-flex items-center gap-1.5 text-violet-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-violet-600 shrink-0" />
                  Tokens
                </span>
              </div>
            </div>

            {/* Detalhe do dia em foco (hover ou clique nas barras) */}
            {activeDayItem && (
              <div className="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-mono text-[11px] font-bold">
                    {fmtDayLabel(activeDayItem.date)}
                  </span>
                  <span className="text-slate-500 text-[11px]">
                    {fmtNum(activeDayItem.requests)} chamada(s)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    USD: <strong className="text-emerald-700">{fmtUsd(activeDayItem.cost_usd)}</strong>
                  </span>
                  <span className="text-slate-600">
                    BRL: <strong className="text-blue-700">{fmtBrl(activeDayItem.cost_usd, usdBrlRate)}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-violet-600" />
                    Tokens:{" "}
                    <strong className="text-violet-700">{fmtNum(activeDayItem.total_tokens)}</strong>{" "}
                    <span className="text-slate-400">
                      (In {fmtNum(activeDayItem.prompt_tokens)} / Out {fmtNum(activeDayItem.completion_tokens)})
                    </span>
                  </span>
                </div>
              </div>
            )}

            {/* Gráfico de barras agrupadas: Verde (Gasto USD/BRL) + Roxa (Tokens) lado a lado */}
            <div className="rounded-xl bg-white border border-slate-200/80 px-3 pt-4 pb-2.5 overflow-x-auto">
              <div className="grid grid-cols-[repeat(14,minmax(34px,1fr))] gap-1.5 sm:gap-2 items-end h-44">
                {byDay.map((d, i) => {
                  const costPct = d.cost_usd > 0 ? Math.max(8, Math.round((d.cost_usd / maxCostUsd) * 100)) : 2;
                  const tokPct = d.total_tokens > 0 ? Math.max(8, Math.round((d.total_tokens / maxTokens) * 100)) : 2;
                  const isActive = activeDayItem?.date === d.date;
                  const isToday = i === byDay.length - 1;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onMouseEnter={() => setHoveredDay(d.date)}
                      onFocus={() => setHoveredDay(d.date)}
                      onClick={() => setHoveredDay(d.date)}
                      title={`${fmtDayLabel(d.date)} · ${fmtUsd(d.cost_usd)} (${fmtBrl(d.cost_usd, usdBrlRate)}) · ${fmtNum(d.total_tokens)} tokens`}
                      className={`group flex flex-col items-center justify-end h-full gap-1.5 px-1 pt-1 rounded-lg outline-none transition ${
                        isActive ? "bg-slate-50" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <div className="w-full flex-1 flex items-end justify-center gap-1">
                        {/* Barra 1: Gasto (USD / BRL) */}
                        <div
                          style={{ height: `${costPct}%` }}
                          className={`w-1/2 max-w-[14px] rounded-t-md transition-all duration-300 ${
                            d.cost_usd === 0
                              ? "bg-slate-100"
                              : isActive
                              ? "bg-emerald-500 shadow-xs"
                              : "bg-emerald-400/85 group-hover:bg-emerald-500"
                          }`}
                        />
                        {/* Barra 2: Tokens */}
                        <div
                          style={{ height: `${tokPct}%` }}
                          className={`w-1/2 max-w-[14px] rounded-t-md transition-all duration-300 ${
                            d.total_tokens === 0
                              ? "bg-slate-100"
                              : isActive
                              ? "bg-violet-600 shadow-xs"
                              : "bg-violet-400/85 group-hover:bg-violet-600"
                          }`}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-mono leading-none pb-0.5 ${
                          isActive
                            ? "font-bold text-slate-900"
                            : isToday
                            ? "font-semibold text-blue-600"
                            : "text-slate-400"
                        }`}
                      >
                        {fmtDayLabel(d.date)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Seletor de Modelos */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  Escolher modelo ativo da OpenRouter
                </h3>
                <p className="text-[11px] text-slate-500">
                  Modelo atual: <span className="font-mono font-semibold text-violet-700">{aiDash?.active_model || selectedModel}</span>
                </p>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-0.5">
                {(
                  [
                    ["all", "Todos"],
                    ["free", "Gratuitos (:free)"],
                    ["paid", "Pagos (Produção)"],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setModelFilter(k)}
                    className={`h-7 px-3 rounded-lg text-[11px] font-semibold transition ${
                      modelFilter === k
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {visibleModels.map((m) => {
                const isSelected = selectedModel === m.id;
                const isActiveServer = aiDash?.active_model === m.id;
                const livePrice = aiDash?.model_prices?.[m.id];
                const isFreeEffective = livePrice ? livePrice.is_free : m.tier === "free";
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setSelectedModel(m.id);
                      setCustomModel("");
                    }}
                    className={`text-left p-3.5 rounded-xl border transition space-y-2 flex flex-col justify-between ${
                      isSelected
                        ? "bg-violet-50/70 border-violet-500 ring-2 ring-violet-500/20"
                        : "bg-slate-50/60 border-slate-200/80 hover:bg-slate-50"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <ProviderLogo modelId={m.id} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <span className="truncate">{m.name}</span>
                              {isActiveServer && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold shrink-0">
                                  EM USO
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                              {m.id}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            isFreeEffective
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}
                        >
                          {isFreeEffective ? "Grátis" : "Pago"}
                        </span>
                      </div>
                      <div className="text-[10px] font-semibold text-violet-700">{m.tag}</div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{m.desc}</p>
                    </div>

                    {/* Preço real puxado automaticamente da OpenRouter (/api/v1/models) */}
                    <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                      {livePrice ? (
                        livePrice.is_free ? (
                          <span className="text-emerald-600 font-bold">
                            $0,00 / 1M tokens (Grátis)
                          </span>
                        ) : (
                          <span className="text-slate-700 font-semibold">
                            In: <strong className="text-slate-900">{fmtPerM(livePrice.prompt_per_m)}</strong>
                            {" · "}
                            Out: <strong className="text-slate-900">{fmtPerM(livePrice.completion_per_m)}</strong>
                            <span className="text-slate-400"> /1M</span>
                          </span>
                        )
                      ) : (
                        <span className="text-slate-400">
                          {loadingAi ? "Consultando preço…" : "Preço sob consulta na OpenRouter"}
                        </span>
                      )}
                      {livePrice && livePrice.context_length > 0 && (
                        <span className="text-slate-400 shrink-0">
                          {fmtCtx(livePrice.context_length)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Modelo personalizado + botão salvar */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                <input
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  placeholder="Ou digite qualquer outro ID de modelo OpenRouter (ex.: openai/gpt-4.1-mini)"
                  className="flex-1 h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-xs font-mono outline-none"
                />
              </div>

              <div className="flex items-center gap-3">
                {modelSavedMsg && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <Check className="w-3.5 h-3.5" />
                    {modelSavedMsg}
                  </span>
                )}
                <button
                  type="button"
                  disabled={savingModel}
                  onClick={() => handleSaveModel()}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingModel ? "Salvando…" : "Aplicar modelo selecionado"}
                </button>
              </div>
            </div>
          </div>

          {/* Tabela de consumo de tokens por usuário */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900">
              Consumo de tokens por usuário do sistema
            </h3>
            {byUser.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                Ainda não há consumo registrado. Assim que você ou algum cliente gerar mensagens ou usar o Copiloto IA, os tokens aparecerão aqui por usuário.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                    <tr>
                      <th className="px-4 py-2.5">Usuário</th>
                      <th className="px-4 py-2.5 text-right">Chamadas</th>
                      <th className="px-4 py-2.5 text-right">Tokens Entrada</th>
                      <th className="px-4 py-2.5 text-right">Tokens Saída</th>
                      <th className="px-4 py-2.5 text-right">Total Tokens</th>
                      <th className="px-4 py-2.5 text-right">Custo (USD)</th>
                      <th className="px-4 py-2.5 text-right">Custo (R$)</th>
                      <th className="px-4 py-2.5 text-right">Último uso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {byUser.map((u) => (
                      <tr key={u.owner_user} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-bold text-slate-900">{u.owner_user}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                          {fmtNum(u.requests)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                          {fmtNum(u.prompt_tokens)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-600">
                          {fmtNum(u.completion_tokens)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-violet-700">
                          {fmtNum(u.total_tokens)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-700">
                          {fmtUsd(u.cost_usd)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-blue-700">
                          {fmtBrl(u.cost_usd, usdBrlRate)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[11px] text-slate-400">
                          {u.last_used_at
                            ? new Date(u.last_used_at).toLocaleString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Grid inferior em 2 colunas limpas */}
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

          <form onSubmit={handleSavePrefs} className="p-6 space-y-5">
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
                <span className="text-slate-500">{k}</span>
                <span className="font-semibold text-slate-900 text-right truncate">{v}</span>
              </div>
            ))}
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-2">
            <Link
              href="/usuarios"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition"
            >
              <Users className="w-3.5 h-3.5" />
              Gerenciar usuários
            </Link>
          </div>
        </section>
      </div>

      {/* CONTROLE ADMIN DE E-MAIL (RESEND + LIMITE DIÁRIO POR USUÁRIO) */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Disparo de E-mail (Resend) &amp; Limite Diário
              </h2>
              <p className="text-xs text-slate-500">
                Defina o máximo de e-mails por dia permitido para cada usuário e o remetente oficial.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                emailConfigured
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  emailConfigured ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {emailConfigured ? "Resend conectado" : "RESEND_API_KEY ausente"}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
              {emailSentTodayTotal} enviados hoje (geral)
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveEmailSettings} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Limite máximo de e-mails por dia (por usuário)
              </span>
              <input
                type="number"
                min={1}
                max={5000}
                value={emailDailyLimit}
                onChange={(e) => setEmailDailyLimit(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-900 outline-none focus:bg-white focus:border-blue-600"
              />
              <span className="block text-[11px] text-slate-500">
                Trava automática aplicada em envios individuais e campanhas em segundo plano.
              </span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">
                Remetente oficial (From · domínio verificado no Resend)
              </span>
              <input
                type="text"
                value={emailFromAddr}
                onChange={(e) => setEmailFromAddr(e.target.value)}
                placeholder="Ex.: Maps Leads <contato@seudominio.com.br>"
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 outline-none focus:bg-white focus:border-blue-600"
              />
              <span className="block text-[11px] text-slate-500">
                Use um domínio verificado na sua conta Resend para máxima entrega na caixa principal.
              </span>
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-emerald-600">
              {emailCfgSavedMsg}
            </span>
            <button
              type="submit"
              disabled={savingEmailCfg}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs disabled:opacity-60 transition"
            >
              <Save className="w-3.5 h-3.5" />
              {savingEmailCfg ? "Salvando…" : "Salvar limite de e-mail"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
