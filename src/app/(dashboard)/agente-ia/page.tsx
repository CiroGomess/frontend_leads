"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Briefcase,
  Building2,
  Check,
  CheckCheck,
  MessageCircle,
  MessagesSquare,
  RotateCcw,
  Smile,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";

interface OfferPreset {
  id: string;
  label: string;
  segment: string;
  text: string;
  sampleLead: { initials: string; name: string; meta: string };
}

const OFFER_PRESETS: OfferPreset[] = [
  {
    id: "construcao",
    label: "Construção, Reformas & Engenharia",
    segment: "Construção",
    text: "Execução de obras comerciais, reformas corporativas, manutenção predial e projetos de engenharia com prazo garantido e orçamento transparente.",
    sampleLead: { initials: "MR", name: "Mercado Real Supermercados", meta: "4,8★ · Comércio local" },
  },
  {
    id: "advocacia",
    label: "Advocacia & Assessoria Jurídica B2B",
    segment: "Jurídico",
    text: "Assessoria jurídica empresarial preventiva, revisão de contratos, defesa trabalhista e recuperação tributária para proteger o caixa da sua empresa.",
    sampleLead: { initials: "IT", name: "Indústria TechMetal Ltda", meta: "4,9★ · Empresa local" },
  },
  {
    id: "contabilidade",
    label: "Contabilidade, Fiscal & BPO Financeiro",
    segment: "Contabilidade",
    text: "Contabilidade consultiva, planejamento tributário para reduzir impostos dentro da lei e BPO financeiro completo para organizar o fluxo de caixa.",
    sampleLead: { initials: "CS", name: "Clínica Saúde Integrada", meta: "4,9★ · Serviços" },
  },
  {
    id: "solar",
    label: "Energia Solar, Elétrica & Climatização",
    segment: "Energia",
    text: "Instalação de energia solar comercial e manutenção elétrica/climatização para reduzir até 85% na conta de energia da sua empresa.",
    sampleLead: { initials: "PA", name: "Padaria & Confeitaria Central", meta: "4,8★ · Comércio" },
  },
  {
    id: "fornecedor",
    label: "Fornecedor, Distribuidor & Atacado",
    segment: "Atacado / B2B",
    text: "Fornecimento direto de fábrica com tabela diferenciada para empresas, reposição rápida e condições facilitadas de pagamento no boleto.",
    sampleLead: { initials: "RS", name: "Restaurante Sabor da Casa", meta: "4,7★ · Alimentação" },
  },
  {
    id: "digital",
    label: "Sites, Tráfego Pago & Automação",
    segment: "Digital",
    text: "Criação de sites profissionais, posicionamento no Google e automação de atendimento no WhatsApp para gerar mais clientes todos os meses.",
    sampleLead: { initials: "CO", name: "Clínica Odonto Sorriso", meta: "4,9★ · Sem site" },
  },
];

const DEFAULT_PRESET = OFFER_PRESETS[0];

const TONES: {
  key: "consultivo" | "direto" | "amigavel";
  title: string;
  badge: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    key: "consultivo",
    title: "Consultivo",
    badge: "Especialista",
    desc: "Aponta oportunidades reais com autoridade, sem parecer venda forçada.",
    icon: Briefcase,
  },
  {
    key: "direto",
    title: "Direto ao ponto",
    badge: "Executivo",
    desc: "Mensagem curta, objetiva e focada em resultado para decisores ocupados.",
    icon: Zap,
  },
  {
    key: "amigavel",
    title: "Amigável",
    badge: "Conversa natural",
    desc: "Tom leve e humano, ideal para iniciar diálogo sem atrito no WhatsApp.",
    icon: Smile,
  },
];

export default function AgenteIaPage() {
  const [companyName, setCompanyName] = useState("");
  const [businessArea, setBusinessArea] = useState("");
  const [offer, setOffer] = useState(DEFAULT_PRESET.text);
  const [tone, setTone] = useState<"consultivo" | "direto" | "amigavel">("consultivo");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ml-evo-cfg");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.companyName) setCompanyName(parsed.companyName);
        if (parsed.businessArea) setBusinessArea(parsed.businessArea);
        if (parsed.offerRaw || parsed.offer) setOffer(parsed.offerRaw || parsed.offer);
        if (parsed.tone) setTone(parsed.tone);
      }
    } catch {}
  }, []);

  function buildFullOffer(cName: string, area: string, rawOffer: string): string {
    const parts: string[] = [];
    if (cName.trim()) parts.push(`Empresa/Profissional: ${cName.trim()}.`);
    if (area.trim()) parts.push(`Área de atuação: ${area.trim()}.`);
    parts.push(rawOffer.trim() || DEFAULT_PRESET.text);
    return parts.join(" ");
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      const raw = localStorage.getItem("ml-evo-cfg");
      const cur = raw ? JSON.parse(raw) : {};
      const offerClean = offer.trim() || DEFAULT_PRESET.text;
      localStorage.setItem(
        "ml-evo-cfg",
        JSON.stringify({
          ...cur,
          companyName: companyName.trim(),
          businessArea: businessArea.trim(),
          offerRaw: offerClean,
          offer: buildFullOffer(companyName, businessArea, offerClean),
          tone,
        })
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {}
  }

  function applyPreset(p: OfferPreset) {
    setBusinessArea(p.label);
    setOffer(p.text);
  }

  function handleReset() {
    setCompanyName("");
    setBusinessArea("");
    setOffer(DEFAULT_PRESET.text);
    setTone("consultivo");
  }

  const matchedPreset = useMemo(
    () =>
      OFFER_PRESETS.find((p) => p.text.trim() === offer.trim()) ||
      OFFER_PRESETS.find(
        (p) => businessArea && p.label.toLowerCase().includes(businessArea.toLowerCase())
      ) ||
      DEFAULT_PRESET,
    [offer, businessArea]
  );

  const previewText = useMemo(() => {
    const cleanOffer = (offer || DEFAULT_PRESET.text).trim();
    const shortOffer = cleanOffer.length > 150 ? `${cleanOffer.slice(0, 147)}…` : cleanOffer;
    const leadName = matchedPreset.sampleLead.name;
    const introWho = companyName.trim() ? ` Aqui é da ${companyName.trim()}.` : "";

    if (tone === "direto") {
      return `Olá, equipe da ${leadName}!${introWho} Vi a atuação de vocês na região e trabalhamos com ${shortOffer.toLowerCase()} Posso te enviar uma apresentação objetiva em 1 minuto, sem compromisso?`;
    }
    if (tone === "amigavel") {
      return `Oi pessoal da ${leadName}, tudo bem? 😊${introWho} Estava conhecendo o trabalho de vocês por aqui e parabéns pela reputação! Nós ajudamos empresas da região com ${shortOffer.toLowerCase()} Se fizer sentido, posso te mandar uma ideia rápida?`;
    }
    return `Olá, equipe da ${leadName}! Tudo bem?${introWho} Vi a excelente reputação de vocês no Google Maps e acredito que podemos agregar bastante ao momento da empresa. Atuamos com ${shortOffer.toLowerCase()} Faz sentido te enviar um resumo rápido de como trabalhamos, sem compromisso?`;
  }, [offer, tone, companyName, matchedPreset]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_390px] gap-5 items-start">
      {/* COLUNA ESQUERDA: CONFIGURAÇÃO ADAPTÁVEL A QUALQUER NEGÓCIO */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Perfil da Inteligência Artificial
              </h2>
              <p className="text-xs text-slate-500">
                Configure seu negócio ou profissão — a IA adapta todas as mensagens e respostas para o seu segmento.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Perfil ativo
          </span>
        </div>

        <div className="p-6 space-y-6">
          {/* Identidade do Negócio (para qualquer profissão) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-violet-600" />
                Sua empresa ou nome profissional
              </span>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex.: Construtora Silva, Dr. Marcos Advogados…"
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-xs text-slate-900 outline-none transition"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-violet-600" />
                Seu ramo / profissão
              </span>
              <input
                value={businessArea}
                onChange={(e) => setBusinessArea(e.target.value)}
                placeholder="Ex.: Construção Civil, Advocacia, Contabilidade, Atacado…"
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-xs text-slate-900 outline-none transition"
              />
            </label>
          </div>

          {/* Oferta */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-violet-600" />
                O que você oferece para essas empresas?
              </label>
              <span className="text-[11px] font-mono text-slate-400">
                {offer.trim().length} caracteres
              </span>
            </div>
            <textarea
              rows={4}
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
              placeholder="Descreva seu serviço, produto ou solução e o principal benefício para quem contratar você…"
              className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 focus:ring-4 focus:ring-violet-600/10 text-xs text-slate-900 leading-relaxed outline-none transition resize-none"
            />

            <div className="space-y-2 pt-1">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Exemplos por profissão / ramo (clique para adaptar)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OFFER_PRESETS.map((p) => {
                  const isSelected = offer.trim() === p.text.trim();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition ${
                        isSelected
                          ? "bg-violet-50 border-violet-300 text-violet-800"
                          : "bg-slate-50/70 border-slate-200/80 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="text-xs font-semibold truncate">{p.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          isSelected
                            ? "bg-violet-600 text-white"
                            : "bg-white border border-slate-200 text-slate-500"
                        }`}
                      >
                        {p.segment}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tom da abordagem */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-800">
              Tom da abordagem
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {TONES.map((t) => {
                const Icon = t.icon;
                const active = tone === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTone(t.key)}
                    className={`text-left p-4 rounded-xl border transition space-y-2 ${
                      active
                        ? "bg-violet-50/70 border-violet-500 ring-2 ring-violet-500/20"
                        : "bg-slate-50/60 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          active
                            ? "bg-violet-600 text-white"
                            : "bg-white border border-slate-200 text-slate-500"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      {active && (
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-violet-600 text-white">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{t.title}</div>
                      <div className="text-[10px] font-semibold text-violet-600">{t.badge}</div>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{t.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <Check className="w-4 h-4" />
                Salvo com sucesso!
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

      {/* COLUNA DIREITA: PRÉVIA AO VIVO + ATALHOS */}
      <div className="space-y-4">
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xs font-bold text-slate-900">
                Prévia da abordagem (WhatsApp)
              </h3>
              <p className="text-[11px] text-slate-400">
                Simulação adaptada ao seu ramo e tom escolhidos
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 text-[10px] font-bold">
              Ao vivo
            </span>
          </div>

          <div className="p-4 bg-[#f0f4f8] space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                {matchedPreset.sampleLead.initials}
              </span>
              <span className="font-semibold text-slate-700 truncate">
                {matchedPreset.sampleLead.name}
              </span>
              <span className="shrink-0">· {matchedPreset.sampleLead.meta}</span>
            </div>

            <div className="rounded-2xl rounded-br-sm bg-emerald-600 text-white px-3.5 py-3 text-xs leading-relaxed shadow-xs">
              <p>{previewText}</p>
              <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-emerald-100/90">
                <span>Agora</span>
                <CheckCheck className="w-3 h-3" />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs p-4 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
            Onde este perfil atua
          </div>
          <Link
            href="/whatsapp"
            className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 hover:border-blue-300 transition flex items-center justify-between gap-3 group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">WhatsApp (Disparos)</div>
                <div className="text-[11px] text-slate-500 truncate">
                  Gera abordagens sob medida por empresa
                </div>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
          </Link>

          <Link
            href="/conversas"
            className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-3.5 hover:border-blue-300 transition flex items-center justify-between gap-3 group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <MessagesSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">Conversas (Copiloto)</div>
                <div className="text-[11px] text-slate-500 truncate">
                  Sugere respostas comerciais ao vivo no chat
                </div>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
