"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { AgendaCalendar, CalendarTask } from "@/components/AgendaCalendar";

interface CrmDealLite {
  phone_digits: string;
  phone_display: string;
  company_name: string;
}

function defaultTomorrow14(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(14, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AgendaPage() {
  const [tasks, setTasks] = useState<CalendarTask[]>([]);
  const [deals, setDeals] = useState<CrmDealLite[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [taskPhone, setTaskPhone] = useState("");
  const [taskLeadName, setTaskLeadName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState(defaultTomorrow14());
  const [taskNotes, setTaskNotes] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  async function loadAll(silent = false) {
    if (!silent) setLoading(true);
    try {
      const [tasksRes, dealsRes] = await Promise.all([
        apiFetch<{ tasks: CalendarTask[] }>("/api/v1/crm/tasks"),
        apiFetch<{ deals: CrmDealLite[] }>("/api/v1/crm/deals").catch(() => ({ deals: [] })),
      ]);
      setTasks(Array.isArray(tasksRes.tasks) ? tasksRes.tasks : []);
      setDeals(Array.isArray(dealsRes.deals) ? dealsRes.deals : []);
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

  const stats = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let upcoming = 0;
    let done = 0;
    for (const t of tasks) {
      if (t.done) done++;
      else if (t.is_overdue) overdue++;
      else if (t.is_today) today++;
      else upcoming++;
    }
    return { overdue, today, upcoming, done };
  }, [tasks]);

  function openNewTask(presetDateKey?: string) {
    setTaskPhone("");
    setTaskLeadName("");
    setTaskTitle("");
    setTaskDue(presetDateKey ? `${presetDateKey}T14:00` : defaultTomorrow14());
    setTaskNotes("");
    setModalOpen(true);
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
      setModalOpen(false);
      loadAll(true);
    } finally {
      setSavingTask(false);
    }
  }

  async function handleToggleTask(t: CalendarTask) {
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

  return (
    <div className="space-y-5">
      {/* KPIs rápidos da Agenda */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Para hoje</p>
            <p className="font-display text-2xl font-extrabold text-blue-600 mt-0.5">
              {stats.today}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Atrasados</p>
            <p className="font-display text-2xl font-extrabold text-red-600 mt-0.5">
              {stats.overdue}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Próximos</p>
            <p className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              {stats.upcoming}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Concluídos</p>
            <p className="font-display text-2xl font-extrabold text-emerald-600 mt-0.5">
              {stats.done}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Barra de ações */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Clique em qualquer dia no calendário para agendar retornos, ligações ou reuniões com seus leads.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openNewTask()}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            Novo lembrete
          </button>
          <button
            type="button"
            onClick={() => loadAll(false)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>
      </section>

      {/* Calendário estilo Google Agenda */}
      <AgendaCalendar
        tasks={tasks}
        onCreateForDate={(dateKey) => openNewTask(dateKey)}
        onToggleTask={handleToggleTask}
        onDeleteTask={handleDeleteTask}
      />

      {/* Modal: Novo lembrete / agendamento */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTask}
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
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {deals.length > 0 && (
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Vincular a um lead do Funil (opcional)
                  </span>
                  <select
                    value={taskPhone}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTaskPhone(val);
                      const found = deals.find((d) => d.phone_digits === val);
                      if (found) {
                        setTaskLeadName(found.company_name || found.phone_display);
                        if (!taskTitle.trim()) {
                          setTaskTitle(`Retornar contato com ${found.company_name || found.phone_display}`);
                        }
                      }
                    }}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-600"
                  >
                    <option value="">Sem vínculo / Lembrete avulso</option>
                    {deals.map((d) => (
                      <option key={d.phone_digits} value={d.phone_digits}>
                        {d.company_name || d.phone_display} ({d.phone_display})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Título do lembrete *</span>
                <input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                  placeholder="Ex.: Ligar para Dra. Beatriz ou enviar proposta"
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-600"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Data e hora *</span>
                  <input
                    type="datetime-local"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    required
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-600"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600">Nome do contato</span>
                  <input
                    value={taskLeadName}
                    onChange={(e) => setTaskLeadName(e.target.value)}
                    placeholder="Empresa ou pessoa"
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-600"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Observações</span>
                <textarea
                  rows={3}
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  placeholder="Detalhes do que combinar ou enviar…"
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-600"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingTask}
                className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60"
              >
                {savingTask ? "Salvando…" : "Salvar lembrete"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
