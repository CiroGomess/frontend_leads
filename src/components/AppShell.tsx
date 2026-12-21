"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  CalendarClock,
  ChevronRight,
  Home,
  Kanban,
  LogOut,
  Map,
  MapPin,
  Menu,
  MessageCircle,
  MessagesSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from "lucide-react";
import { APP_NAME, apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const PAGE_HEADERS: Record<string, { title: string; sub: string }> = {
  "/": {
    title: "Home",
    sub: "Visão geral das suas minerações de empresas (Leads B2B) no Google Maps.",
  },
  "/buscar": {
    title: "Buscar Empresas",
    sub: "Configure o segmento, a quantidade e a região para minerar empresas e enriquecer contatos.",
  },
  "/mapa": {
    title: "Mapa de Empresas",
    sub: "Visualize gratuitamente no mapa interativo a localização exata de cada empresa minerada.",
  },
  "/analises": {
    title: "Análises",
    sub: "Raio-X visual de telefone, e-mail, site, notas e redes sociais das empresas.",
  },
  "/whatsapp": {
    title: "WhatsApp",
    sub: "Conecte seu WhatsApp via QR Code, analise empresas com IA e envie abordagens personalizadas.",
  },
  "/conversas": {
    title: "Conversas WhatsApp",
    sub: "Acompanhe os leads disparados e responda os clientes diretamente por dentro do sistema.",
  },
  "/crm": {
    title: "Funil CRM",
    sub: "Gerencie negociações em Kanban, acompanhe follow-ups (+24h) e valores em negociação.",
  },
  "/agente-ia": {
    title: "Agente IA",
    sub: "Configure sua oferta e o tom de abordagem usados automaticamente pela inteligência artificial.",
  },
  "/usuarios": {
    title: "Usuários",
    sub: "Crie novas contas de clientes, ative, desative ou exclua acessos.",
  },
  "/configuracoes": {
    title: "Configurações",
    sub: "Preferências padrão de busca, integrações e status da plataforma.",
  },
};

function playNotificationBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
  } catch {}
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [taskAlertCount, setTaskAlertCount] = useState(0);
  const prevUnread = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ml-theme");
      const isDark = saved === "dark";
      setDarkMode(isDark);
      document.documentElement.classList.toggle("dark", isDark);
    } catch {}
  }, []);

  function toggleTheme() {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem("ml-theme", next ? "dark" : "light");
      } catch {}
      return next;
    });
  }

  useEffect(() => {
    if (!user) return;
    let active = true;
    const checkUnread = () => {
      apiFetch<{ count: number }>("/api/v1/whatsapp/unread")
        .then((res) => {
          if (!active) return;
          const cnt = Number(res?.count || 0);
          if (prevUnread.current !== null && cnt > prevUnread.current && pathname !== "/conversas") {
            playNotificationBeep();
          }
          prevUnread.current = cnt;
          setUnreadCount(cnt);
        })
        .catch(() => {});
      apiFetch<{ pending_alert: number }>("/api/v1/crm/tasks")
        .then((res) => {
          if (!active) return;
          setTaskAlertCount(Number(res?.pending_alert || 0));
        })
        .catch(() => {});
    };
    checkUnread();
    const id = setInterval(checkUnread, 8000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [user, pathname]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb]">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <span className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          Carregando painel…
        </div>
      </div>
    );
  }

  const hdr = PAGE_HEADERS[pathname] || PAGE_HEADERS["/"];
  const displayName = user.name || user.user || "Usuário";
  const initials =
    displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || "")
      .join("")
      .toUpperCase() || "U";

  const mainNav = [
    { href: "/", label: "Home", icon: Home },
    { href: "/buscar", label: "Buscar Empresas", icon: Search },
    { href: "/mapa", label: "Mapa de Empresas", icon: Map },
    { href: "/analises", label: "Análises", icon: BarChart3 },
    { href: "/whatsapp", label: "WhatsApp", icon: MessageCircle },
    { href: "/conversas", label: "Conversas", icon: MessagesSquare, badge: unreadCount },
    { href: "/crm", label: "Funil CRM", icon: Kanban, badge: taskAlertCount },
    { href: "/agente-ia", label: "Agente IA", icon: Bot },
  ];

  const isAdmin = user.role === "admin";
  const sysNav = isAdmin
    ? [
        { href: "/usuarios", label: "Usuários", icon: Users },
        { href: "/configuracoes", label: "Configurações", icon: Settings },
      ]
    : [];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="flex items-center justify-between px-2 py-1.5">
        <Link
          href="/"
          className="flex items-center gap-3 outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 rounded-xl"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 ring-1 ring-white/15">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <div className="font-display font-extrabold text-[15px] text-white leading-tight tracking-tight">
              {APP_NAME}
            </div>
            <div className="text-[11px] text-slate-400">Prospecção B2B</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navegação */}
      <div className="mt-7 space-y-6 flex-1">
        <div>
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Menu
          </div>
          <nav className="space-y-1">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 h-10 px-3 rounded-xl text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 transition ${
                    active
                      ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                      : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-white" : "text-slate-400"
                    }`}
                  />
                  <span className="flex-1 truncate">{item.label}</span>
                  {"badge" in item && Number(item.badge) > 0 && (
                    <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-emerald-500 text-white text-[10px] font-bold leading-none">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {sysNav.length > 0 && (
          <div>
            <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Administração
            </div>
            <nav className="space-y-1">
              {sysNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 h-10 px-3 rounded-xl text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 transition ${
                      active
                        ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                        : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-white" : "text-slate-400"
                      }`}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Perfil do usuário no rodapé */}
      <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
        <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.05] border border-white/10">
          <div className="w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-400/30 text-blue-300 font-display font-extrabold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">{displayName}</div>
            <div className="text-[11px] text-slate-400">
              {isAdmin ? "Administrador" : `Cliente · ${user.plan || "Starter"}`}
            </div>
          </div>
        </div>
        {user.auth_enabled && (
          <button
            type="button"
            onClick={logout}
            className="w-full h-9 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-red-500/15 hover:border-red-400/30 hover:text-red-300 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-red-400/60 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f6fb]">
      {/* Desktop Sidebar — Deep Slate Navy */}
      <aside className="hidden lg:block w-[236px] xl:w-[256px] shrink-0 sticky top-0 h-screen bg-[#0f172a] border-r border-slate-800 p-4">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-[270px] max-w-[85vw] h-full bg-[#0f172a] p-4 shadow-2xl border-r border-slate-800">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header superior harmonizado em Deep Slate Navy */}
        <header className="sticky top-0 z-20 bg-gradient-to-r from-[#0f172a] via-[#131f38] to-[#172542] border-b border-slate-800/90 px-4 sm:px-6 py-3.5 shadow-sm">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
                aria-label="Abrir menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-blue-300/80 mb-0.5">
                  <span>{APP_NAME}</span>
                  <ChevronRight className="w-3 h-3 text-slate-500" />
                  <span className="text-slate-300">{hdr.title}</span>
                </div>
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                  {hdr.title}
                </h1>
                <p className="text-xs text-slate-300/80 truncate mt-0.5">{hdr.sub}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {taskAlertCount > 0 && (
                <Link
                  href="/crm?tab=agenda"
                  title="Você tem tarefas/lembretes para hoje ou atrasados"
                  className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-amber-400/40 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-semibold transition"
                >
                  <CalendarClock className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="hidden sm:inline">Agenda:</span>
                  <span>{taskAlertCount}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                title={darkMode ? "Mudar para tema claro" : "Mudar para tema escuro"}
                aria-label={darkMode ? "Mudar para tema claro" : "Mudar para tema escuro"}
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-white/10 bg-white/5 hover:bg-white/15 text-slate-200 transition"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
              </button>

              {pathname !== "/buscar" && (
                <Link
                  href="/buscar"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-blue-600/25 ring-1 ring-white/10 transition"
                >
                  <Plus className="w-4 h-4" />
                  Nova busca
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1440px] mx-auto w-full min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
