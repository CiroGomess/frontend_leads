"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Columns3,
  List,
  MessageCircle,
  Plus,
  Trash2,
} from "lucide-react";

export interface CalendarTask {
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

interface AgendaCalendarProps {
  tasks: CalendarTask[];
  onCreateForDate: (dateIsoPrefix: string) => void;
  onToggleTask: (task: CalendarTask) => void;
  onDeleteTask: (id: string) => void;
}

const WEEKDAYS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

function toDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function taskDateKey(dueAt: string): string {
  if (!dueAt) return "";
  return dueAt.slice(0, 10);
}

function taskTimeStr(dueAt: string): string {
  if (!dueAt || !dueAt.includes("T")) return "";
  return dueAt.slice(11, 16);
}

function fmtFullDay(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return key;
  const dt = new Date(y, m - 1, d);
  const s = dt.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function AgendaCalendar({
  tasks,
  onCreateForDate,
  onToggleTask,
  onDeleteTask,
}: AgendaCalendarProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [viewMode, setViewMode] = useState<"month" | "week" | "list">("month");
  const [cursor, setCursor] = useState<Date>(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate())
  );
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  const tasksByDay = useMemo(() => {
    const map: Record<string, CalendarTask[]> = {};
    for (const t of tasks) {
      const k = taskDateKey(t.due_at);
      if (!k) continue;
      (map[k] ||= []).push(t);
    }
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => a.due_at.localeCompare(b.due_at));
    }
    return map;
  }, [tasks]);

  // 42 dias (6 semanas) para a grade mensal estilo Google Calendar
  const monthDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay(); // 0 = Domingo
    const start = new Date(year, month, 1 - startOffset);
    const days: { date: Date; key: string; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      days.push({
        date: d,
        key: toDateKey(d),
        inMonth: d.getMonth() === month,
      });
    }
    return days;
  }, [cursor]);

  // 7 dias da semana do cursor
  const weekDays = useMemo(() => {
    const start = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() - cursor.getDay()
    );
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return { date: d, key: toDateKey(d) };
    });
  }, [cursor]);

  function goToday() {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
    setSelectedKey(toDateKey(now));
  }

  function step(delta: number) {
    setCursor((prev) => {
      if (viewMode === "week") {
        return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta * 7);
      }
      return new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
    });
  }

  const headerTitle = useMemo(() => {
    if (viewMode === "week") {
      const a = weekDays[0].date;
      const b = weekDays[6].date;
      const fmt = (d: Date) =>
        d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
      return `${fmt(a)} – ${fmt(b)} · ${b.getFullYear()}`;
    }
    const raw = cursor.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [cursor, viewMode, weekDays]);

  const selectedTasks = tasksByDay[selectedKey] || [];
  const overdueTasks = useMemo(
    () => tasks.filter((t) => !t.done && t.is_overdue),
    [tasks]
  );

  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Barra superior estilo Google Calendar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="h-8 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
          >
            Hoje
          </button>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Período anterior"
              className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Próximo período"
              className="w-8 h-8 flex items-center justify-center text-slate-600 hover:bg-slate-50 border-l border-slate-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 ml-1">
            {headerTitle}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 gap-0.5">
            {(
              [
                ["month", "Mês", CalendarDays],
                ["week", "Semana", Columns3],
                ["list", "Lista", List],
              ] as const
            ).map(([k, lbl, Icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => setViewMode(k)}
                className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold transition ${
                  viewMode === k
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onCreateForDate(selectedKey)}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Agendar
          </button>
        </div>
      </div>

      {/* Corpo: Calendário principal + Painel lateral do dia */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* ESQUERDA: MÊS / SEMANA / LISTA */}
        <div className="min-w-0 xl:border-r border-slate-100">
          {viewMode === "month" && (
            <div>
              {/* Cabeçalho dias da semana */}
              <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
                {WEEKDAYS.map((w) => (
                  <div
                    key={w}
                    className="py-2 text-center text-[10px] font-bold tracking-wider text-slate-400"
                  >
                    {w}
                  </div>
                ))}
              </div>

              {/* Grade 6x7 */}
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                {monthDays.map((cell) => {
                  const dayTasks = tasksByDay[cell.key] || [];
                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedKey;
                  return (
                    <div
                      key={cell.key}
                      onClick={() => setSelectedKey(cell.key)}
                      onDoubleClick={() => onCreateForDate(cell.key)}
                      className={`group min-h-[92px] sm:min-h-[106px] p-1.5 cursor-pointer transition flex flex-col ${
                        !cell.inMonth ? "bg-slate-50/50" : "bg-white"
                      } ${
                        isSelected
                          ? "ring-2 ring-inset ring-blue-500/60 bg-blue-50/30"
                          : "hover:bg-slate-50/80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold ${
                            isToday
                              ? "bg-blue-600 text-white"
                              : cell.inMonth
                              ? "text-slate-700"
                              : "text-slate-400"
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedKey(cell.key);
                            onCreateForDate(cell.key);
                          }}
                          title="Agendar neste dia"
                          className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md hover:bg-blue-100 text-blue-600 flex items-center justify-center transition"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="space-y-1 flex-1 overflow-hidden">
                        {dayTasks.slice(0, 3).map((t) => {
                          const pillCls = t.done
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 line-through opacity-75"
                            : t.is_overdue
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-blue-600 text-white border-blue-600";
                          return (
                            <div
                              key={t.id}
                              title={`${taskTimeStr(t.due_at)} · ${t.title}`}
                              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold truncate leading-tight ${pillCls}`}
                            >
                              {taskTimeStr(t.due_at) && (
                                <span className="font-mono opacity-85 mr-1">
                                  {taskTimeStr(t.due_at)}
                                </span>
                              )}
                              {t.title}
                            </div>
                          );
                        })}
                        {dayTasks.length > 3 && (
                          <div className="text-[10px] font-bold text-slate-400 px-1">
                            +{dayTasks.length - 3} mais
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === "week" && (
            <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 min-h-[420px]">
              {weekDays.map((cell, idx) => {
                const dayTasks = tasksByDay[cell.key] || [];
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedKey;
                return (
                  <div
                    key={cell.key}
                    onClick={() => setSelectedKey(cell.key)}
                    className={`p-2.5 flex flex-col gap-2 cursor-pointer transition ${
                      isSelected ? "bg-blue-50/30" : "bg-white hover:bg-slate-50/60"
                    }`}
                  >
                    <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-1 pb-2 border-b border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400">{WEEKDAYS[idx]}</span>
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          isToday ? "bg-blue-600 text-white" : "text-slate-800"
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1.5 flex-1">
                      {dayTasks.map((t) => (
                        <div
                          key={t.id}
                          className={`p-2 rounded-lg border text-[11px] space-y-0.5 ${
                            t.done
                              ? "bg-emerald-50/80 border-emerald-200 text-emerald-800 line-through opacity-75"
                              : t.is_overdue
                              ? "bg-red-50 border-red-200 text-red-800"
                              : "bg-blue-50 border-blue-200 text-blue-900"
                          }`}
                        >
                          <div className="font-mono text-[10px] font-bold opacity-80">
                            {taskTimeStr(t.due_at) || "Dia todo"}
                          </div>
                          <div className="font-bold leading-snug line-clamp-2">{t.title}</div>
                          {t.lead_name && (
                            <div className="text-[10px] opacity-80 truncate">{t.lead_name}</div>
                          )}
                        </div>
                      ))}
                      {dayTasks.length === 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCreateForDate(cell.key);
                          }}
                          className="w-full py-4 rounded-lg border border-dashed border-slate-200 text-[10px] text-slate-400 hover:border-blue-300 hover:text-blue-600 transition"
                        >
                          + Livre
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === "list" && (
            <div className="divide-y divide-slate-100 min-h-[380px]">
              {tasks.length === 0 ? (
                <div className="p-12 text-center text-xs text-slate-400">
                  Nenhum compromisso agendado ainda. Clique em <strong>Agendar</strong> acima.
                </div>
              ) : (
                tasks.map((t) => (
                  <div
                    key={t.id}
                    className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      t.done ? "opacity-60 bg-slate-50/50" : "hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleTask(t)}
                        className="mt-0.5 text-slate-400 hover:text-emerald-600 shrink-0"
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
                            className={`text-xs font-bold ${
                              t.done ? "line-through text-slate-400" : "text-slate-900"
                            }`}
                          >
                            {t.title}
                          </span>
                          {!t.done && t.is_overdue && (
                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                              Atrasado
                            </span>
                          )}
                          {!t.done && !t.is_overdue && t.is_today && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Hoje
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 mt-1 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="w-3 h-3 text-blue-600" />
                            {taskDateKey(t.due_at).split("-").reverse().join("/")}{" "}
                            {taskTimeStr(t.due_at)}
                          </span>
                          {t.lead_name && <span className="font-semibold text-slate-700">{t.lead_name}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {t.phone_digits && (
                        <Link
                          href={`/conversas?phone=${encodeURIComponent(t.phone_digits)}`}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold"
                        >
                          <MessageCircle className="w-3 h-3" />
                          Chat
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteTask(t.id)}
                        className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-red-50 hover:text-red-600 text-slate-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* DIREITA: DETALHES DO DIA SELECIONADO */}
        <aside className="p-4 bg-slate-50/50 flex flex-col gap-4 border-t xl:border-t-0 border-slate-100">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                {selectedKey === todayKey ? "Hoje" : "Dia selecionado"}
              </div>
              <h4 className="font-display text-sm font-bold text-slate-900 mt-0.5">
                {fmtFullDay(selectedKey)}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onCreateForDate(selectedKey)}
              title="Adicionar compromisso neste dia"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {selectedTasks.length === 0 ? (
            <div className="rounded-xl bg-white border border-dashed border-slate-200 p-5 text-center space-y-2">
              <div className="text-xs font-semibold text-slate-600">
                Dia livre — sem compromissos
              </div>
              <button
                type="button"
                onClick={() => onCreateForDate(selectedKey)}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                Agendar para este dia
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {selectedTasks.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-xl bg-white border p-3 shadow-2xs space-y-2 ${
                    t.done
                      ? "border-slate-200 opacity-65"
                      : t.is_overdue
                      ? "border-red-200"
                      : "border-slate-200/90"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleTask(t)}
                      className="mt-0.5 text-slate-400 hover:text-emerald-600 shrink-0"
                    >
                      {t.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs font-bold leading-snug ${
                          t.done ? "line-through text-slate-400" : "text-slate-900"
                        }`}
                      >
                        {t.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
                        {taskTimeStr(t.due_at) && (
                          <span className="inline-flex items-center gap-1 font-mono text-blue-600 font-semibold">
                            <Clock className="w-3 h-3" />
                            {taskTimeStr(t.due_at)}
                          </span>
                        )}
                        {t.lead_name && <span className="truncate">{t.lead_name}</span>}
                      </div>
                      {t.notes && (
                        <p className="text-[11px] text-slate-500 mt-1 bg-slate-50 rounded-lg px-2 py-1">
                          {t.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100">
                    {t.phone_digits && (
                      <Link
                        href={`/conversas?phone=${encodeURIComponent(t.phone_digits)}`}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold"
                      >
                        <MessageCircle className="w-3 h-3" />
                        Abrir WhatsApp
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteTask(t.id)}
                      title="Excluir"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Resumo de atrasados se houver em outros dias */}
          {overdueTasks.length > 0 && (
            <div className="pt-3 border-t border-slate-200/80 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-red-600">
                Pendentes atrasados ({overdueTasks.length})
              </div>
              <div className="space-y-1.5">
                {overdueTasks.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedKey(taskDateKey(t.due_at))}
                    className="w-full text-left px-2.5 py-2 rounded-lg bg-red-50 border border-red-200/80 hover:bg-red-100/70 transition"
                  >
                    <div className="text-[11px] font-bold text-red-800 truncate">{t.title}</div>
                    <div className="text-[10px] font-mono text-red-600">
                      {taskDateKey(t.due_at).split("-").reverse().join("/")}{" "}
                      {taskTimeStr(t.due_at)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
