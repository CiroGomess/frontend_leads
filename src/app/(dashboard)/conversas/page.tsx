"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  Bot,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  MessagesSquare,
  PanelRightClose,
  PanelRightOpen,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

interface ChatItem {
  phone_digits: string;
  phone_display: string;
  name: string;
  avatar?: string;
  is_lead: boolean;
  job_id: string;
  last_message: string;
  last_from_me: boolean;
  timestamp: number;
  unread_count: number;
}

interface ChatMessage {
  id: string;
  from_me: boolean;
  text: string;
  timestamp: number;
  push_name?: string;
}

interface AiReplySuggestion {
  temperatura: string;
  leitura: string;
  resposta: string;
  model?: string;
}

const GOAL_OPTIONS = [
  { key: "converter", label: "Converter / Avançar", prompt: "Avançar a conversa e conduzir o cliente para aceitar ver um exemplo ou proposta." },
  { key: "agendar", label: "Agendar reunião", prompt: "Convidar o cliente para uma conversa rápida de 10 minutos para mostrar como podemos ajudar." },
  { key: "objecao", label: "Quebrar objeção", prompt: "Responder a dúvida ou objeção com segurança, valor e sem pressionar." },
  { key: "followup", label: "Retomar conversa", prompt: "Fazer um follow-up leve, educado e inteligente para retomar a atenção do cliente." },
];

function formatTime(ts: number): string {
  if (!ts) return "";
  const d = new Date(ts > 1e12 ? ts : ts * 1000);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function initialsOf(name: string): string {
  const parts = (name || "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || "?").slice(0, 2).toUpperCase();
}

function ContactAvatar({
  name,
  avatar,
  isLead,
}: {
  name: string;
  avatar?: string;
  isLead?: boolean;
}) {
  const [imgBroken, setImgBroken] = useState(false);

  useEffect(() => {
    setImgBroken(false);
  }, [avatar]);

  if (avatar && !imgBroken) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={avatar}
        alt={name}
        onError={() => setImgBroken(true)}
        className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100"
      />
    );
  }

  return (
    <div
      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
        isLead ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      {initialsOf(name)}
    </div>
  );
}

export default function ConversasPage() {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);

  const [tab, setTab] = useState<"leads" | "all">("leads");
  const [searchQ, setSearchQ] = useState("");
  const [activePhone, setActivePhone] = useState<string>("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  // Copiloto IA (painel direito)
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [goalKey, setGoalKey] = useState("converter");
  const [customGoal, setCustomGoal] = useState("");
  const [savedOffer, setSavedOffer] = useState("");
  const [savedTone, setSavedTone] = useState("consultivo");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiByPhone, setAiByPhone] = useState<Record<string, AiReplySuggestion>>({});

  const endRef = useRef<HTMLDivElement | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement | null>(null);
  const prevMsgCount = useRef(0);

  useEffect(() => {
    try {
      const cfg = JSON.parse(localStorage.getItem("ml-evo-cfg") || "{}");
      if (cfg.offer) setSavedOffer(cfg.offer);
      if (cfg.tone) setSavedTone(cfg.tone);
    } catch {}
  }, []);

  async function loadChats(silent = false) {
    if (!silent) setLoadingChats(true);
    try {
      const res = await apiFetch<{ connected: boolean; chats: ChatItem[] }>(
        "/api/v1/whatsapp/chats"
      );
      setConnected(Boolean(res.connected));
      const list = Array.isArray(res.chats) ? res.chats : [];
      setChats(list);
      setActivePhone((cur) => {
        if (cur && list.some((c) => c.phone_digits === cur)) return cur;
        const firstLead = list.find((c) => c.is_lead);
        return (firstLead || list[0])?.phone_digits || "";
      });
    } catch {
      if (!silent) setConnected(false);
    } finally {
      if (!silent) setLoadingChats(false);
    }
  }

  async function loadMessages(phone: string, silent = false) {
    if (!phone) {
      setMessages([]);
      return;
    }
    if (!silent) setLoadingMsgs(true);
    try {
      const res = await apiFetch<{ messages: ChatMessage[] }>(
        `/api/v1/whatsapp/messages?phone=${encodeURIComponent(phone)}`
      );
      setMessages(Array.isArray(res.messages) ? res.messages : []);
    } catch {
      if (!silent) setMessages([]);
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }

  useEffect(() => {
    loadChats(false);
    const id = setInterval(() => loadChats(true), 6000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    prevMsgCount.current = 0;
    setSendError("");
    setAiError("");
    if (!activePhone) {
      setMessages([]);
      return;
    }
    loadMessages(activePhone, false);
    const id = setInterval(() => loadMessages(activePhone, true), 4000);
    return () => clearInterval(id);
  }, [activePhone]);

  useEffect(() => {
    if (messages.length > prevMsgCount.current) {
      endRef.current?.scrollIntoView({ behavior: prevMsgCount.current === 0 ? "auto" : "smooth" });
    }
    prevMsgCount.current = messages.length;
  }, [messages]);

  const leadsCount = useMemo(() => chats.filter((c) => c.is_lead).length, [chats]);

  const visibleChats = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return chats.filter((c) => {
      if (tab === "leads" && !c.is_lead) return false;
      if (!q) return true;
      return `${c.name} ${c.phone_display} ${c.phone_digits} ${c.last_message}`
        .toLowerCase()
        .includes(q);
    });
  }, [chats, tab, searchQ]);

  const activeChat = useMemo(
    () => chats.find((c) => c.phone_digits === activePhone) || null,
    [chats, activePhone]
  );

  const activeSuggestion = activePhone ? aiByPhone[activePhone] : undefined;

  async function handleSuggestReply() {
    if (!activeChat) return;
    setAiLoading(true);
    setAiError("");
    const preset = GOAL_OPTIONS.find((g) => g.key === goalKey)?.prompt || "";
    const finalGoal = customGoal.trim() ? `${preset} ${customGoal.trim()}`.trim() : preset;
    try {
      const res = await apiFetch<{
        ok: boolean;
        temperatura: string;
        leitura: string;
        resposta: string;
        model?: string;
      }>("/api/v1/ai/suggest-reply", {
        method: "POST",
        body: JSON.stringify({
          contact_name: activeChat.name,
          messages,
          offer: savedOffer,
          goal: finalGoal,
          tone: savedTone,
        }),
      });
      setAiByPhone((prev) => ({
        ...prev,
        [activeChat.phone_digits]: {
          temperatura: res.temperatura || "Morno",
          leitura: res.leitura || "",
          resposta: res.resposta || "",
          model: res.model,
        },
      }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Erro ao gerar sugestão com a OpenRouter.");
    } finally {
      setAiLoading(false);
    }
  }

  function applySuggestionToInput(text: string) {
    setReplyText(text);
    setTimeout(() => {
      replyInputRef.current?.focus();
    }, 30);
  }

  async function handleSendReply(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const text = replyText.trim();
    if (!activePhone || !text || sending) return;
    setSending(true);
    setSendError("");
    const optimistic: ChatMessage = {
      id: `local-${Date.now()}`,
      from_me: true,
      text,
      timestamp: Math.floor(Date.now() / 1000),
    };
    setMessages((prev) => [...prev, optimistic]);
    setReplyText("");
    try {
      await apiFetch("/api/v1/whatsapp/reply", {
        method: "POST",
        body: JSON.stringify({ phone: activePhone, text }),
      });
      setTimeout(() => {
        loadMessages(activePhone, true);
        loadChats(true);
      }, 600);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Erro ao enviar mensagem.");
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setReplyText(text);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      {connected === false && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-medium text-amber-900">
            <MessageCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Seu WhatsApp está desconectado na Evolution API. Conecte via QR Code para receber respostas em tempo real e responder clientes por aqui.
            </span>
          </div>
          <Link
            href="/whatsapp"
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
          >
            <QrCode className="w-3.5 h-3.5" />
            Conectar WhatsApp
          </Link>
        </div>
      )}

      {/* Container principal: Lista | Chat | Copiloto IA */}
      <section
        className={`rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden grid grid-cols-1 h-[calc(100vh-195px)] min-h-[560px] ${
          showAiPanel
            ? "lg:grid-cols-[290px_1fr_320px]"
            : "lg:grid-cols-[320px_1fr]"
        }`}
      >
        {/* COLUNA ESQUERDA: LISTA DE CONVERSAS */}
        <aside className="border-r border-slate-200/80 flex flex-col min-h-0 bg-white">
          <div className="p-3.5 border-b border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 flex-1">
                <button
                  type="button"
                  onClick={() => setTab("leads")}
                  className={`flex-1 h-7 px-2.5 rounded-lg text-xs font-semibold transition ${
                    tab === "leads"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Leads ({leadsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("all")}
                  className={`flex-1 h-7 px-2.5 rounded-lg text-xs font-semibold transition ${
                    tab === "all"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Todas ({chats.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => loadChats(false)}
                title="Atualizar conversas"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingChats ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="flex items-center h-9 px-3 gap-2 rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-blue-600 transition">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Buscar conversa ou telefone…"
                className="bg-transparent text-xs text-slate-900 placeholder:text-slate-400 outline-none w-full"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loadingChats && chats.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Carregando conversas…
              </div>
            ) : visibleChats.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessagesSquare className="w-7 h-7 text-slate-300 mx-auto" />
                <div className="text-xs font-semibold text-slate-700">
                  {tab === "leads"
                    ? "Nenhum lead disparado ainda"
                    : "Nenhuma conversa encontrada"}
                </div>
                <p className="text-[11px] text-slate-400">
                  {tab === "leads"
                    ? "Assim que você disparar mensagens na aba WhatsApp, os clientes aparecem aqui."
                    : "Conecte seu WhatsApp ou ajuste o filtro de busca."}
                </p>
                {tab === "leads" && (
                  <Link
                    href="/whatsapp"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold mt-1"
                  >
                    Ir para Disparos
                  </Link>
                )}
              </div>
            ) : (
              visibleChats.map((c) => {
                const isActive = c.phone_digits === activePhone;
                const clientReplied = !c.last_from_me && Boolean(c.last_message);
                return (
                  <button
                    key={c.phone_digits}
                    type="button"
                    onClick={() => setActivePhone(c.phone_digits)}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition ${
                      isActive ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <ContactAvatar name={c.name} avatar={c.avatar} isLead={c.is_lead} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {c.name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {formatTime(c.timestamp)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-0.5">
                        {c.is_lead && (
                          <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 text-[9px] font-bold uppercase tracking-wide shrink-0">
                            Lead
                          </span>
                        )}
                        {clientReplied && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-bold uppercase tracking-wide shrink-0">
                            Respondeu
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500 truncate">
                          {c.last_from_me && c.last_message ? "Você: " : ""}
                          {c.last_message || c.phone_display}
                        </span>
                      </div>
                    </div>

                    {c.unread_count > 0 && (
                      <span className="mt-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {c.unread_count}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* COLUNA CENTRAL: ÁREA DO BATE-PAPO */}
        <div className="flex flex-col min-h-0 bg-[#f0f4f8]">
          {activeChat ? (
            <>
              {/* Cabeçalho do chat */}
              <div className="px-4 py-3.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ContactAvatar
                    name={activeChat.name}
                    avatar={activeChat.avatar}
                    isLead={activeChat.is_lead}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-sm font-bold text-slate-900 truncate">
                        {activeChat.name}
                      </h2>
                      {activeChat.is_lead && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-semibold shrink-0">
                          <Sparkles className="w-2.5 h-2.5" />
                          Lead
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-mono text-slate-500">
                      <Phone className="w-3 h-3 text-emerald-600" />
                      {activeChat.phone_display}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadMessages(activeChat.phone_digits, false)}
                    title="Atualizar mensagens"
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingMsgs ? "animate-spin" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAiPanel((v) => !v)}
                    className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-semibold transition ${
                      showAiPanel
                        ? "bg-violet-50 border-violet-200 text-violet-700"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {showAiPanel ? (
                      <PanelRightClose className="w-3.5 h-3.5" />
                    ) : (
                      <PanelRightOpen className="w-3.5 h-3.5" />
                    )}
                    Copiloto IA
                  </button>
                </div>
              </div>

              {/* Mensagens */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
                {loadingMsgs && messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400 gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Carregando histórico da conversa…
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-1">
                    <MessageCircle className="w-7 h-7 text-slate-300" />
                    <span>Nenhuma mensagem carregada ainda para este contato.</span>
                  </div>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex ${m.from_me ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-xs text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                          m.from_me
                            ? "bg-emerald-600 text-white rounded-br-sm"
                            : "bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm"
                        }`}
                      >
                        <div>{m.text}</div>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                            m.from_me ? "text-emerald-100/90" : "text-slate-400"
                          }`}
                        >
                          <span>{formatTime(m.timestamp)}</span>
                          {m.from_me &&
                            (m.id.startsWith("local-") ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <CheckCheck className="w-3 h-3" />
                            ))}
                        </div>
                      </div>
                    </div>
                  ))
                )}
                <div ref={endRef} />
              </div>

              {sendError && (
                <div className="px-5 py-2 bg-red-50 border-t border-red-200 text-xs font-medium text-red-700">
                  {sendError}
                </div>
              )}

              {/* Campo de resposta (envio sempre manual pelo usuário) */}
              <form
                onSubmit={handleSendReply}
                className="p-3.5 bg-white border-t border-slate-200/80 flex items-end gap-2.5"
              >
                <textarea
                  ref={replyInputRef}
                  rows={2}
                  value={replyText}
                  disabled={!connected || sending}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply();
                    }
                  }}
                  placeholder={
                    connected
                      ? `Digite ou use a sugestão da IA para responder ${activeChat.name}…`
                      : "Conecte seu WhatsApp para responder…"
                  }
                  className="flex-1 min-h-[44px] max-h-32 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-600 text-sm text-slate-900 placeholder:text-slate-400 outline-none resize-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!connected || sending || !replyText.trim()}
                  className="inline-flex items-center justify-center gap-1.5 h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition shrink-0"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  Enviar
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2.5">
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center text-emerald-600">
                <MessagesSquare className="w-6 h-6" />
              </div>
              <h3 className="font-display text-base font-bold text-slate-800">
                Selecione uma conversa
              </h3>
              <p className="text-xs text-slate-500 max-w-sm">
                Escolha um cliente na lista ao lado para ler o histórico completo e responder diretamente pelo WhatsApp conectado.
              </p>
            </div>
          )}
        </div>

        {/* COLUNA DIREITA: COPILOTO DE CONVERSÃO COM IA (OPENROUTER) */}
        {showAiPanel && (
          <aside className="border-l border-slate-200/80 bg-white flex flex-col min-h-0">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xs font-bold text-slate-900">
                  Copiloto de Conversão (IA)
                </h3>
                <p className="text-[11px] text-slate-500 truncate">
                  Analisa a conversa e sugere a resposta
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {!activeChat ? (
                <div className="text-xs text-slate-400 text-center py-8">
                  Abra uma conversa para ativar o Copiloto de IA.
                </div>
              ) : (
                <>
                  {/* Objetivo rápido */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Objetivo da resposta
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {GOAL_OPTIONS.map((g) => (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setGoalKey(g.key)}
                          className={`h-8 px-2 rounded-lg text-[11px] font-semibold border transition truncate ${
                            goalKey === g.key
                              ? "bg-violet-600 border-violet-600 text-white"
                              : "bg-slate-50 border-slate-200 text-slate-600 hover:border-violet-300"
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Instrução opcional */}
                  <label className="block space-y-1 text-xs font-semibold text-slate-700">
                    <span className="text-[11px] text-slate-500">
                      Detalhe extra (opcional)
                    </span>
                    <input
                      value={customGoal}
                      onChange={(e) => setCustomGoal(e.target.value)}
                      placeholder="Ex.: oferecer demonstração grátis hoje"
                      className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-xs font-normal text-slate-900 outline-none"
                    />
                  </label>

                  {/* Botão gerar análise e resposta */}
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleSuggestReply}
                    className="w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm shadow-violet-600/20 disabled:opacity-60 transition"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    {aiLoading ? "Analisando conversa…" : "Analisar e sugerir resposta"}
                  </button>

                  {aiError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                      {aiError}
                    </div>
                  )}

                  {/* Resultado da análise da IA */}
                  {activeSuggestion ? (
                    <div className="space-y-3 pt-1">
                      <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-200/80 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700">
                            Leitura da conversa
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-violet-200 text-[10px] font-bold text-violet-700">
                            {activeSuggestion.temperatura}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {activeSuggestion.leitura}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Resposta sugerida
                        </span>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                          {activeSuggestion.resposta}
                        </div>

                        <button
                          type="button"
                          onClick={() => applySuggestionToInput(activeSuggestion.resposta)}
                          className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold transition"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                          Colocar no campo de envio
                        </button>
                        <p className="text-[10px] text-slate-400 text-center">
                          O texto vai para o campo de mensagem — você revisa e aperta <strong>Enviar</strong> quando quiser.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center space-y-1.5">
                      <Sparkles className="w-5 h-5 text-violet-400 mx-auto" />
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        A IA lê tudo que foi conversado com <strong>{activeChat.name}</strong> e monta uma resposta sob medida para converter o cliente — sem enviar sozinho.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>
        )}
      </section>
    </div>
  );
}
