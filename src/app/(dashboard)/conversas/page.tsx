"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowLeft,
  Ban,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronDown,
  Loader2,
  MessageCircle,
  MessagesSquare,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pause,
  Phone,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Tag,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { CONTACT_TAGS, getTagDef } from "@/lib/tags";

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
  tags?: string[];
  blacklisted?: boolean;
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
  etapa_sugerida?: string;
  leitura: string;
  resposta: string;
  model?: string;
}

interface QuickReplyItem {
  id: string;
  shortcut: string;
  title: string;
  content: string;
}

const CRM_STAGE_OPTS = [
  {
    key: "novo",
    label: "Novo Lead",
    desc: "Ainda não abordado",
    dot: "bg-slate-400",
    pill: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    key: "abordado",
    label: "Abordado",
    desc: "Mensagem inicial enviada",
    dot: "bg-blue-500",
    pill: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    key: "respondeu",
    label: "Respondeu",
    desc: "Cliente interagiu no chat",
    dot: "bg-emerald-500",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    key: "reuniao",
    label: "Reunião",
    desc: "Call ou visita agendada",
    dot: "bg-violet-500",
    pill: "bg-violet-50 text-violet-700 border-violet-200",
  },
  {
    key: "proposta",
    label: "Proposta",
    desc: "Orçamento / exemplo enviado",
    dot: "bg-amber-500",
    pill: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    key: "fechado",
    label: "Fechado",
    desc: "Venda concluída",
    dot: "bg-emerald-600",
    pill: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
  {
    key: "perdido",
    label: "Perdido",
    desc: "Sem interesse no momento",
    dot: "bg-red-500",
    pill: "bg-red-50 text-red-700 border-red-200",
  },
];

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

function isMediaMessage(text: string): boolean {
  return (
    text.startsWith("[Áudio]") ||
    text.startsWith("[Imagem]") ||
    text.startsWith("[Vídeo]") ||
    text.startsWith("[Figurinha]") ||
    text.startsWith("[Documento") ||
    text.startsWith("[Arquivo:") ||
    text.startsWith("[Localização]")
  );
}

function dataUrlToBlobUrl(dataUrl: string): string {
  const [header, b64] = dataUrl.split(",", 2);
  if (!b64) return dataUrl;
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: mime }));
}

function buildWaveformBars(seed: string, count = 34): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    // Envelope mais suave nas pontas e picos no meio (estilo voz real do WhatsApp)
    const edge = Math.sin((i / (count - 1)) * Math.PI);
    const rand = ((h >>> 0) % 100) / 100;
    const height = Math.round(18 + (0.25 + 0.75 * edge) * rand * 82);
    bars.push(Math.max(16, Math.min(100, height)));
  }
  return bars;
}

function fmtAudioSec(sec: number): string {
  if (!isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec);
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

function WhatsAppAudioPlayer({
  src,
  msgId,
  fromMe,
  avatar,
  name,
}: {
  src: string;
  msgId: string;
  fromMe: boolean;
  avatar?: string;
  name: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [imgBroken, setImgBroken] = useState(false);

  const bars = useMemo(() => buildWaveformBars(msgId || src.slice(-24), 34), [msgId, src]);
  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  useEffect(() => {
    setImgBroken(false);
  }, [avatar]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      el.play().catch(() => {});
    }
  }

  function cycleSpeed() {
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
    const el = audioRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * duration;
    setCurrentTime(el.currentTime);
  }

  return (
    <div className="flex items-center gap-3 min-w-[248px] sm:min-w-[278px] max-w-full py-0.5 select-none">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />

      {/* Botão Play / Pause */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pausar áudio" : "Ouvir áudio"}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition ${
          fromMe
            ? "text-white hover:bg-white/15"
            : "text-slate-700 hover:bg-slate-200/70"
        }`}
      >
        {playing ? (
          <Pause className="w-5 h-5 fill-current" />
        ) : (
          <Play className="w-5 h-5 fill-current translate-x-[1px]" />
        )}
      </button>

      {/* Ondinhas (Waveform) + Tempo + Velocidade */}
      <div className="flex-1 min-w-0 space-y-1.5">
        <div
          onClick={handleSeek}
          role="slider"
          aria-label="Progresso do áudio"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          className="relative h-7 flex items-center gap-[2px] cursor-pointer"
        >
          {bars.map((h, i) => {
            const barPos = (i + 0.5) / bars.length;
            const passed = barPos <= progress;
            return (
              <span
                key={i}
                style={{ height: `${Math.max(4, Math.round((h / 100) * 24))}px` }}
                className={`flex-1 rounded-full transition-colors duration-100 ${
                  passed
                    ? fromMe
                      ? "bg-white"
                      : "bg-sky-500"
                    : fromMe
                    ? "bg-white/40"
                    : "bg-slate-400/50"
                }`}
              />
            );
          })}

          {/* Bolinha azul indicadora (estilo WhatsApp) */}
          <span
            style={{ left: `calc(${progress * 100}% - 5px)` }}
            className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-sky-400 shadow-sm ring-2 ring-sky-400/30 pointer-events-none transition-[left] duration-75"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] font-mono leading-none">
          <span className={fromMe ? "text-emerald-100/90" : "text-slate-400"}>
            {playing || currentTime > 0 ? fmtAudioSec(currentTime) : fmtAudioSec(duration)}
          </span>
          {(playing || currentTime > 0) && (
            <button
              type="button"
              onClick={cycleSpeed}
              title="Alterar velocidade do áudio"
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold transition ${
                fromMe
                  ? "bg-white/20 hover:bg-white/30 text-white"
                  : "bg-slate-200 hover:bg-slate-300 text-slate-700"
              }`}
            >
              {speed}x
            </button>
          )}
        </div>
      </div>

      {/* Foto da pessoa + selo de microfone (estilo WhatsApp) */}
      <div className="relative shrink-0">
        {!fromMe && avatar && !imgBroken ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={avatar}
            alt={name}
            onError={() => setImgBroken(true)}
            className="w-11 h-11 rounded-full object-cover border border-white/20 shadow-xs"
          />
        ) : (
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold border ${
              fromMe
                ? "bg-emerald-700/80 text-white border-emerald-400/30"
                : "bg-slate-200 text-slate-700 border-slate-300"
            }`}
          >
            {fromMe ? "EU" : initialsOf(name)}
          </div>
        )}
        <span
          className={`absolute -bottom-0.5 -left-1 w-5 h-5 rounded-full flex items-center justify-center shadow-xs ${
            fromMe ? "bg-emerald-700 text-sky-300" : "bg-slate-800 text-sky-400"
          }`}
        >
          <Mic className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
}

function MediaBubble({
  msg,
  phone,
  avatar,
  contactName,
}: {
  msg: ChatMessage;
  phone: string;
  avatar?: string;
  contactName: string;
}) {
  const isAudio = msg.text.startsWith("[Áudio]");
  const isImage = msg.text.startsWith("[Imagem]");
  const isSticker = msg.text.startsWith("[Figurinha]");
  const isVideo = msg.text.startsWith("[Vídeo]");
  const isDoc = msg.text.startsWith("[Documento") || msg.text.startsWith("[Arquivo:");
  const isLocation = msg.text.startsWith("[Localização]");

  const docNameMatch = msg.text.match(/^\[(?:Documento|Arquivo):\s*([^\]]+)\]/);
  const parsedDocName = docNameMatch ? docNameMatch[1].trim() : "";
  const caption = msg.text
    .replace(/^\[(Áudio|Imagem|Vídeo|Figurinha|Localização)\]\s*/, "")
    .replace(/^\[(?:Documento|Arquivo)(?::[^\]]*)?\]\s*/, "")
    .trim();

  const [dataUrl, setDataUrl] = useState<string>("");
  const [mimetype, setMimetype] = useState<string>("");
  const [serverFilename, setServerFilename] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(!isLocation);
  const [failed, setFailed] = useState<boolean>(false);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);

  async function fetchMedia() {
    setLoading(true);
    setFailed(false);
    try {
      const params = new URLSearchParams({
        msg_id: msg.id,
        phone,
        from_me: msg.from_me ? "1" : "0",
      });
      const res = await apiFetch<{
        ok: boolean;
        data_url?: string;
        mimetype?: string;
        filename?: string;
      }>(`/api/v1/whatsapp/media?${params.toString()}`);
      if (res.ok && res.data_url) {
        setDataUrl(res.data_url);
        setMimetype(res.mimetype || "");
        if (res.filename) setServerFilename(res.filename);
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isLocation) return;
    if (!msg.id || msg.id.startsWith("local-") || msg.id.startsWith("dispatch-")) {
      setLoading(false);
      setFailed(true);
      return;
    }
    fetchMedia();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msg.id, phone, isLocation]);

  if (isLocation) {
    const coordMatch = caption.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    const mapsUrl = coordMatch
      ? `https://www.google.com/maps?q=${coordMatch[1]},${coordMatch[2]}`
      : "";
    return (
      <div className="space-y-1 text-xs">
        <div className="font-semibold">📍 Localização recebida</div>
        {caption && <div className="opacity-90">{caption}</div>}
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-block underline font-semibold mt-0.5"
          >
            Abrir no Google Maps
          </a>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs opacity-80 py-1">
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span>
          {isAudio
            ? "Carregando áudio…"
            : isImage || isSticker
            ? "Carregando imagem…"
            : isVideo
            ? "Carregando vídeo…"
            : "Carregando documento…"}
        </span>
      </div>
    );
  }

  if (failed || !dataUrl) {
    return (
      <div className="flex items-center gap-2 text-xs">
        <span>{msg.text}</span>
        <button
          type="button"
          onClick={fetchMedia}
          className="underline text-[11px] opacity-80 hover:opacity-100"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  function handleOpenOrDownload(download: boolean) {
    const blobUrl = dataUrlToBlobUrl(dataUrl);
    const a = document.createElement("a");
    a.href = blobUrl;
    if (download) {
      a.download = parsedDocName || serverFilename || "documento";
    } else {
      a.target = "_blank";
      a.rel = "noreferrer";
    }
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  }

  const finalDocName = parsedDocName || serverFilename || "Documento anexado";
  const isPdf = mimetype.includes("pdf") || finalDocName.toLowerCase().endsWith(".pdf");

  return (
    <div className="space-y-1.5">
      {isAudio && (
        <WhatsAppAudioPlayer
          src={dataUrl}
          msgId={msg.id}
          fromMe={msg.from_me}
          avatar={avatar}
          name={contactName}
        />
      )}
      {(isImage || isSticker) && (
        <>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="block text-left group relative"
            title="Clique para ampliar"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dataUrl}
              alt={caption || "Imagem"}
              className={`${
                isSticker ? "max-h-36" : "max-h-64"
              } max-w-full rounded-xl object-contain cursor-zoom-in`}
            />
          </button>
          {lightboxOpen && (
            <div
              className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setLightboxOpen(false)}
            >
              <div
                className="relative max-w-4xl max-h-[90vh] flex flex-col items-center gap-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 self-end">
                  <button
                    type="button"
                    onClick={() => handleOpenOrDownload(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    Baixar
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(false)}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={dataUrl}
                  alt={caption || "Imagem ampliada"}
                  className="max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl"
                />
                {caption && (
                  <p className="text-xs text-slate-200 max-w-xl text-center">{caption}</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {isVideo && (
        <video
          controls
          preload="metadata"
          src={dataUrl}
          className="max-h-64 max-w-full rounded-xl"
        />
      )}
      {isDoc && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 border ${
            msg.from_me
              ? "bg-emerald-700/50 border-emerald-400/30 text-white"
              : "bg-slate-50 border-slate-200 text-slate-800"
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-bold truncate max-w-[210px]">{finalDocName}</div>
            <div className="text-[10px] opacity-75">
              {isPdf ? "Documento PDF" : mimetype || "Arquivo anexado"}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isPdf && (
              <button
                type="button"
                onClick={() => handleOpenOrDownload(false)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition ${
                  msg.from_me
                    ? "bg-white/20 hover:bg-white/30 text-white"
                    : "bg-blue-600 hover:bg-blue-700 text-white"
                }`}
              >
                Abrir
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenOrDownload(true)}
              title="Baixar arquivo"
              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg transition ${
                msg.from_me
                  ? "bg-white/20 hover:bg-white/30 text-white"
                  : "bg-slate-200 hover:bg-slate-300 text-slate-700"
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
      {caption && <div className="text-[13px] leading-relaxed">{caption}</div>}
    </div>
  );
}

function ConversasInner() {
  const searchParams = useSearchParams();
  const initialPhone = searchParams.get("phone") || "";
  const [connected, setConnected] = useState<boolean | null>(null);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);

  const [tab, setTab] = useState<"leads" | "all">("leads");
  const [searchQ, setSearchQ] = useState("");
  const [activePhone, setActivePhone] = useState<string>(initialPhone);
  const [mobileView, setMobileView] = useState<"list" | "chat">(initialPhone ? "chat" : "list");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [sendError, setSendError] = useState("");

  // Respostas rápidas (atalho /) + etapa CRM
  const [quickReplies, setQuickReplies] = useState<QuickReplyItem[]>([]);
  const [showQrModal, setShowQrModal] = useState(false);
  const [newQrShortcut, setNewQrShortcut] = useState("");
  const [newQrTitle, setNewQrTitle] = useState("");
  const [newQrContent, setNewQrContent] = useState("");
  const [crmStageMap, setCrmStageMap] = useState<Record<string, string>>({});
  const [stageMenuOpen, setStageMenuOpen] = useState(false);

  // Etiquetas coloridas, Lembrete e Bloqueio (Opt-out)
  const [tagFilter, setTagFilter] = useState<string>("");
  const [tagFilterOpen, setTagFilterOpen] = useState(false);
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [blBusy, setBlBusy] = useState(false);

  // Lista de conversas recolhível + alerta de nova mensagem
  const [showChatList, setShowChatList] = useState(true);
  const [incomingAlert, setIncomingAlert] = useState<{
    phone_digits: string;
    name: string;
    avatar?: string;
    text: string;
  } | null>(null);
  const prevChatTsRef = useRef<Record<string, number>>({});
  const chatsInitializedRef = useRef(false);
  const activePhoneRef = useRef(activePhone);
  const alertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    activePhoneRef.current = activePhone;
  }, [activePhone]);

  // Copiloto IA (painel direito — aberto por padrão apenas em telas >= 1280px)
  const [showAiPanel, setShowAiPanel] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.innerWidth >= 1280) setShowAiPanel(true);
      try {
        if (localStorage.getItem("ml-chat-list-open") === "0") setShowChatList(false);
      } catch {}
    }
  }, []);

  function toggleChatList(next?: boolean) {
    setShowChatList((cur) => {
      const val = typeof next === "boolean" ? next : !cur;
      try {
        localStorage.setItem("ml-chat-list-open", val ? "1" : "0");
      } catch {}
      return val;
    });
  }
  const [goalKey, setGoalKey] = useState("converter");
  const [customGoal, setCustomGoal] = useState("");
  const [savedOffer, setSavedOffer] = useState("");
  const [savedTone, setSavedTone] = useState("consultivo");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiByPhone, setAiByPhone] = useState<Record<string, AiReplySuggestion>>({});

  const endRef = useRef<HTMLDivElement | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevMsgCount = useRef(0);

  async function loadQuickReplies() {
    try {
      const res = await apiFetch<{ items: QuickReplyItem[] }>("/api/v1/quick-replies");
      setQuickReplies(Array.isArray(res.items) ? res.items : []);
    } catch {}
  }

  async function loadCrmStages() {
    try {
      const res = await apiFetch<{ deals: { phone_digits: string; stage: string }[] }>(
        "/api/v1/crm/deals"
      );
      const map: Record<string, string> = {};
      for (const d of res.deals || []) map[d.phone_digits] = d.stage;
      setCrmStageMap(map);
    } catch {}
  }

  useEffect(() => {
    try {
      const cfg = JSON.parse(localStorage.getItem("ml-evo-cfg") || "{}");
      if (cfg.offer) setSavedOffer(cfg.offer);
      if (cfg.tone) setSavedTone(cfg.tone);
    } catch {}
    apiFetch<{ profile?: { offer?: string; tone?: string } }>("/api/v1/ai/profile")
      .then((res) => {
        if (res?.profile?.offer) setSavedOffer(res.profile.offer);
        if (res?.profile?.tone) setSavedTone(res.profile.tone);
      })
      .catch(() => {});
    loadQuickReplies();
    loadCrmStages();
  }, []);

  async function loadChats(silent = false) {
    if (!silent) setLoadingChats(true);
    try {
      const res = await apiFetch<{ connected: boolean; chats: ChatItem[] }>(
        "/api/v1/whatsapp/chats"
      );
      setConnected(Boolean(res.connected));
      const list = Array.isArray(res.chats) ? res.chats : [];
      if (chatsInitializedRef.current) {
        const newestIncoming = list.find(
          (c) =>
            !c.last_from_me &&
            c.last_message &&
            c.timestamp > (prevChatTsRef.current[c.phone_digits] || 0) &&
            c.phone_digits !== activePhoneRef.current
        );
        if (newestIncoming) {
          setIncomingAlert({
            phone_digits: newestIncoming.phone_digits,
            name: newestIncoming.name,
            avatar: newestIncoming.avatar,
            text: newestIncoming.last_message,
          });
          if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
          alertTimerRef.current = setTimeout(() => setIncomingAlert(null), 12000);
        }
      } else if (list.length > 0) {
        chatsInitializedRef.current = true;
      }
      const nextTs: Record<string, number> = { ...prevChatTsRef.current };
      for (const c of list) {
        if (c.timestamp > (nextTs[c.phone_digits] || 0)) {
          nextTs[c.phone_digits] = c.timestamp;
        }
      }
      prevChatTsRef.current = nextTs;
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
      if (tagFilter && !(c.tags || []).includes(tagFilter)) return false;
      if (!q) return true;
      return `${c.name} ${c.phone_display} ${c.phone_digits} ${c.last_message} ${(c.tags || []).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [chats, tab, tagFilter, searchQ]);

  async function toggleContactTag(phone: string, tagKey: string, hasTag: boolean) {
    const action = hasTag ? "remove" : "add";
    setChats((prev) =>
      prev.map((c) => {
        if (c.phone_digits !== phone) return c;
        const cur = c.tags || [];
        const next = hasTag ? cur.filter((t) => t !== tagKey) : Array.from(new Set([...cur, tagKey]));
        return { ...c, tags: next };
      })
    );
    try {
      await apiFetch("/api/v1/crm/tags", {
        method: "POST",
        body: JSON.stringify({ phone, tag: tagKey, action }),
      });
    } catch {
      loadChats(true);
    }
  }

  function openReminderForActive() {
    if (!activeChat) return;
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(14, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    setTaskDue(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T14:00`);
    setTaskTitle(`Retornar para ${activeChat.name}`);
    setTaskModalOpen(true);
  }

  async function handleSaveReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!activeChat || !taskTitle.trim() || !taskDue) return;
    setSavingTask(true);
    try {
      await apiFetch("/api/v1/crm/tasks", {
        method: "POST",
        body: JSON.stringify({
          phone: activeChat.phone_digits,
          lead_name: activeChat.name,
          title: taskTitle.trim(),
          due_at: taskDue,
        }),
      });
      setTaskModalOpen(false);
    } finally {
      setSavingTask(false);
    }
  }

  async function toggleBlacklistActive() {
    if (!activeChat || blBusy) return;
    setBlBusy(true);
    const isBl = Boolean(activeChat.blacklisted);
    try {
      if (isBl) {
        await apiFetch(
          `/api/v1/whatsapp/blacklist?phone=${encodeURIComponent(activeChat.phone_digits)}`,
          { method: "DELETE" }
        );
      } else {
        await apiFetch("/api/v1/whatsapp/blacklist", {
          method: "POST",
          body: JSON.stringify({
            phone: activeChat.phone_digits,
            contact_name: activeChat.name,
            reason: "Opt-out / Sem interesse (bloqueado no chat)",
          }),
        });
      }
      setChats((prev) =>
        prev.map((c) =>
          c.phone_digits === activeChat.phone_digits ? { ...c, blacklisted: !isBl } : c
        )
      );
      loadCrmStages();
    } finally {
      setBlBusy(false);
    }
  }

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
        etapa_sugerida?: string;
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
          etapa_sugerida: res.etapa_sugerida || "",
          leitura: res.leitura || "",
          resposta: res.resposta || "",
          model: res.model,
        },
      }));
      if (res.etapa_sugerida && CRM_STAGE_OPTS.some((s) => s.key === res.etapa_sugerida)) {
        handleChangeCrmStage(res.etapa_sugerida);
      }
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

  async function handleChangeCrmStage(nextStage: string) {
    if (!activeChat) return;
    setCrmStageMap((prev) => ({ ...prev, [activeChat.phone_digits]: nextStage }));
    try {
      await apiFetch("/api/v1/crm/deals", {
        method: "POST",
        body: JSON.stringify({
          phone_digits: activeChat.phone_digits,
          company_name: activeChat.name,
          stage: nextStage,
        }),
      });
    } catch {}
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activePhone) return;
    if (file.size > 8 * 1024 * 1024) {
      setSendError("Arquivo muito grande. Envie imagens ou PDFs de até 8 MB.");
      return;
    }
    setUploadingMedia(true);
    setSendError("");
    try {
      const b64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Falha ao ler arquivo."));
        reader.readAsDataURL(file);
      });
      const isImg = file.type.startsWith("image/");
      await apiFetch("/api/v1/whatsapp/send-media", {
        method: "POST",
        body: JSON.stringify({
          phone: activePhone,
          media_base64: b64,
          mediatype: isImg ? "image" : "document",
          mimetype: file.type || (isImg ? "image/png" : "application/pdf"),
          filename: file.name,
          caption: replyText.trim(),
        }),
      });
      setReplyText("");
      setTimeout(() => {
        loadMessages(activePhone, true);
        loadChats(true);
      }, 600);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Erro ao enviar anexo.");
    } finally {
      setUploadingMedia(false);
    }
  }

  async function handleAddQuickReply(e: React.FormEvent) {
    e.preventDefault();
    if (!newQrShortcut.trim() || !newQrContent.trim()) return;
    try {
      await apiFetch("/api/v1/quick-replies", {
        method: "POST",
        body: JSON.stringify({
          shortcut: newQrShortcut.trim(),
          title: newQrTitle.trim() || newQrShortcut.trim(),
          content: newQrContent.trim(),
        }),
      });
      setNewQrShortcut("");
      setNewQrTitle("");
      setNewQrContent("");
      loadQuickReplies();
    } catch {}
  }

  async function handleDeleteQuickReply(id: string) {
    try {
      await apiFetch(`/api/v1/quick-replies?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      loadQuickReplies();
    } catch {}
  }

  const slashQuery = replyText.startsWith("/") ? replyText.slice(1).toLowerCase() : null;
  const matchedQuickReplies = useMemo(() => {
    if (slashQuery === null) return [];
    return quickReplies.filter(
      (q) =>
        q.shortcut.toLowerCase().includes(slashQuery) ||
        q.title.toLowerCase().includes(slashQuery)
    );
  }, [quickReplies, slashQuery]);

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
              Seu WhatsApp está desconectado. Conecte via QR Code para receber respostas em tempo real e responder clientes por aqui.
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

      {/* Container principal responsivo com transições suaves de largura/slide nas laterais */}
      <section className="relative rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden flex h-[calc(100dvh-170px)] min-h-[520px]">
        {/* COLUNA ESQUERDA: LISTA DE CONVERSAS (recolhimento animado) */}
        <aside
          aria-hidden={!showChatList}
          className={`flex-col min-h-0 bg-white overflow-hidden shrink-0 transition-[width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileView === "chat" ? "hidden lg:flex" : "flex w-full"
          } ${
            showChatList
              ? "lg:w-[296px] lg:opacity-100 lg:translate-x-0 lg:border-r lg:border-slate-200/80"
              : "lg:w-0 lg:opacity-0 lg:-translate-x-3 lg:border-r-0 lg:pointer-events-none"
          }`}
        >
          <div className="flex flex-col h-full min-h-0 w-full lg:w-[296px] shrink-0">
          <div className="p-3 border-b border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setTab("leads")}
                  className={`flex-1 h-7 px-2 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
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
                  className={`flex-1 h-7 px-2 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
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
              <button
                type="button"
                onClick={() => toggleChatList(false)}
                title="Recolher lista de conversas"
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shrink-0"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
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

            {/* Filtro compacto por Etiqueta (1 linha limpa com dropdown colorido) */}
            <div className="relative flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTagFilterOpen((v) => !v)}
                className={`flex-1 flex items-center justify-between gap-2 h-8 px-2.5 rounded-xl border text-[11px] font-semibold transition ${
                  tagFilter
                    ? `${getTagDef(tagFilter).pillCls} shadow-2xs`
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  {tagFilter ? (
                    <>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${getTagDef(tagFilter).dotCls}`} />
                      <span className="truncate">{getTagDef(tagFilter).label}</span>
                    </>
                  ) : (
                    <>
                      <Tag className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">Filtrar por etiqueta</span>
                    </>
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform ${
                    tagFilterOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {tagFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setTagFilter("");
                    setTagFilterOpen(false);
                  }}
                  title="Limpar filtro de etiqueta"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 shrink-0 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {tagFilterOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setTagFilterOpen(false)}
                  />
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl bg-white border border-slate-200 shadow-lg p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTagFilter("");
                        setTagFilterOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                        !tagFilter
                          ? "bg-blue-50 text-blue-700"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span>Todas as etiquetas</span>
                      {!tagFilter && <Check className="w-3.5 h-3.5 text-blue-600" />}
                    </button>
                    <div className="h-px bg-slate-100 my-1" />
                    {CONTACT_TAGS.map((tg) => {
                      const count = chats.filter((c) => (c.tags || []).includes(tg.key)).length;
                      const active = tagFilter === tg.key;
                      return (
                        <button
                          key={tg.key}
                          type="button"
                          onClick={() => {
                            setTagFilter(active ? "" : tg.key);
                            setTagFilterOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                            active
                              ? "bg-blue-50 text-blue-700"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${tg.dotCls}`} />
                            <span className="truncate">{tg.label}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] font-mono text-slate-400">
                              {count}
                            </span>
                            {active && <Check className="w-3.5 h-3.5 text-blue-600" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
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
                    onClick={() => {
                      setActivePhone(c.phone_digits);
                      setMobileView("chat");
                    }}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition ${
                      isActive ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <ContactAvatar name={c.name} avatar={c.avatar} isLead={c.is_lead} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          title={c.name}
                          className="text-xs font-bold text-slate-900 leading-snug break-words line-clamp-2"
                        >
                          {c.name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0 pt-0.5">
                          {formatTime(c.timestamp)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 mt-0.5">
                        {c.is_lead && (
                          <span className="px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 text-[9px] font-bold uppercase tracking-wide shrink-0">
                            Lead
                          </span>
                        )}
                        {c.blacklisted && (
                          <span className="px-1.5 py-0.2 rounded bg-red-50 text-red-700 text-[9px] font-bold uppercase tracking-wide shrink-0">
                            Opt-out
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
                      {c.tags && c.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {c.tags.map((tk) => {
                            const def = getTagDef(tk);
                            return (
                              <span
                                key={tk}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-semibold ${def.pillCls}`}
                              >
                                <span className={`w-1 h-1 rounded-full ${def.dotCls}`} />
                                {def.label}
                              </span>
                            );
                          })}
                        </div>
                      )}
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
          </div>
        </aside>

        {/* COLUNA CENTRAL: ÁREA DO BATE-PAPO */}
        <div
          className={`flex-1 flex-col min-h-0 min-w-0 bg-[#f0f4f8] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileView === "list" ? "hidden lg:flex" : "flex"
          }`}
        >
          {activeChat ? (
            <>
              {/* Cabeçalho do chat */}
              <div className="px-3 sm:px-4 py-3 bg-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowChatList(true);
                      setMobileView("list");
                    }}
                    aria-label="Voltar para lista de conversas"
                    className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  {!showChatList && (() => {
                    const waitingCount = chats.filter(
                      (c) =>
                        !c.last_from_me &&
                        Boolean(c.last_message) &&
                        c.phone_digits !== activePhone
                    ).length;
                    return (
                      <button
                        type="button"
                        onClick={() => toggleChatList(true)}
                        title="Expandir lista de conversas"
                        className="relative hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 shrink-0 transition"
                      >
                        <PanelLeftOpen className="w-3.5 h-3.5" />
                        <span>Conversas</span>
                        {waitingCount > 0 && (
                          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold animate-pulse">
                            {waitingCount}
                          </span>
                        )}
                      </button>
                    );
                  })()}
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
                  {/* Seletor customizado de classificação CRM */}
                  {(() => {
                    const curKey = crmStageMap[activeChat.phone_digits] || "abordado";
                    const curStage =
                      CRM_STAGE_OPTS.find((s) => s.key === curKey) || CRM_STAGE_OPTS[1];
                    return (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setStageMenuOpen((v) => !v)}
                          onBlur={() => setTimeout(() => setStageMenuOpen(false), 180)}
                          className={`inline-flex items-center gap-2 h-8 px-3 rounded-xl border text-xs font-semibold transition ${curStage.pill}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${curStage.dot}`} />
                          <span>{curStage.label}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 opacity-70 transition-transform ${
                              stageMenuOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>

                        {stageMenuOpen && (
                          <div className="absolute right-0 mt-1.5 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-40">
                            <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Etapa no funil
                              </span>
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setStageMenuOpen(false);
                                  setShowAiPanel(true);
                                  handleSuggestReply();
                                }}
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-600 hover:text-violet-700"
                              >
                                <Sparkles className="w-3 h-3" />
                                Classificar IA
                              </button>
                            </div>
                            <div className="p-1 space-y-0.5">
                              {CRM_STAGE_OPTS.map((s) => {
                                const selected = s.key === curStage.key;
                                return (
                                  <button
                                    key={s.key}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setStageMenuOpen(false);
                                      handleChangeCrmStage(s.key);
                                    }}
                                    className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition ${
                                      selected ? "bg-slate-100" : "hover:bg-slate-50"
                                    }`}
                                  >
                                    <div className="flex items-start gap-2.5 min-w-0">
                                      <span
                                        className={`mt-1 w-2 h-2 rounded-full shrink-0 ${s.dot}`}
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-800 leading-tight">
                                          {s.label}
                                        </div>
                                        <div className="text-[10px] text-slate-400 truncate">
                                          {s.desc}
                                        </div>
                                      </div>
                                    </div>
                                    {selected && (
                                      <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  {/* Etiquetas coloridas do contato */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setTagMenuOpen((v) => !v)}
                      onBlur={() => setTimeout(() => setTagMenuOpen(false), 180)}
                      title="Gerenciar etiquetas coloridas"
                      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-semibold transition ${
                        (activeChat.tags || []).length > 0
                          ? "bg-blue-50 border-blue-200 text-blue-700"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      {(activeChat.tags || []).length > 0 && (
                        <span>{(activeChat.tags || []).length}</span>
                      )}
                    </button>
                    {tagMenuOpen && (
                      <div className="absolute right-0 mt-1.5 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-40">
                        <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Etiquetas da conversa
                        </div>
                        <div className="p-1 space-y-0.5">
                          {CONTACT_TAGS.map((tg) => {
                            const has = (activeChat.tags || []).includes(tg.key);
                            return (
                              <button
                                key={tg.key}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  toggleContactTag(activeChat.phone_digits, tg.key, has);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold transition ${
                                  has ? "bg-blue-50 text-blue-700" : "hover:bg-slate-50 text-slate-700"
                                }`}
                              >
                                <span className="inline-flex items-center gap-2">
                                  <span className={`w-2 h-2 rounded-full ${tg.dotCls}`} />
                                  {tg.label}
                                </span>
                                {has && <Check className="w-3.5 h-3.5 text-blue-600" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Agendar lembrete para este contato */}
                  <button
                    type="button"
                    onClick={openReminderForActive}
                    title="Agendar lembrete / tarefa para este cliente"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 hover:text-amber-700 text-slate-600 transition"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                  </button>

                  {/* Bloquear / Opt-out */}
                  <button
                    type="button"
                    disabled={blBusy}
                    onClick={toggleBlacklistActive}
                    title={
                      activeChat.blacklisted
                        ? "Desbloquear número da Lista de Opt-out"
                        : "Bloquear número (Opt-out: nunca mais disparar)"
                    }
                    className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition ${
                      activeChat.blacklisted
                        ? "bg-red-50 border-red-200 text-red-600 hover:bg-red-100"
                        : "bg-white border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </button>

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

              {/* Alerta em tempo real de nova mensagem (visível mesmo com a lista recolhida) */}
              {incomingAlert && (
                <div className="px-3 sm:px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500 text-white shrink-0 animate-pulse">
                      <Bell className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        Nova mensagem de {incomingAlert.name}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {incomingAlert.text}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePhone(incomingAlert.phone_digits);
                        setIncomingAlert(null);
                      }}
                      className="h-7 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition"
                    >
                      Abrir conversa
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncomingAlert(null)}
                      aria-label="Fechar alerta"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:bg-emerald-100"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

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
                        {isMediaMessage(m.text) ? (
                          <MediaBubble
                            msg={m}
                            phone={activeChat.phone_digits}
                            avatar={activeChat.avatar}
                            contactName={activeChat.name}
                          />
                        ) : (
                          <div>{m.text}</div>
                        )}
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

              {/* Campo de resposta + Anexar mídia + Atalhos / */}
              <div className="relative bg-white border-t border-slate-200/80">
                {slashQuery !== null && (
                  <div className="absolute bottom-full left-3 right-3 mb-2 rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden z-30">
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-500" />
                        Respostas rápidas (clique para inserir)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowQrModal(true)}
                        className="text-blue-600 hover:underline"
                      >
                        Gerenciar
                      </button>
                    </div>
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {matchedQuickReplies.map((qr) => (
                        <button
                          key={qr.id}
                          type="button"
                          onClick={() => applySuggestionToInput(qr.content)}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50 transition"
                        >
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                            <span className="font-mono text-blue-600">/{qr.shortcut}</span>
                            <span className="font-medium text-slate-600">{qr.title}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {qr.content}
                          </div>
                        </button>
                      ))}
                      {matchedQuickReplies.length === 0 && (
                        <div className="px-3 py-3 text-xs text-slate-400">
                          Nenhum atalho encontrado para &ldquo;/{slashQuery}&rdquo;.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <form onSubmit={handleSendReply} className="p-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={handleFileSelected}
                    className="hidden"
                  />
                  <div className="flex items-end gap-1.5 rounded-2xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/15 p-1.5 transition">
                    <button
                      type="button"
                      disabled={!connected || uploadingMedia}
                      onClick={() => fileInputRef.current?.click()}
                      title="Anexar imagem ou PDF (proposta/portfólio)"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 shrink-0 disabled:opacity-40 transition"
                    >
                      {uploadingMedia ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Paperclip className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      title="Respostas rápidas (ou digite / no campo)"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:bg-amber-50 hover:text-amber-600 shrink-0 transition"
                    >
                      <Zap className="w-4 h-4" />
                    </button>

                    <textarea
                      ref={replyInputRef}
                      rows={1}
                      value={replyText}
                      disabled={!connected || sending}
                      onChange={(e) => {
                        setReplyText(e.target.value);
                        e.currentTarget.style.height = "auto";
                        e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 128)}px`;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendReply();
                        }
                      }}
                      placeholder={
                        connected
                          ? `Responder ${activeChat.name}… (digite / para atalhos)`
                          : "Conecte seu WhatsApp para responder…"
                      }
                      className="flex-1 min-h-[36px] max-h-32 px-2 py-2 bg-transparent border-0 text-sm leading-snug text-slate-900 placeholder:text-slate-400 outline-none resize-none disabled:opacity-60"
                    />

                    <button
                      type="submit"
                      disabled={!connected || sending || !replyText.trim()}
                      className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs disabled:opacity-40 transition shrink-0"
                    >
                      {sending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      Enviar
                    </button>
                  </div>
                </form>
              </div>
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
              {!showChatList && (
                <button
                  type="button"
                  onClick={() => toggleChatList(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold mt-2"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                  Mostrar lista de conversas
                </button>
              )}
            </div>
          )}
        </div>

        {/* COLUNA DIREITA: COPILOTO DE CONVERSÃO COM IA (animação suave de slide/largura) */}
        <div
          onClick={() => setShowAiPanel(false)}
          className={`xl:hidden fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-xs transition-opacity duration-300 ${
            showAiPanel ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          }`}
        />
        <aside
          aria-hidden={!showAiPanel}
          className={`fixed xl:static inset-y-0 right-0 z-40 bg-white flex flex-col min-h-0 overflow-hidden shrink-0 shadow-2xl xl:shadow-none transition-[width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            showAiPanel
              ? "w-[310px] max-w-[90vw] translate-x-0 opacity-100 border-l border-slate-200/80 xl:w-[300px] xl:max-w-none"
              : "w-[310px] max-w-[90vw] translate-x-full opacity-0 pointer-events-none xl:w-0 xl:translate-x-3 xl:border-l-0"
          }`}
        >
          <div className="flex flex-col h-full min-h-0 w-[310px] max-w-[90vw] xl:w-[300px] shrink-0 bg-slate-50/40">
              <div className="px-4 py-3.5 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-sm shadow-indigo-500/25 shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-xs font-bold text-slate-900 truncate">
                      Copiloto IA
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      Análise e sugestão sob medida
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAiPanel(false)}
                  aria-label="Fechar Copiloto IA"
                  className="xl:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
              {!activeChat ? (
                <div className="rounded-xl bg-white border border-slate-200/80 p-6 text-center space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">Nenhuma conversa aberta</p>
                  <p className="text-[11px] text-slate-400">
                    Selecione um contato para ativar o Copiloto IA.
                  </p>
                </div>
              ) : (
                <>
                  {/* Card de configuração da sugestão */}
                  <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Contexto ativo
                      </span>
                      <span className="text-[11px] font-semibold text-slate-700 truncate max-w-[165px]">
                        {activeChat.name}
                      </span>
                    </div>

                    {/* Objetivo rápido */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold text-slate-600">
                        Objetivo da resposta
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {GOAL_OPTIONS.map((g) => {
                          const active = goalKey === g.key;
                          return (
                            <button
                              key={g.key}
                              type="button"
                              onClick={() => setGoalKey(g.key)}
                              className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition truncate ${
                                active
                                  ? "bg-indigo-600 border-indigo-600 text-white shadow-2xs"
                                  : "bg-slate-50 border-slate-200/90 text-slate-600 hover:bg-white hover:border-indigo-300 hover:text-slate-900"
                              }`}
                            >
                              {g.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Instrução opcional */}
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Orientação extra <span className="font-normal text-slate-400">(opcional)</span>
                      </span>
                      <input
                        value={customGoal}
                        onChange={(e) => setCustomGoal(e.target.value)}
                        placeholder="Ex.: oferecer demonstração grátis hoje"
                        className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition"
                      />
                    </label>

                    {/* Botão gerar análise e resposta */}
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={handleSuggestReply}
                      className="w-full inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-semibold shadow-sm shadow-indigo-600/20 disabled:opacity-60 transition"
                    >
                      {aiLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {aiLoading ? "Analisando conversa…" : "Gerar sugestão de resposta"}
                    </button>
                  </div>

                  {aiError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                      {aiError}
                    </div>
                  )}

                  {/* Resultado da análise da IA */}
                  {activeSuggestion ? (
                    <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 shadow-2xs space-y-3">
                      <div className="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-100 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                            Leitura da conversa
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-[10px] font-bold text-indigo-700">
                            {activeSuggestion.temperatura}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {activeSuggestion.leitura}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Resposta sugerida
                        </span>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                          {activeSuggestion.resposta}
                        </div>

                        <button
                          type="button"
                          onClick={() => applySuggestionToInput(activeSuggestion.resposta)}
                          className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                          Inserir no campo de envio
                        </button>
                        <p className="text-[10px] text-slate-400 text-center">
                          Você revisa o texto no campo e clica em <strong>Enviar</strong>.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        Como funciona
                      </div>
                      <ol className="space-y-2 text-[11px] text-slate-500">
                        <li className="flex items-start gap-2">
                          <span className="w-4 h-4 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            1
                          </span>
                          <span>Lê o histórico completo da conversa com <strong className="text-slate-700">{activeChat.name}</strong>.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-4 h-4 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            2
                          </span>
                          <span>Identifica a temperatura do lead e monta uma resposta para o objetivo escolhido.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="w-4 h-4 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            3
                          </span>
                          <span>Preenche o campo de mensagem sem enviar sozinho — você revisa e dispara.</span>
                        </li>
                      </ol>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </aside>
      </section>

      {/* Modal de Gerenciamento de Respostas Rápidas (/) */}
      {/* Modal de agendar lembrete rápido no chat */}
      {taskModalOpen && activeChat && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTaskModalOpen(false)}
        >
          <form
            onSubmit={handleSaveReminder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Agendar lembrete
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="text-xs text-slate-500">
                Lead: <strong className="text-slate-800">{activeChat.name}</strong>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  O que lembrar?
                </label>
                <input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                  placeholder="Ex.: Ligar amanhã às 14h"
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data e hora
                </label>
                <input
                  type="datetime-local"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  required
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs outline-none focus:border-blue-600"
                />
              </div>
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="h-8 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingTask}
                className="h-8 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingTask ? "Salvando…" : "Agendar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Respostas rápidas (digite / no chat)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-2">
                {quickReplies.map((qr) => (
                  <div
                    key={qr.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start justify-between gap-3"
                  >
                    <div
                      className="min-w-0 flex-1 cursor-pointer"
                      onClick={() => {
                        applySuggestionToInput(qr.content);
                        setShowQrModal(false);
                      }}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span className="font-mono text-blue-600">/{qr.shortcut}</span>
                        <span className="text-slate-800">{qr.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{qr.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuickReply(qr.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddQuickReply} className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="text-xs font-bold text-slate-800">Criar novo atalho</div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    value={newQrShortcut}
                    onChange={(e) => setNewQrShortcut(e.target.value)}
                    placeholder="Atalho (ex.: pix)"
                    className="h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs outline-none focus:bg-white focus:border-blue-600"
                  />
                  <input
                    value={newQrTitle}
                    onChange={(e) => setNewQrTitle(e.target.value)}
                    placeholder="Título (ex.: Chave Pix)"
                    className="h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
                <textarea
                  rows={2}
                  value={newQrContent}
                  onChange={(e) => setNewQrContent(e.target.value)}
                  placeholder="Texto completo que será inserido no chat…"
                  className="w-full p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs outline-none focus:bg-white focus:border-blue-600"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Salvar atalho
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConversasPage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Carregando conversas…</div>}>
      <ConversasInner />
    </Suspense>
  );
}
