"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Check, MessageCircle, MessagesSquare, Sparkles } from "lucide-react";

const DEFAULT_OFFER =
  "Criação de sites profissionais, posicionamento no Google e automação de atendimento no WhatsApp para gerar mais clientes todos os meses.";

const OFFER_PRESETS = [
  {
    label: "Sites + Automação WhatsApp",
    text: "Criação de sites profissionais, posicionamento no Google e automação de atendimento no WhatsApp para gerar mais clientes todos os meses.",
  },
  {
    label: "Tráfego Pago (Google / Meta)",
    text: "Gestão de anúncios no Google e Instagram focada em gerar agendamentos e pedidos de orçamento qualificados todos os dias.",
  },
  {
    label: "Social Media + Posicionamento",
    text: "Gestão estratégica de redes sociais, produção de conteúdo profissional e posicionamento digital para atrair clientes da região.",
  },
  {
    label: "Google Meu Negócio (SEO Local)",
    text: "Otimização completa do perfil no Google Maps para colocar sua empresa nas primeiras posições das buscas locais e aumentar ligações.",
  },
];

const TONES: {
  key: "consultivo" | "direto" | "amigavel";
  title: string;
  desc: string;
}[] = [
  {
    key: "consultivo",
    title: "Consultivo (Especialista)",
    desc: "Aponta oportunidades reais com autoridade, sem parecer venda forçada.",
  },
  {
    key: "direto",
    title: "Direto ao ponto (Executivo)",
    desc: "Mensagem curta, objetiva e focada em resultado para decisores ocupados.",
  },
  {
    key: "amigavel",
    title: "Amigável (Conversa natural)",
    desc: "Tom leve e humano, ideal para iniciar diálogo sem atrito no WhatsApp.",
  },
];

export default function AgenteIaPage() {
  const [offer, setOffer] = useState(DEFAULT_OFFER);
  const [tone, setTone] = useState<"consultivo" | "direto" | "amigavel">("consultivo");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ml-evo-cfg");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.offer) setOffer(parsed.offer);
        if (parsed.tone) setTone(parsed.tone);
      }
    } catch {}
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      const raw = localStorage.getItem("ml-evo-cfg");
      const cur = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        "ml-evo-cfg",
        JSON.stringify({ ...cur, offer: offer.trim() || DEFAULT_OFFER, tone })
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {}
  }

  return (
    <div className="max-w-3xl space-y-5">
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              Perfil da Inteligência Artificial
            </h2>
            <p className="text-xs text-slate-500">
              Essas instruções guiam a IA tanto nos disparos personalizados quanto nas sugestões do Copiloto nas Conversas.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Oferta */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800">
              O que você oferece para essas empresas?
            </label>
            <textarea
              rows={3}
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
              placeholder="Descreva seu serviço principal e o benefício que você entrega para o cliente…"
              className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 focus:ring-4 focus:ring-violet-600/10 text-xs text-slate-900 leading-relaxed outline-none transition"
            />
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-medium text-slate-400 mr-1">Modelos prontos:</span>
              {OFFER_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setOffer(p.text)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-violet-50 hover:text-violet-700 text-[11px] font-semibold text-slate-600 transition"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tom da abordagem */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-slate-800">
              Tom da abordagem
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {TONES.map((t) => {
                const active = tone === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTone(t.key)}
                    className={`text-left p-3.5 rounded-xl border transition space-y-1 ${
                      active
                        ? "bg-violet-50/70 border-violet-500 ring-2 ring-violet-500/20"
                        : "bg-slate-50/60 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{t.title}</span>
                      {active && <Check className="w-3.5 h-3.5 text-violet-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{t.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            {saved ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <Check className="w-4 h-4" />
                Configurações da IA salvas com sucesso!
              </span>
            ) : (
              <span className="text-slate-400">
                Aplicado automaticamente em WhatsApp e Conversas.
              </span>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Salvar perfil da IA
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          href="/whatsapp"
          className="rounded-2xl bg-white border border-slate-200/80 p-4 hover:border-blue-300 transition flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">Ir para WhatsApp (Disparos)</div>
            <div className="text-[11px] text-slate-500">Gerar e disparar abordagens personalizadas</div>
          </div>
        </Link>
        <Link
          href="/conversas"
          className="rounded-2xl bg-white border border-slate-200/80 p-4 hover:border-blue-300 transition flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <MessagesSquare className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">Ir para Conversas (Copiloto)</div>
            <div className="text-[11px] text-slate-500">Usar a IA para responder clientes ao vivo</div>
          </div>
        </Link>
      </div>
    </div>
  );
}
