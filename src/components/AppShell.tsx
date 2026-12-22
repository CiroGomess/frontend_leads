"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Home,
  Kanban,
  LogOut,
  Mail,
  Map,
  Menu,
  MessagesSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { APP_NAME, apiFetch } from "@/lib/api";
import prospexLogo from "@/assets/prospex-logo.png";
import {
  isMessageSoundMuted,
  playMessageNotificationSound,
  setMessageSoundMuted,
  subscribeMessageSoundChange,
} from "@/lib/notificationSound";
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
    title: "Disparos",
    sub: "Conecte sua conta via QR Code, analise empresas com IA e envie abordagens personalizadas com cadência segura.",
  },
  "/email": {
    title: "Disparo de E-mail",
    sub: "Personalize e-mails HTML responsivos com IA (Web e Mobile) e acompanhe envios junto com o WhatsApp.",
  },
  "/conversas": {
    title: "Conversas WhatsApp",
    sub: "Acompanhe os leads disparados e responda os clientes diretamente por dentro do sistema.",
  },
  "/crm": {
    title: "Funil CRM",
    sub: "Gerencie negociações em Kanban, acompanhe follow-ups (+24h) e valores em negociação.",
  },
  "/agenda": {
    title: "Agenda",
    sub: "Acompanhe compromissos, retornos e lembretes comerciais em calendário mensal, semanal ou lista.",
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [msgSoundMuted, setMsgSoundMutedState] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [taskAlertCount, setTaskAlertCount] = useState(0);
  const prevUnread = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ml-theme");
      const isDark = saved === "dark";
      setDarkMode(isDark);
      document.documentElement.classList.toggle("dark", isDark);
      if (localStorage.getItem("ml-sidebar-collapsed") === "1") {
        setSidebarCollapsed(true);
      }
      setMsgSoundMutedState(isMessageSoundMuted());
    } catch {}
    return subscribeMessageSoundChange((muted) => setMsgSoundMutedState(muted));
  }, []);

  useEffect(() => {
    setProfileMenuOpen(false);
  }, [pathname]);

  function toggleMessageSound() {
    const nextMuted = !msgSoundMuted;
    setMsgSoundMutedState(nextMuted);
    setMessageSoundMuted(nextMuted);
    if (!nextMuted) {
      playMessageNotificationSound({ force: true });
    }
  }

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("ml-sidebar-collapsed", next ? "1" : "0");
      } catch {}
      return next;
    });
  }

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
          if (prevUnread.current !== null && cnt > prevUnread.current) {
            playMessageNotificationSound();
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
    { href: "/whatsapp", label: "Disparos", icon: Send },
    { href: "/email", label: "E-mail", icon: Mail },
    { href: "/conversas", label: "Conversas", icon: MessagesSquare, badge: unreadCount },
    { href: "/crm", label: "Funil CRM", icon: Kanban },
    { href: "/agenda", label: "Agenda", icon: CalendarClock, badge: taskAlertCount },
    { href: "/agente-ia", label: "Agente IA", icon: Sparkles },
  ];

  const isAdmin = user.role === "admin";
  const sysNav = isAdmin
    ? [
        { href: "/usuarios", label: "Usuários", icon: Users },
        { href: "/configuracoes", label: "Configurações", icon: Settings },
      ]
    : [];

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div
        className={`flex items-center py-1.5 ${
          collapsed ? "justify-center px-0" : "justify-between px-2"
        }`}
      >
        <Link
          href="/"
          title={APP_NAME}
          className="flex items-center gap-3 outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 rounded-xl min-w-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={prospexLogo.src}
            alt={APP_NAME}
            className="w-9 h-9 rounded-xl shadow-lg shadow-blue-600/30 ring-1 ring-white/15 shrink-0 object-contain"
          />
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display font-extrabold text-[15px] text-white leading-tight tracking-tight truncate">
                {APP_NAME}
              </div>
              <div className="text-[11px] text-slate-400 truncate">Motor de Prospecção</div>
            </div>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={toggleSidebar}
            title="Recolher menu lateral"
            aria-label="Recolher menu lateral"
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {collapsed && (
        <button
          type="button"
          onClick={toggleSidebar}
          title="Expandir menu lateral"
          aria-label="Expandir menu lateral"
          className="hidden lg:inline-flex items-center justify-center w-9 h-9 mx-auto mt-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      )}

      {/* Navegação */}
      <div className="mt-6 space-y-6 flex-1 overflow-y-auto overflow-x-hidden">
        <div>
          {!collapsed && (
            <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Menu
            </div>
          )}
          <nav className="space-y-1">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              const badgeNum = "badge" in item ? Number(item.badge || 0) : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`relative flex items-center h-10 rounded-xl text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 transition ${
                    collapsed ? "justify-center px-0" : "gap-2.5 px-3"
                  } ${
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
                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {badgeNum > 0 &&
                    (collapsed ? (
                      <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                        {badgeNum}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 min-w-[20px] text-center rounded-full bg-emerald-500 text-white text-[10px] font-bold leading-none">
                        {badgeNum}
                      </span>
                    ))}
                </Link>
              );
            })}
          </nav>
        </div>

        {sysNav.length > 0 && (
          <div>
            {!collapsed && (
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Administração
              </div>
            )}
            <nav className="space-y-1">
              {sysNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center h-10 rounded-xl text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 transition ${
                      collapsed ? "justify-center px-0" : "gap-2.5 px-3"
                    } ${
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
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f6fb]">
      {/* Desktop Sidebar — Deep Slate Navy (recolhível com animação suave) */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen bg-[#0f172a] border-r border-slate-800 transition-[width,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarCollapsed ? "w-[74px] p-2.5" : "w-[236px] xl:w-[256px] p-4"
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-[70] w-[270px] max-w-[85vw] h-full bg-[#0f172a] p-4 shadow-2xl border-r border-slate-800">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header superior harmonizado em Deep Slate Navy */}
        <header className="sticky top-0 z-50 bg-gradient-to-r from-[#0f172a] via-[#131f38] to-[#172542] border-b border-slate-800/90 px-4 sm:px-6 py-3.5 shadow-sm">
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

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {pathname !== "/buscar" && (
                <Link
                  href="/buscar"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Nova busca</span>
                </Link>
              )}

              {/* Ícones utilitários limpos (sem caixas coloridas) */}
              <div className="flex items-center gap-0.5 pl-1">
                {taskAlertCount > 0 && (
                  <Link
                    href="/agenda"
                    title={`Agenda: ${taskAlertCount} lembrete(s) pendente(s)`}
                    aria-label={`Agenda: ${taskAlertCount} lembretes pendentes`}
                    className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
                  >
                    <CalendarClock className="w-[18px] h-[18px]" />
                    <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-[10px] font-bold text-slate-950 flex items-center justify-center leading-none ring-2 ring-[#131f38]">
                      {taskAlertCount > 9 ? "9+" : taskAlertCount}
                    </span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={toggleMessageSound}
                  title={
                    msgSoundMuted
                      ? "Som de novas mensagens silenciado — clique para ativar"
                      : "Som de novas mensagens ativado — clique para silenciar"
                  }
                  aria-label={
                    msgSoundMuted
                      ? "Ativar som de novas mensagens"
                      : "Silenciar som de novas mensagens"
                  }
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition ${
                    msgSoundMuted
                      ? "text-slate-500 hover:text-slate-200 hover:bg-white/10"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  {msgSoundMuted ? (
                    <VolumeX className="w-[18px] h-[18px]" />
                  ) : (
                    <Volume2 className="w-[18px] h-[18px]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  title={darkMode ? "Alternar para tema claro" : "Alternar para tema escuro"}
                  aria-label={darkMode ? "Alternar para tema claro" : "Alternar para tema escuro"}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
                >
                  {darkMode ? (
                    <Sun className="w-[18px] h-[18px] text-amber-300" />
                  ) : (
                    <Moon className="w-[18px] h-[18px]" />
                  )}
                </button>
              </div>

              <span className="hidden sm:block w-px h-5 bg-white/10 mx-0.5" aria-hidden="true" />

              {/* Menu do Perfil minimalista no canto superior direito */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  title={displayName}
                  className="inline-flex items-center gap-2 h-9 pl-1 pr-2 rounded-lg hover:bg-white/10 text-left transition"
                >
                  <div className="w-7 h-7 rounded-full bg-blue-500/25 ring-1 ring-white/15 text-blue-200 font-display font-bold text-[11px] flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <span className="hidden md:inline text-xs font-semibold text-slate-100 max-w-[120px] truncate">
                    {displayName}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${
                      profileMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {profileMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-[60]"
                      onClick={() => setProfileMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-2 z-[70] w-56 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
                      <div className="px-3.5 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600/10 border border-blue-200 text-blue-700 font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {displayName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {isAdmin ? "Administrador" : `Cliente · ${user.plan || "Starter"}`}
                          </div>
                        </div>
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        {isAdmin && (
                          <Link
                            href="/configuracoes"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
                          >
                            <Settings className="w-4 h-4 text-slate-400 shrink-0" />
                            Configurações
                          </Link>
                        )}

                        {isAdmin && (
                          <Link
                            href="/usuarios"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
                          >
                            <Users className="w-4 h-4 text-slate-400 shrink-0" />
                            Usuários
                          </Link>
                        )}

                        {!isAdmin && (
                          <Link
                            href="/agente-ia"
                            onClick={() => setProfileMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
                          >
                            <Sparkles className="w-4 h-4 text-purple-500 shrink-0" />
                            Configurar Agente IA
                          </Link>
                        )}

                        {user.auth_enabled && (
                          <>
                            <div className="h-px bg-slate-100 my-1" />
                            <button
                              type="button"
                              onClick={() => {
                                setProfileMenuOpen(false);
                                logout();
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                            >
                              <LogOut className="w-4 h-4 shrink-0" />
                              Sair da conta
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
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
