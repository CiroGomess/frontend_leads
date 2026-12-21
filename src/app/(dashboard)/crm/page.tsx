"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  DollarSign,
  Edit3,
  GripVertical,
  Kanban,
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

const STAGES: { key: CrmStage; label: string; dot: string; hdrCls: string }[] = [
  { key: "abordado", label: "Abordado", dot: "bg-blue-500", hdrCls: "bg-blue-50 text-blue-700" },
  { key: "respondeu", label: "Respondeu", dot: "bg-emerald-500", hdrCls: "bg-emerald-50 text-emerald-700" },
  { key: "reuniao", label: "Reunião", dot: "bg-violet-500", hdrCls: "bg-violet-50 text-violet-700" },
  { key: "proposta", label: "Proposta", dot: "bg-amber-500", hdrCls: "bg-amber-50 text-amber-800" },
  { key: "fechado", label: "Fechado", dot: "bg-emerald-600", hdrCls: "bg-emerald-100 text-emerald-800" },
  { key: "novo", label: "Novo Lead", dot: "bg-slate-400", hdrCls: "bg-slate-100 text-slate-700" },
  { key: "perdido", label: "Perdido", dot: "bg-red-500", hdrCls: "bg-red-50 text-red-700" },
];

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
  const [activeView, setActiveView] = useState<"kanban" | "agenda" | "bloqueados">(
    initialTab === "agenda"
      ? "agenda"
      : initialTab === "bloqueados"
      ? "bloqueados"
      : "kanban"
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
    if (initialTab === "agenda") setActiveView("agenda");
    else if (initialTab === "bloqueados") setActiveView("bloqueados");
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

  function openNewTask(deal?: CrmDeal) {
    setTaskPhone(deal?.phone_digits || "");
    setTaskLeadName(deal?.company_name || deal?.phone_display || "");
    setTaskTitle(deal ? `Ligar / retornar para ${deal.company_name || deal.phone_display}` : "");
    setTaskDue(defaultTomorrow14());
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
            Funil Kanban ({deals.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView("agenda")}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold transition ${
              activeView === "agenda"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            Agenda / Tarefas
            {pendingAlert > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold leading-none">
                {pendingAlert}
              </span>
            )}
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
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
              {STAGES.map((st) => {
                const items = filtered.filter((d) => d.stage === st.key);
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
                    className={`rounded-2xl border p-3 space-y-2.5 min-h-[220px] min-w-0 transition ${
                      isOver
                        ? "bg-blue-50/70 border-blue-400 ring-2 ring-blue-400/30"
                        : "bg-slate-100/75 border-slate-200/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                        <span className="font-display text-xs font-bold text-slate-800 truncate">
                          {st.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shrink-0">
                          {items.length}
                        </span>
                      </div>
                      {colValue > 0 && (
                        <span className="font-mono text-[11px] font-semibold text-slate-500 shrink-0">
                          {fmtBRL(colValue)}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
                      {items.map((deal) => (
                        <div
                          key={deal.phone_digits}
                          draggable
                          onDragStart={() => setDraggingPhone(deal.phone_digits)}
                          onDragEnd={() => {
                            setDraggingPhone(null);
                            setDragOverStage(null);
                          }}
                          className={`rounded-xl bg-white border border-slate-200/90 p-3.5 shadow-xs space-y-2.5 cursor-grab active:cursor-grabbing hover:border-blue-300 transition ${
                            draggingPhone === deal.phone_digits ? "opacity-50 scale-[0.98]" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">
                                  {deal.company_name || deal.phone_display}
                                </div>
                                <div className="flex items-center gap-1 text-[11px] font-mono text-slate-500 mt-0.5">
                                  <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                                  <span className="truncate">{deal.phone_display}</span>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {deal.blacklisted && (
                                <span
                                  title="Número na Lista de Bloqueio (Opt-out)"
                                  className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[9px] font-bold"
                                >
                                  Opt-out
                                </span>
                              )}
                              {deal.needs_followup && (
                                <span
                                  title={`Sem resposta há ${Math.round(deal.hours_since_contact)}h`}
                                  className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold"
                                >
                                  +24h
                                </span>
                              )}
                            </div>
                          </div>

                          {deal.tags && deal.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {deal.tags.map((tk) => {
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
                              })}
                            </div>
                          )}

                          {deal.deal_value > 0 && (
                            <div className="text-xs font-bold text-emerald-700 font-mono">
                              {fmtBRL(deal.deal_value)}
                            </div>
                          )}

                          {deal.notes && (
                            <p className="text-[11px] text-slate-500 line-clamp-2 bg-slate-50 rounded-lg px-2 py-1.5">
                              {deal.notes}
                            </p>
                          )}

                          <div className="pt-1 flex items-center justify-between gap-1 border-t border-slate-100">
                            <select
                              value={deal.stage}
                              onChange={(e) => moveStage(deal, e.target.value as CrmStage)}
                              className="h-7 px-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700 outline-none flex-1 min-w-0"
                            >
                              {STAGES.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>

                            <Link
                              href={`/conversas?phone=${encodeURIComponent(deal.phone_digits)}`}
                              title="Abrir conversa no WhatsApp"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 shrink-0"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </Link>

                            <button
                              type="button"
                              onClick={() => openNewTask(deal)}
                              title="Agendar lembrete / tarefa"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 shrink-0"
                            >
                              <CalendarClock className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => openEdit(deal)}
                              title="Editar valor e notas"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-600 shrink-0"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {!deal.blacklisted && (
                              <button
                                type="button"
                                onClick={() => setBlockTarget(deal)}
                                title="Bloquear número (Opt-out)"
                                className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-400 shrink-0"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setDeleteTarget(deal)}
                              title="Remover do funil"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-400 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {items.length === 0 && (
                        <div className="py-6 text-center text-[11px] text-slate-400">
                          {isOver ? "Solte o card aqui" : "Nenhum lead nesta etapa"}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ABA 2: AGENDA / TAREFAS */}
      {activeView === "agenda" && (
        <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Agenda & Lembretes Comerciais
              </h3>
              <p className="text-xs text-slate-500">
                Agende ligações, retornos e reuniões por lead. Tarefas vencidas ou de hoje exibem alerta no topo do sistema.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openNewTask()}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Agendar lembrete
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <CalendarClock className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">Nenhum lembrete agendado</div>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Clique em &ldquo;Agendar lembrete&rdquo; acima ou no ícone de calendário em qualquer conversa ou card do Funil.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 transition ${
                    t.done ? "opacity-60 bg-slate-50/60" : "hover:bg-slate-50/70"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(t)}
                      className="mt-0.5 text-slate-400 hover:text-emerald-600 shrink-0"
                      title={t.done ? "Marcar como pendente" : "Concluir tarefa"}
                    >
                      {t.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-bold ${
                            t.done ? "line-through text-slate-400" : "text-slate-900"
                          }`}
                        >
                          {t.title}
                        </span>
                        {!t.done && t.is_overdue && (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">
                            Atrasado
                          </span>
                        )}
                        {!t.done && !t.is_overdue && t.is_today && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Hoje
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-blue-600" />
                          {fmtDue(t.due_at)}
                        </span>
                        {t.lead_name && <span className="font-semibold text-slate-700">{t.lead_name}</span>}
                        {t.phone_display && <span className="font-mono text-slate-400">{t.phone_display}</span>}
                      </div>
                      {t.notes && (
                        <p className="mt-1 text-xs text-slate-500">{t.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {t.phone_digits && (
                      <Link
                        href={`/conversas?phone=${encodeURIComponent(t.phone_digits)}`}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Chat
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(t.id)}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 hover:bg-red-50 hover:text-red-600 text-slate-400"
                      title="Excluir lembrete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ABA 3: LISTA DE BLOQUEIO (OPT-OUT / BLACKLIST) */}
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
