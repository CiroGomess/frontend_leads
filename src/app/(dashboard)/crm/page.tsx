"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  Kanban,
  List,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { getTagDef } from "@/lib/tags";
import { ConfirmModal } from "@/components/ConfirmModal";

export type CrmStage =
  | "novo"
  | "abordado"
  | "respondeu"
  | "reuniao"
  | "proposta"
  | "fechado"
  | "perdido";

interface CrmDeal {
  phone_digits: string;
  phone_display: string;
  company_name: string;
  category: string;
  stage: CrmStage;
  deal_value: number;
  notes: string;
  last_contact_at: string;
  updated_at: string;
  hours_since_contact: number;
  needs_followup: boolean;
  tags?: string[];
  blacklisted?: boolean;
}

interface CrmTask {
  id: string;
  phone_digits: string;
  phone_display: string;
  lead_name: string;
  title: string;
  due_at: string;
  done: boolean;
  notes: string;
  is_overdue: boolean;
  is_today: boolean;
}

interface BlacklistItem {
  phone_digits: string;
  phone_display: string;
  contact_name: string;
  reason: string;
  blocked_at: string;
}

const STAGES: { key: CrmStage; label: string; dot: string; accentBar: string; hdrCls: string }[] = [
  { key: "abordado", label: "Abordado", dot: "bg-blue-500", accentBar: "bg-blue-500", hdrCls: "bg-blue-50 text-blue-700" },
  { key: "respondeu", label: "Respondeu", dot: "bg-emerald-500", accentBar: "bg-emerald-500", hdrCls: "bg-emerald-50 text-emerald-700" },
  { key: "reuniao", label: "Reunião", dot: "bg-violet-500", accentBar: "bg-violet-500", hdrCls: "bg-violet-50 text-violet-700" },
  { key: "proposta", label: "Proposta", dot: "bg-amber-500", accentBar: "bg-amber-500", hdrCls: "bg-amber-50 text-amber-800" },
  { key: "fechado", label: "Fechado", dot: "bg-emerald-600", accentBar: "bg-emerald-600", hdrCls: "bg-emerald-100 text-emerald-800" },
  { key: "novo", label: "Novo Lead", dot: "bg-slate-400", accentBar: "bg-slate-400", hdrCls: "bg-slate-100 text-slate-700" },
  { key: "perdido", label: "Perdido", dot: "bg-red-500", accentBar: "bg-red-500", hdrCls: "bg-red-50 text-red-700" },
];

const ACTIVE_PIPELINE_STAGES = STAGES.filter((s) =>
  ["abordado", "respondeu", "reuniao", "proposta", "fechado"].includes(s.key)
);

function fmtRelativeHours(hours: number): string {
  const h = Math.max(0, Math.round(hours || 0));
  if (h < 1) return "agora";
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  return `há ${d}d`;
}

function fmtBRL(v: number): string {
  return (Number(v) || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

function fmtDue(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.replace("T", " ");
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function defaultTomorrow14(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(14, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function CrmInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [activeView, setActiveView] = useState<"kanban" | "lista" | "perdidos" | "bloqueados">(
    initialTab === "bloqueados" ? "bloqueados" : "kanban"
  );

  const [deals, setDeals] = useState<CrmDeal[]>([]);
  const [tasks, setTasks] = useState<CrmTask[]>([]);
  const [pendingAlert, setPendingAlert] = useState(0);
  const [blacklist, setBlacklist] = useState<BlacklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [onlyFollowup, setOnlyFollowup] = useState(false);

  // Drag & Drop state
  const [draggingPhone, setDraggingPhone] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<CrmStage | null>(null);

  // Editar deal
  const [editing, setEditing] = useState<CrmDeal | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editStage, setEditStage] = useState<CrmStage>("abordado");
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal agendar lembrete
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskPhone, setTaskPhone] = useState("");
  const [taskLeadName, setTaskLeadName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState(defaultTomorrow14());
  const [taskNotes, setTaskNotes] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  // Bloqueio manual
  const [blPhone, setBlPhone] = useState("");
  const [blName, setBlName] = useState("");
  const [blReason, setBlReason] = useState("Sem interesse / Opt-out");
  const [savingBl, setSavingBl] = useState(false);
  const [blockTarget, setBlockTarget] = useState<CrmDeal | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<CrmDeal | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (initialTab === "bloqueados") setActiveView("bloqueados");
  }, [initialTab]);

  async function loadAll(silent = false) {
    if (!silent) setLoading(true);
    try {
      const [dealsRes, tasksRes, blRes] = await Promise.all([
        apiFetch<{ deals: CrmDeal[] }>("/api/v1/crm/deals"),
        apiFetch<{ tasks: CrmTask[]; pending_alert: number }>("/api/v1/crm/tasks"),
        apiFetch<{ items: BlacklistItem[] }>("/api/v1/whatsapp/blacklist"),
      ]);
      setDeals(Array.isArray(dealsRes.deals) ? dealsRes.deals : []);
      setTasks(Array.isArray(tasksRes.tasks) ? tasksRes.tasks : []);
      setPendingAlert(Number(tasksRes.pending_alert || 0));
      setBlacklist(Array.isArray(blRes.items) ? blRes.items : []);
    } catch {
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(false);
    const id = setInterval(() => loadAll(true), 12000);
    return () => clearInterval(id);
  }, []);

  async function moveStage(deal: CrmDeal, nextStage: CrmStage) {
    if (deal.stage === nextStage) return;
    setDeals((prev) =>
      prev.map((d) =>
        d.phone_digits === deal.phone_digits ? { ...d, stage: nextStage } : d
      )
    );
    try {
      await apiFetch("/api/v1/crm/deals", {
        method: "POST",
        body: JSON.stringify({
          phone_digits: deal.phone_digits,
          company_name: deal.company_name,
          category: deal.category,
          stage: nextStage,
        }),
      });
    } catch {
      loadAll(true);
    }
  }

  function handleDropOnStage(stage: CrmStage) {
    setDragOverStage(null);
    if (!draggingPhone) return;
    const deal = deals.find((d) => d.phone_digits === draggingPhone);
    setDraggingPhone(null);
    if (deal && deal.stage !== stage) {
      moveStage(deal, stage);
    }
  }

  function openEdit(deal: CrmDeal) {
    setEditing(deal);
    setEditValue(deal.deal_value ? String(deal.deal_value) : "");
    setEditNotes(deal.notes || "");
    setEditStage(deal.stage);
  }

  function openNewTask(deal?: CrmDeal, presetDateKey?: string) {
    setTaskPhone(deal?.phone_digits || "");
    setTaskLeadName(deal?.company_name || deal?.phone_display || "");
    setTaskTitle(deal ? `Ligar / retornar para ${deal.company_name || deal.phone_display}` : "");
    setTaskDue(presetDateKey ? `${presetDateKey}T14:00` : defaultTomorrow14());
    setTaskNotes("");
    setTaskModalOpen(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const numVal = parseFloat(editValue.replace(",", ".")) || 0;
      await apiFetch("/api/v1/crm/deals", {
        method: "POST",
        body: JSON.stringify({
          phone_digits: editing.phone_digits,
          company_name: editing.company_name,
          category: editing.category,
          stage: editStage,
          deal_value: numVal,
          notes: editNotes,
        }),
      });
      setEditing(null);
      loadAll(true);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim() || !taskDue) return;
    setSavingTask(true);
    try {
      await apiFetch("/api/v1/crm/tasks", {
        method: "POST",
        body: JSON.stringify({
          phone_digits: taskPhone,
          lead_name: taskLeadName,
          title: taskTitle.trim(),
          due_at: taskDue,
          notes: taskNotes.trim(),
        }),
      });
      setTaskModalOpen(false);
      loadAll(true);
    } finally {
      setSavingTask(false);
    }
  }

  async function handleToggleTask(t: CrmTask) {
    setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !t.done } : x)));
    try {
      await apiFetch("/api/v1/crm/tasks/toggle", {
        method: "POST",
        body: JSON.stringify({ id: t.id, done: !t.done }),
      });
      loadAll(true);
    } catch {
      loadAll(true);
    }
  }

  async function handleDeleteTask(tid: string) {
    setTasks((prev) => prev.filter((x) => x.id !== tid));
    try {
      await apiFetch(`/api/v1/crm/tasks?id=${encodeURIComponent(tid)}`, { method: "DELETE" });
      loadAll(true);
    } catch {}
  }

  async function confirmBlockDeal() {
    if (!blockTarget) return;
    setSavingBl(true);
    try {
      await apiFetch("/api/v1/whatsapp/blacklist", {
        method: "POST",
        body: JSON.stringify({
          phone: blockTarget.phone_digits,
          contact_name: blockTarget.company_name || blockTarget.phone_display,
          reason: "Sem interesse / Opt-out",
        }),
      });
      setBlockTarget(null);
      loadAll(true);
    } finally {
      setSavingBl(false);
    }
  }

  async function handleAddManualBlacklist(e: React.FormEvent) {
    e.preventDefault();
    if (!blPhone.trim()) return;
    setSavingBl(true);
    try {
      await apiFetch("/api/v1/whatsapp/blacklist", {
        method: "POST",
        body: JSON.stringify({
          phone: blPhone.trim(),
          contact_name: blName.trim(),
          reason: blReason.trim() || "Opt-out / Sem interesse",
        }),
      });
      setBlPhone("");
      setBlName("");
      loadAll(true);
    } finally {
      setSavingBl(false);
    }
  }

  async function handleUnblock(phone: string) {
    setBlacklist((prev) => prev.filter((b) => b.phone_digits !== phone));
    try {
      await apiFetch(`/api/v1/whatsapp/blacklist?phone=${encodeURIComponent(phone)}`, {
        method: "DELETE",
      });
      loadAll(true);
    } catch {}
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/crm/deals?phone=${encodeURIComponent(deleteTarget.phone_digits)}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      loadAll(true);
    } finally {
      setDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return deals.filter((d) => {
      if (onlyFollowup && !d.needs_followup) return false;
      if (!q) return true;
      return `${d.company_name} ${d.phone_display} ${d.category} ${d.notes} ${(d.tags || []).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [deals, searchQ, onlyFollowup]);

  const followupCount = useMemo(() => deals.filter((d) => d.needs_followup).length, [deals]);
  const repliedCount = useMemo(
    () =>
      deals.filter((d) =>
        ["respondeu", "reuniao", "proposta", "fechado"].includes(d.stage)
      ).length,
    [deals]
  );
  const pipelineValue = useMemo(
    () =>
      deals
        .filter((d) => !["perdido"].includes(d.stage))
        .reduce((acc, d) => acc + (Number(d.deal_value) || 0), 0),
    [deals]
  );
  const closedValue = useMemo(
    () =>
      deals
        .filter((d) => d.stage === "fechado")
        .reduce((acc, d) => acc + (Number(d.deal_value) || 0), 0),
    [deals]
  );

  return (
    <div className="space-y-5">
      {/* KPIs do Funil */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Leads no funil",
            value: String(deals.length),
            sub: "sincronizados com WhatsApp",
            icon: Users,
            cls: "bg-blue-50 text-blue-600",
          },
          {
            label: "Avançaram / Responderam",
            value: String(repliedCount),
            sub: deals.length ? `${Math.round((repliedCount / deals.length) * 100)}% do funil` : "0%",
            icon: TrendingUp,
            cls: "bg-emerald-50 text-emerald-600",
          },
          {
            label: "Follow-ups (+24h)",
            value: String(followupCount),
            sub: "abordados sem resposta",
            icon: Clock,
            cls: followupCount > 0 ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500",
          },
          {
            label: "Valor em negociação",
            value: fmtBRL(pipelineValue),
            sub: `${fmtBRL(closedValue)} fechado`,
            icon: DollarSign,
            cls: "bg-violet-50 text-violet-600",
          },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500">{k.label}</div>
                <div className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums truncate">
                  {k.value}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400 truncate">{k.sub}</div>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${k.cls}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Abas: Funil Kanban | Agenda / Tarefas | Bloqueados (Opt-out) */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-2.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 gap-1">
          <button
            type="button"
            onClick={() => setActiveView("kanban")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold transition ${
              activeView === "kanban"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Funil ({deals.filter((d) => d.stage !== "perdido").length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView("lista")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold transition ${
              activeView === "lista"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Lista ({deals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView("perdidos")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold transition ${
              activeView === "perdidos"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            Perdidos ({deals.filter((d) => d.stage === "perdido").length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView("bloqueados")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold transition ${
              activeView === "bloqueados"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Ban className="w-3.5 h-3.5" />
            Bloqueados ({blacklist.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewTask()}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo lembrete
          </button>
          <button
            type="button"
            onClick={() => loadAll(false)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>
      </section>

      {/* ABA 1: FUNIL KANBAN COM DRAG & DROP */}
      {activeView === "kanban" && (
        <>
          <section className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 w-72 max-w-full">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Filtrar empresa, telefone, etiqueta ou nota…"
                className="bg-transparent text-xs outline-none w-full"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Arraste os cards entre as colunas para mover de etapa
              </span>
              <button
                type="button"
                onClick={() => setOnlyFollowup((v) => !v)}
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-semibold transition ${
                  onlyFollowup
                    ? "bg-amber-500 border-amber-500 text-white"
                    : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Precisando de Follow-up ({followupCount})
              </button>
            </div>
          </section>

          {deals.length === 0 && !loading ? (
            <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Seu Funil CRM começa automaticamente ao disparar
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Toda empresa abordada no WhatsApp entra automaticamente em <strong>Abordado</strong> e, assim que o cliente responder, sobe sozinha para <strong>Respondeu</strong>!
              </p>
              <Link
                href="/whatsapp"
                className="inline-flex items-center h-9 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                Ir para WhatsApp (Disparos)
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Barra de drop rápido para Perdido enquanto arrasta um card */}
              {draggingPhone && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== "perdido") setDragOverStage("perdido");
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === "perdido") setDragOverStage(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnStage("perdido");
                  }}
                  className={`rounded-xl border-2 border-dashed px-4 py-2.5 text-center text-xs font-semibold transition flex items-center justify-center gap-2 ${
                    dragOverStage === "perdido"
                      ? "bg-red-50 border-red-400 text-red-700"
                      : "bg-slate-50 border-slate-300 text-slate-500"
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  Solte aqui para mover para Perdidos
                </div>
              )}

              {/* 5 ETAPAS ATIVAS EM 1 LINHA EQUILIBRADA (SEM SCROLL HORIZONTAL) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 items-start">
                {ACTIVE_PIPELINE_STAGES.map((st) => {
                  const items = filtered.filter((d) =>
                    st.key === "abordado"
                      ? d.stage === "abordado" || d.stage === "novo"
                      : d.stage === st.key
                  );
                  const colValue = items.reduce((a, b) => a + (Number(b.deal_value) || 0), 0);
                  const isOver = dragOverStage === st.key;
                  return (
                    <div
                      key={st.key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverStage !== st.key) setDragOverStage(st.key);
                      }}
                      onDragLeave={() => {
                        if (dragOverStage === st.key) setDragOverStage(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropOnStage(st.key);
                      }}
                      className={`rounded-2xl border overflow-hidden min-h-[260px] min-w-0 flex flex-col transition ${
                        isOver
                          ? "bg-blue-50/70 border-blue-400 ring-2 ring-blue-400/25"
                          : "bg-slate-100/70 border-slate-200/80"
                      }`}
                    >
                      {/* Faixa superior fina da etapa */}
                      <div className={`h-1 w-full ${st.accentBar}`} />

                      {/* Cabeçalho limpo da coluna */}
                      <div className="px-3 py-2.5 flex items-center justify-between gap-2 border-b border-slate-200/60 bg-white/60">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                          <span className="font-display text-xs font-bold text-slate-800 truncate">
                            {st.label}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-200/70 text-[10px] font-bold text-slate-700 shrink-0">
                            {items.length}
                          </span>
                        </div>
                        {colValue > 0 && (
                          <span className="font-mono text-[10px] font-bold text-emerald-700 shrink-0">
                            {fmtBRL(colValue)}
                          </span>
                        )}
                      </div>

                      {/* Cards minimalistas e escaneáveis */}
                      <div className="p-2.5 space-y-2 max-h-[540px] overflow-y-auto flex-1">
                        {items.map((deal) => (
                          <div
                            key={deal.phone_digits}
                            draggable
                            onClick={() => openEdit(deal)}
                            onDragStart={() => setDraggingPhone(deal.phone_digits)}
                            onDragEnd={() => {
                              setDraggingPhone(null);
                              setDragOverStage(null);
                            }}
                            className={`group rounded-xl bg-white border border-slate-200/90 p-3 shadow-2xs hover:shadow-sm hover:border-blue-300 cursor-pointer active:cursor-grabbing space-y-2 transition ${
                              draggingPhone === deal.phone_digits ? "opacity-45 scale-[0.98]" : ""
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                                  {deal.company_name || deal.phone_display}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                                  {deal.phone_display}
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                {deal.needs_followup && (
                                  <span
                                    title={`Sem resposta há ${Math.round(deal.hours_since_contact)}h`}
                                    className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold"
                                  >
                                    +24h
                                  </span>
                                )}
                                {deal.blacklisted && (
                                  <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[9px] font-bold">
                                    Opt-out
                                  </span>
                                )}
                              </div>
                            </div>

                            {deal.deal_value > 0 && (
                              <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold font-mono">
                                {fmtBRL(deal.deal_value)}
                              </div>
                            )}

                            {deal.tags && deal.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {deal.tags.map((tk) => {
                                  const def = getTagDef(tk);
                                  return (
                                    <span
                                      key={tk}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-semibold ${def.pillCls}`}
                                    >
                                      <span className={`w-1.5 h-1.5 rounded-full ${def.dotCls}`} />
                                      {def.label}
                                    </span>
                                  );
                                })}
                              </div>
                            )}

                            {deal.notes && (
                              <p className="text-[11px] text-slate-500 line-clamp-1">
                                {deal.notes}
                              </p>
                            )}

                            {/* Rodapé ultra-limpo: tempo + ações rápidas no hover */}
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-1"
                            >
                              <span className="text-[10px] text-slate-400 font-medium">
                                {fmtRelativeHours(deal.hours_since_contact)}
                              </span>

                              <div className="flex items-center gap-1">
                                <Link
                                  href={`/conversas?phone=${encodeURIComponent(deal.phone_digits)}`}
                                  title="Abrir conversa no WhatsApp"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => openNewTask(deal)}
                                  title="Agendar lembrete"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-slate-500 sm:opacity-0 sm:group-hover:opacity-100 transition"
                                >
                                  <CalendarClock className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openEdit(deal)}
                                  title="Editar negociação"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-500 sm:opacity-0 sm:group-hover:opacity-100 transition"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}

                        {items.length === 0 && (
                          <div className="py-10 text-center text-[11px] text-slate-400">
                            {isOver ? "Solte o lead aqui" : "Vazio"}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ABA 2: VISÃO EM LISTA (TABELA LIMPA E RÁPIDA) */}
      {(activeView === "lista" || activeView === "perdidos") && (
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 w-72 max-w-full">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Buscar empresa, telefone ou nota…"
                className="bg-transparent text-xs outline-none w-full"
              />
            </div>
            <span className="text-xs text-slate-500">
              {
                filtered.filter((d) =>
                  activeView === "perdidos" ? d.stage === "perdido" : true
                ).length
              }{" "}
              lead(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                <tr>
                  <th className="px-4 py-2.5">Empresa</th>
                  <th className="px-4 py-2.5">Etapa</th>
                  <th className="px-4 py-2.5">Etiquetas</th>
                  <th className="px-4 py-2.5 text-right">Valor</th>
                  <th className="px-4 py-2.5 text-right">Contato</th>
                  <th className="px-4 py-2.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered
                  .filter((d) => (activeView === "perdidos" ? d.stage === "perdido" : true))
                  .map((deal) => (
                    <tr key={deal.phone_digits} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {deal.company_name || deal.phone_display}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span>{deal.phone_display}</span>
                          {deal.blacklisted && (
                            <span className="px-1.5 py-0.2 rounded bg-red-100 text-red-700 text-[9px] font-bold">
                              Opt-out
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={deal.stage}
                          onChange={(e) => moveStage(deal, e.target.value as CrmStage)}
                          className="h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
                        >
                          {STAGES.filter((s) => s.key !== "novo").map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(deal.tags || []).length > 0 ? (
                            (deal.tags || []).map((tk) => {
                              const def = getTagDef(tk);
                              return (
                                <span
                                  key={tk}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${def.pillCls}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${def.dotCls}`} />
                                  {def.label}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700">
                        {deal.deal_value > 0 ? fmtBRL(deal.deal_value) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500">
                        {fmtRelativeHours(deal.hours_since_contact)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/conversas?phone=${encodeURIComponent(deal.phone_digits)}`}
                            title="Abrir conversa"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openNewTask(deal)}
                            title="Agendar lembrete"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-amber-50 hover:text-amber-700 text-slate-500"
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(deal)}
                            title="Editar"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-500"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {!deal.blacklisted && (
                            <button
                              type="button"
                              onClick={() => setBlockTarget(deal)}
                              title="Bloquear número"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-400"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(deal)}
                            title="Excluir do funil"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ABA 2: LISTA DE BLOQUEIO (OPT-OUT / BLACKLIST) */}
      {activeView === "bloqueados" && (
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Lista de Bloqueio (Opt-out / Blacklist)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Números bloqueados aqui nunca mais recebem disparos individuais ou em campanhas futuras (mesmo em novas buscas).
            </p>
          </div>

          <form
            onSubmit={handleAddManualBlacklist}
            className="p-4 bg-slate-50/70 border-b border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-2.5"
          >
            <input
              value={blPhone}
              onChange={(e) => setBlPhone(e.target.value)}
              placeholder="Telefone (ex.: 11999998888)"
              required
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs outline-none focus:border-red-500"
            />
            <input
              value={blName}
              onChange={(e) => setBlName(e.target.value)}
              placeholder="Nome / empresa (opcional)"
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs outline-none focus:border-red-500"
            />
            <input
              value={blReason}
              onChange={(e) => setBlReason(e.target.value)}
              placeholder="Motivo (ex.: Pediu para parar)"
              className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs outline-none focus:border-red-500"
            />
            <button
              type="submit"
              disabled={savingBl}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Ban className="w-3.5 h-3.5" />
              Bloquear número
            </button>
          </form>

          {blacklist.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
              <div className="text-sm font-bold text-slate-700">Nenhum número bloqueado</div>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Quando um cliente responder &ldquo;não tenho interesse&rdquo; ou &ldquo;pare&rdquo;, clique no ícone de bloqueio no chat ou no Funil para protegê-lo de novos disparos.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {blacklist.map((b) => (
                <div
                  key={b.phone_digits}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      {b.contact_name || b.phone_display}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                      <span className="font-mono">{b.phone_display}</span>
                      <span>·</span>
                      <span className="text-red-600 font-medium">{b.reason}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblock(b.phone_digits)}
                    className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:text-emerald-700 text-xs font-semibold text-slate-600"
                  >
                    Desbloquear
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modal editar valor e notas do deal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {editing.company_name || editing.phone_display}
                </h3>
                <p className="text-xs font-mono text-slate-500">{editing.phone_display}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Etapa do funil
                  </label>
                  <select
                    value={editStage}
                    onChange={(e) => setEditStage(e.target.value as CrmStage)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:border-blue-600"
                  >
                    {STAGES.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Valor estimado (R$)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    placeholder="Ex.: 2500"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Anotações comerciais
                </label>
                <textarea
                  rows={4}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Ex.: Pediu proposta de site + automação WhatsApp. Retornar quinta às 14h."
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingEdit ? "Salvando…" : "Salvar alterações"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal agendar lembrete / tarefa */}
      {taskModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTaskModalOpen(false)}
        >
          <form
            onSubmit={handleCreateTask}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Agendar lembrete / tarefa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  O que fazer?
                </label>
                <input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                  placeholder="Ex.: Ligar para Dra. Beatriz para apresentar proposta"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data e hora
                  </label>
                  <input
                    type="datetime-local"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    required
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lead / Empresa (opcional)
                  </label>
                  <input
                    value={taskLeadName}
                    onChange={(e) => setTaskLeadName(e.target.value)}
                    placeholder="Nome da empresa"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações (opcional)
                </label>
                <textarea
                  rows={2}
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  placeholder="Detalhes extras para lembrar na hora…"
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingTask}
                className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingTask ? "Agendando…" : "Salvar lembrete"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(blockTarget)}
        title="Bloquear número (Opt-out)?"
        description={`O número de "${blockTarget?.company_name || blockTarget?.phone_display || ""}" será adicionado à Lista de Bloqueio e nunca mais receberá disparos ou campanhas futuras.`}
        confirmLabel="Bloquear número"
        tone="danger"
        loading={savingBl}
        onClose={() => setBlockTarget(null)}
        onConfirm={confirmBlockDeal}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover lead do Funil CRM?"
        description={`Deseja remover "${deleteTarget?.company_name || deleteTarget?.phone_display || ""}" do painel Kanban? O histórico de mensagens no WhatsApp continuará preservado.`}
        confirmLabel="Remover do funil"
        tone="danger"
        loading={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export default function CrmPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-400">
          Carregando Funil CRM…
        </div>
      }
    >
      <CrmInner />
    </Suspense>
  );
}
