"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ShieldAlert, Trash2, UserCheck, UserPlus, UserX } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ClientUser, apiFetch } from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";

export default function UsuariosPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<ClientUser[]>([]);
  const [filter, setFilter] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [plan, setPlan] = useState("Starter");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientUser | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  const load = () => {
    apiFetch<ClientUser[]>("/api/v1/users")
      .then((list) => setUsers(list || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (user?.role === "admin") load();
  }, [user]);

  if (user?.role !== "admin") {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="font-display text-base font-bold text-slate-900">Acesso restrito</h2>
        <p className="text-sm text-slate-500">
          Apenas o administrador principal pode gerenciar usuários do sistema.
        </p>
      </div>
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      const created = await apiFetch<ClientUser>("/api/v1/users", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          plan,
        }),
      });
      setName("");
      setUsername("");
      setEmail("");
      setPassword("");
      setMsg({ text: `Usuário "${created.username}" criado com sucesso!`, ok: true });
      load();
    } catch (err) {
      setMsg({
        text: err instanceof Error ? err.message : "Erro ao criar usuário.",
        ok: false,
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleUser(u: ClientUser) {
    try {
      await apiFetch(`/api/v1/users/${u.id}/toggle`, {
        method: "POST",
        body: JSON.stringify({ active: !u.active }),
      });
      setMsg({
        text: `Usuário "${u.username}" ${u.active ? "desativado" : "ativado"}.`,
        ok: true,
      });
      load();
    } catch {}
  }

  async function confirmDeleteUser() {
    if (!deleteTarget) return;
    setDeletingUser(true);
    try {
      await apiFetch(`/api/v1/users/${deleteTarget.id}`, { method: "DELETE" });
      setMsg({ text: "Usuário excluído.", ok: true });
      setDeleteTarget(null);
      load();
    } catch {
    } finally {
      setDeletingUser(false);
    }
  }

  const activeCount = users.filter((u) => u.active).length;
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q
      ? users.filter((u) => `${u.name} ${u.username} ${u.email}`.toLowerCase().includes(q))
      : users;
  }, [users, filter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Total de clientes</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-blue-600 tabular-nums">
            {users.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">+ 1 administrador (.env)</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Contas ativas</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-emerald-600 tabular-nums">
            {activeCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">acesso liberado</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
          <div className="text-xs font-semibold text-slate-500">Contas desativadas</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-slate-700 tabular-nums">
            {users.length - activeCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">acesso bloqueado</div>
        </div>
      </div>

      {/* Formulário criar usuário */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <div className="mb-5">
          <h2 className="font-display text-base font-bold text-slate-900">
            Criar novo usuário (cliente)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cada cliente acessa sua própria conta e tem suas minerações salvas de forma isolada no banco.
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Nome completo</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Maria Silva"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Usuário de login</span>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex.: maria.silva"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>E-mail (opcional)</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="maria@empresa.com.br"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Senha de acesso</span>
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 4 caracteres"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Plano</span>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none"
              >
                <option value="Starter">Starter</option>
                <option value="Pro">Pro</option>
                <option value="Enterprise">Enterprise</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-display font-bold text-sm shadow-sm disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              {saving ? "Criando…" : "Criar usuário"}
            </button>
          </div>
          {msg && (
            <p className={`text-xs font-medium ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>
              {msg.text}
            </p>
          )}
        </form>
      </section>

      {/* Tabela */}
      <section className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Usuários cadastrados
            </h2>
            <p className="text-xs text-slate-500">
              Contas desativadas perdem o acesso imediatamente.
            </p>
          </div>
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrar usuário ou e-mail…"
            className="h-9 w-60 max-w-full px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-blue-600 outline-none"
          />
        </div>

        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-4">Nome / E-mail</th>
                <th className="pb-3 pr-4">Usuário</th>
                <th className="pb-3 pr-4">Plano</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4">Último acesso</th>
                <th className="pb-3">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((u) => {
                const last = u.last_login ? new Date(u.last_login) : null;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-slate-900">{u.name}</div>
                      {u.email && <div className="text-xs text-slate-400">{u.email}</div>}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-slate-600">
                      {u.username}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                        {u.plan || "Starter"}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          u.active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {u.active ? "Ativo" : "Desativado"}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {last && !isNaN(last.getTime())
                        ? last.toLocaleString("pt-BR", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : "Nunca acessou"}
                    </td>
                    <td className="py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleUser(u)}
                          className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold transition ${
                            u.active
                              ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
                              : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {u.active ? (
                            <>
                              <UserX className="w-3.5 h-3.5" /> Desativar
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" /> Ativar
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-500 text-xs font-semibold"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                    Nenhum cliente cadastrado ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Excluir usuário permanentemente?"
        description={
          deleteTarget
            ? `A conta de "${deleteTarget.name}" (${deleteTarget.username}) será removida e perderá imediatamente o acesso ao painel.`
            : ""
        }
        confirmLabel="Sim, excluir usuário"
        cancelLabel="Cancelar"
        tone="danger"
        loading={deletingUser}
        onConfirm={confirmDeleteUser}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
