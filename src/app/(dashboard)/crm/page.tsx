"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Clock,
  DollarSign,
  Edit3,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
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
}

const STAGES: { key: CrmStage; label: string; dot: string; hdrCls: string }[] = [
  { key: "novo", label: "Novo Lead", dot: "bg-slate-400", hdrCls: "bg-slate-100 text-slate-700" },
  { key: "abordado", label: "Abordado", dot: "bg-blue-500", hdrCls: "bg-blue-50 text-blue-700" },
  { key: "respondeu", label: "Respondeu", dot: "bg-emerald-500", hdrCls: "bg-emerald-50 text-emerald-700" },
  { key: "reuniao", label: "Reunião", dot: "bg-violet-500", hdrCls: "bg-violet-50 text-violet-700" },
  { key: "proposta", label: "Proposta", dot: "bg-amber-500", hdrCls: "bg-amber-50 text-amber-800" },
  { key: "fechado", label: "Fechado", dot: "bg-emerald-600", hdrCls: "bg-emerald-100 text-emerald-800" },
  { key: "perdido", label: "Perdido", dot: "bg-red-500", hdrCls: "bg-red-50 text-red-700" },
];

function fmtBRL(v: number): string {
  return (Number(v) || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

export default function CrmPage() {
  const [deals, setDeals] = useState<CrmDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [onlyFollowup, setOnlyFollowup] = useState(false);

  const [editing, setEditing] = useState<CrmDeal | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editStage, setEditStage] = useState<CrmStage>("abordado");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CrmDeal | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function loadDeals(silent = false) {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch<{ deals: CrmDeal[] }>("/api/v1/crm/deals");
      setDeals(Array.isArray(res.deals) ? res.deals : []);
    } catch {
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    loadDeals(false);
    const id = setInterval(() => loadDeals(true), 10000);
    return () => clearInterval(id);
  }, []);

  async function moveStage(deal: CrmDeal, nextStage: CrmStage) {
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
      loadDeals(true);
    }
  }

  function openEdit(deal: CrmDeal) {
    setEditing(deal);
    setEditValue(deal.deal_value ? String(deal.deal_value) : "");
    setEditNotes(deal.notes || "");
    setEditStage(deal.stage);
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
      loadDeals(true);
    } finally {
      setSavingEdit(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/crm/deals?phone=${encodeURIComponent(deleteTarget.phone_digits)}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      loadDeals(true);
    } finally {
      setDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return deals.filter((d) => {
      if (onlyFollowup && !d.needs_followup) return false;
      if (!q) return true;
      return `${d.company_name} ${d.phone_display} ${d.category} ${d.notes}`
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

      {/* Barra de filtros */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 w-72 max-w-full">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Filtrar empresa, telefone ou nota…"
            className="bg-transparent text-xs outline-none w-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <button
            type="button"
            onClick={() => loadDeals(false)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>
      </section>

      {/* Board Kanban horizontal */}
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
        <div className="overflow-x-auto pb-3">
          <div className="grid grid-flow-col auto-cols-[285px] gap-4 items-start">
            {STAGES.map((st) => {
              const items = filtered.filter((d) => d.stage === st.key);
              const colValue = items.reduce((a, b) => a + (Number(b.deal_value) || 0), 0);
              return (
                <div
                  key={st.key}
                  className="rounded-2xl bg-slate-100/75 border border-slate-200/80 p-3 space-y-2.5 min-h-[420px]"
                >
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                      <span className="font-display text-xs font-bold text-slate-800">
                        {st.label}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                        {items.length}
                      </span>
                    </div>
                    {colValue > 0 && (
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        {fmtBRL(colValue)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {items.map((deal) => (
                      <div
                        key={deal.phone_digits}
                        className="rounded-xl bg-white border border-slate-200/90 p-3.5 shadow-xs space-y-2.5 hover:border-blue-300 transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {deal.company_name || deal.phone_display}
                            </div>
                            <div className="flex items-center gap-1 text-[11px] font-mono text-slate-500 mt-0.5">
                              <Phone className="w-3 h-3 text-emerald-600" />
                              {deal.phone_display}
                            </div>
                          </div>
                          {deal.needs_followup && (
                            <span
                              title={`Sem resposta há ${Math.round(deal.hours_since_contact)}h`}
                              className="shrink-0 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold"
                            >
                              +24h
                            </span>
                          )}
                        </div>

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

                        <div className="pt-1 flex items-center justify-between gap-1.5 border-t border-slate-100">
                          <select
                            value={deal.stage}
                            onChange={(e) => moveStage(deal, e.target.value as CrmStage)}
                            className="h-7 px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700 outline-none flex-1 min-w-0"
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
                            onClick={() => openEdit(deal)}
                            title="Editar valor e notas"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-600 shrink-0"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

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
                        Vazio
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal editar valor e notas do deal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                  {editing.company_name}
                </h3>
                <p className="text-xs font-mono text-slate-500">{editing.phone_display}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-slate-700">
                  <span>Etapa no funil</span>
                  <select
                    value={editStage}
                    onChange={(e) => setEditStage(e.target.value as CrmStage)}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold"
                  >
                    {STAGES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs font-semibold text-slate-700">
                  <span>Valor estimado (R$)</span>
                  <input
                    type="number"
                    min={0}
                    step="50"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    placeholder="Ex.: 1500"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-semibold text-slate-700">
                <span>Notas internas da negociação</span>
                <textarea
                  rows={4}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Ex.: Falou com a Neusa, pediu para mandar proposta de site até sexta-feira…"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:bg-white focus:border-blue-600"
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60"
                >
                  {savingEdit ? "Salvando…" : "Salvar alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remover empresa do Funil CRM?"
        description={
          deleteTarget
            ? `"${deleteTarget.company_name}" será removida do quadro Kanban (as mensagens no WhatsApp continuam salvas).`
            : ""
        }
        confirmLabel="Sim, remover"
        tone="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
