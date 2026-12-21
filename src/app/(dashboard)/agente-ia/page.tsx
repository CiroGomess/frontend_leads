"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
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
  User,
  Zap,
} from "lucide-react";

interface OfferPreset {
  id: string;
  group: string;
  label: string;
  segment: string;
  text: string;
  sampleLead: { initials: string; name: string; meta: string };
}

const OFFER_PRESETS: OfferPreset[] = [
  // 1. Construção, Engenharia & Imóveis
  {
    id: "construcao",
    group: "Construção, Engenharia & Imóveis",
    label: "Construção Civil & Obras Comerciais",
    segment: "Construção",
    text: "Execução de obras comerciais, ampliações e construções do zero com cronograma fechado, acompanhamento técnico e orçamento transparente.",
    sampleLead: { initials: "MR", name: "Mercado Real Supermercados", meta: "4,8★ · Comércio" },
  },
  {
    id: "reformas",
    group: "Construção, Engenharia & Imóveis",
    label: "Reformas Corporativas & Manutenção Predial",
    segment: "Reformas",
    text: "Reformas de lojas, clínicas e escritórios sem interromper sua operação, além de manutenção predial preventiva e corretiva com garantia.",
    sampleLead: { initials: "CS", name: "Clínica Saúde Integrada", meta: "4,9★ · Clínica" },
  },
  {
    id: "arquitetura",
    group: "Construção, Engenharia & Imóveis",
    label: "Arquitetura & Design de Interiores Comerciais",
    segment: "Arquitetura",
    text: "Projetos arquitetônicos e ambientação comercial pensados para valorizar sua marca, melhorar o fluxo de clientes e aumentar o ticket médio.",
    sampleLead: { initials: "RC", name: "Restaurante Casa Nobre", meta: "4,8★ · Gastronomia" },
  },
  {
    id: "imobiliaria",
    group: "Construção, Engenharia & Imóveis",
    label: "Imobiliária & Pontos Comerciais / Galpões",
    segment: "Imóveis",
    text: "Intermediação de pontos comerciais estratégicos, salas corporativas e galpões logísticos com negociação direta e análise documental completa.",
    sampleLead: { initials: "DL", name: "Distribuidora Líder", meta: "4,7★ · Comércio" },
  },
  {
    id: "moveis",
    group: "Construção, Engenharia & Imóveis",
    label: "Móveis Planejados & Marcenaria Corporativa",
    segment: "Marcenaria",
    text: "Mobiliário sob medida para recepções, consultórios, lojas e escritórios com acabamento de alto padrão, projeto 3D e entrega pontual.",
    sampleLead: { initials: "EO", name: "Espaço Odonto Prime", meta: "5,0★ · Consultório" },
  },
  {
    id: "vidracaria",
    group: "Construção, Engenharia & Imóveis",
    label: "Vidraçaria, Serralheria & Estruturas Metálicas",
    segment: "Estruturas",
    text: "Instalação de fachadas em vidro temperado, esquadrias de alumínio, portas automáticas e estruturas metálicas sob medida para empresas.",
    sampleLead: { initials: "AC", name: "Auto Center Avenida", meta: "4,8★ · Automotivo" },
  },

  // 2. Jurídico, Contábil & Financeiro
  {
    id: "advocacia_emp",
    group: "Jurídico, Contábil & Financeiro",
    label: "Advocacia Empresarial & Revisão de Contratos",
    segment: "Jurídico",
    text: "Assessoria jurídica empresarial preventiva, blindagem contratual, cobrança extrajudicial e suporte estratégico para reduzir riscos do negócio.",
    sampleLead: { initials: "IT", name: "Indústria TechMetal Ltda", meta: "4,9★ · Empresa" },
  },
  {
    id: "advocacia_trab",
    group: "Jurídico, Contábil & Financeiro",
    label: "Advocacia Trabalhista Empresarial",
    segment: "Trabalhista",
    text: "Consultoria trabalhista preventiva para empresas, adequação de rotinas de RH e defesa estratégica para evitar passivos e ações judiciais.",
    sampleLead: { initials: "HC", name: "Hotel Central Executive", meta: "4,7★ · Hotelaria" },
  },
  {
    id: "tributario",
    group: "Jurídico, Contábil & Financeiro",
    label: "Recuperação Tributária & Planejamento Fiscal",
    segment: "Tributário",
    text: "Auditoria fiscal especializada para identificar impostos pagos a maior nos últimos 5 anos e estruturar economia tributária 100% dentro da lei.",
    sampleLead: { initials: "FP", name: "Farmácia Popular Plus", meta: "4,8★ · Varejo" },
  },
  {
    id: "contabilidade",
    group: "Jurídico, Contábil & Financeiro",
    label: "Contabilidade Consultiva & Fiscal",
    segment: "Contabilidade",
    text: "Contabilidade moderna e consultiva com atendimento ágil no WhatsApp, redução legal de carga tributária e relatórios claros para tomada de decisão.",
    sampleLead: { initials: "CM", name: "Clínica Médica Vida", meta: "4,9★ · Serviços" },
  },
  {
    id: "bpo_financeiro",
    group: "Jurídico, Contábil & Financeiro",
    label: "BPO Financeiro & Gestão de Caixa",
    segment: "Financeiro",
    text: "Terceirização completa do financeiro (contas a pagar/receber, conciliação e DRE mensal) para você focar nas vendas com total clareza do lucro.",
    sampleLead: { initials: "LA", name: "Loja Bella Moda", meta: "4,8★ · Varejo" },
  },
  {
    id: "consorcio_credito",
    group: "Jurídico, Contábil & Financeiro",
    label: "Consórcios, Crédito Empresarial & Frota",
    segment: "Crédito",
    text: "Soluções de capital de giro, consórcio empresarial para ampliação de sede ou renovação de frota com parcelas planejadas e sem juros abusivos.",
    sampleLead: { initials: "TR", name: "Transportes Rápido Sul", meta: "4,7★ · Logística" },
  },
  {
    id: "seguros",
    group: "Jurídico, Contábil & Financeiro",
    label: "Seguros Empresariais, Frota & Responsabilidade",
    segment: "Seguros",
    text: "Proteção patrimonial completa para empresas, seguro de frota, carga e responsabilidade civil com cotação comparativa nas maiores seguradoras.",
    sampleLead: { initials: "MC", name: "Madeireira Central", meta: "4,8★ · Comércio" },
  },
  {
    id: "planos_saude",
    group: "Jurídico, Contábil & Financeiro",
    label: "Planos de Saúde & Odonto Empresarial (PME)",
    segment: "Saúde PME",
    text: "Planos de saúde e odontológicos empresariais a partir de 2 vidas com até 40% de economia frente ao plano individual e ampla rede credenciada.",
    sampleLead: { initials: "EA", name: "Escritório Alves & Silva", meta: "4,9★ · Serviços" },
  },

  // 3. Marketing, Tecnologia & Automação
  {
    id: "digital_sites",
    group: "Marketing, Tecnologia & Automação",
    label: "Sites Profissionais, SEO Local & WhatsApp",
    segment: "Digital",
    text: "Criação de sites profissionais, posicionamento no Google e automação de atendimento no WhatsApp para gerar mais clientes todos os meses.",
    sampleLead: { initials: "CO", name: "Clínica Odonto Sorriso", meta: "4,9★ · Sem site" },
  },
  {
    id: "trafego_pago",
    group: "Marketing, Tecnologia & Automação",
    label: "Tráfego Pago (Google Ads & Meta Ads)",
    segment: "Tráfego",
    text: "Gestão estratégica de anúncios no Google e Instagram focada em gerar agendamentos, ligações e pedidos de orçamento qualificados todos os dias.",
    sampleLead: { initials: "CE", name: "Clínica Estética Lumina", meta: "4,9★ · Estética" },
  },
  {
    id: "social_media",
    group: "Marketing, Tecnologia & Automação",
    label: "Social Media, Branding & Conteúdo",
    segment: "Social Media",
    text: "Gestão profissional de Instagram, identidade visual e produção de conteúdo estratégico para posicionar sua empresa como referência na cidade.",
    sampleLead: { initials: "SB", name: "Studio Beleza & Spa", meta: "4,8★ · Beleza" },
  },
  {
    id: "automacao_ia",
    group: "Marketing, Tecnologia & Automação",
    label: "Automação de WhatsApp, CRM & Agentes de IA",
    segment: "Automação IA",
    text: "Implantação de atendimento inteligente 24h no WhatsApp com IA e CRM para responder leads em segundos, qualificar e agendar automaticamente.",
    sampleLead: { initials: "IV", name: "Imobiliária Vista Verde", meta: "4,8★ · Imóveis" },
  },
  {
    id: "sistemas_apps",
    group: "Marketing, Tecnologia & Automação",
    label: "Desenvolvimento de Sistemas, Apps & ERP",
    segment: "Software",
    text: "Desenvolvimento de sistemas sob medida, aplicativos e integrações para automatizar processos internos, eliminar planilhas e escalar sua operação.",
    sampleLead: { initials: "CD", name: "Centro de Distribuição Norte", meta: "4,7★ · Indústria" },
  },
  {
    id: "suporte_ti",
    group: "Marketing, Tecnologia & Automação",
    label: "Suporte de TI, Redes & Segurança Digital",
    segment: "TI & Redes",
    text: "Gestão completa de TI para empresas: suporte técnico ágil, backup em nuvem, Wi-Fi corporativo e proteção contra invasões e sequestro de dados.",
    sampleLead: { initials: "LB", name: "Laboratório BioExame", meta: "4,9★ · Saúde" },
  },
  {
    id: "video_foto",
    group: "Marketing, Tecnologia & Automação",
    label: "Produção de Vídeos, Fotos Comerciais & Drone",
    segment: "Audiovisual",
    text: "Produção de vídeos institucionais, reels comerciais e fotos profissionais para destacar seus produtos, estrutura e equipe nas redes e anúncios.",
    sampleLead: { initials: "AM", name: "Academia Movimento Pro", meta: "4,9★ · Fitness" },
  },

  // 4. Energia, Indústria & Serviços Técnicos
  {
    id: "solar",
    group: "Energia, Indústria & Serviços Técnicos",
    label: "Energia Solar Fotovoltaica Comercial",
    segment: "Energia Solar",
    text: "Projetos de energia solar comercial com retorno rápido e economia de até 85% na conta de luz, incluindo homologação e financiamento facilitado.",
    sampleLead: { initials: "PC", name: "Padaria & Confeitaria Central", meta: "4,8★ · Comércio" },
  },
  {
    id: "climatizacao",
    group: "Energia, Indústria & Serviços Técnicos",
    label: "Climatização, Ar-Condicionado & Refrigeração",
    segment: "Climatização",
    text: "Instalação, higienização e contrato PMOC de ar-condicionado e câmaras frias para empresas, reduzindo consumo de energia e evitando paradas.",
    sampleLead: { initials: "SM", name: "Supermercado Bom Preço", meta: "4,7★ · Varejo" },
  },
  {
    id: "eletrica",
    group: "Energia, Indústria & Serviços Técnicos",
    label: "Elétrica Industrial, Quadros & Laudos Técnicos",
    segment: "Elétrica",
    text: "Adequação elétrica comercial/industrial, montagem de painéis, correção de fator de potência e emissão de laudos SPDA/NR-10 com ART.",
    sampleLead: { initials: "MF", name: "Metalúrgica Forte", meta: "4,8★ · Indústria" },
  },
  {
    id: "seguranca_elet",
    group: "Energia, Indústria & Serviços Técnicos",
    label: "Segurança Eletrônica, CFTV & Controle de Acesso",
    segment: "Segurança",
    text: "Implantação de câmeras HD com acesso no celular, alarmes monitorados, cerca elétrica e controle de acesso biométrico para proteger seu patrimônio.",
    sampleLead: { initials: "LP", name: "Loja Prime Eletrônicos", meta: "4,8★ · Varejo" },
  },
  {
    id: "limpeza_facilities",
    group: "Energia, Indústria & Serviços Técnicos",
    label: "Limpeza Empresarial, Terceirização & Facilities",
    segment: "Facilities",
    text: "Terceirização de limpeza comercial, pós-obra, portaria e conservação com equipe treinada, reposição imediata e sem vínculo trabalhista para você.",
    sampleLead: { initials: "EC", name: "Edifício Comercial Prime", meta: "4,8★ · Corporativo" },
  },
  {
    id: "dedetizacao",
    group: "Energia, Indústria & Serviços Técnicos",
    label: "Dedetização, Controle de Pragas & Laudo Sanitário",
    segment: "Sanitário",
    text: "Controle integrado de pragas, higienização de caixas d'água e emissão de certificado exigido pela Vigilância Sanitária para comércios e restaurantes.",
    sampleLead: { initials: "BR", name: "Bistrô Raízes", meta: "4,9★ · Alimentação" },
  },
  {
    id: "grafica_fachada",
    group: "Energia, Indústria & Serviços Técnicos",
    label: "Comunicação Visual, Fachadas, Gráfica & Brindes",
    segment: "Visual",
    text: "Produção de fachadas em ACM, letreiros luminosos, adesivação de frota, impressos gráficos e brindes personalizados para fortalecer sua marca.",
    sampleLead: { initials: "OT", name: "Ótica Visão Clara", meta: "4,9★ · Varejo" },
  },

  // 5. Comércio, Atacado, Logística & RH
  {
    id: "fornecedor",
    group: "Comércio, Atacado, Logística & RH",
    label: "Fornecedor, Distribuidor & Venda no Atacado",
    segment: "Atacado",
    text: "Fornecimento direto de fábrica com tabela exclusiva para CNPJ, pronta-entrega rápida na região e condições facilitadas de pagamento no boleto.",
    sampleLead: { initials: "RS", name: "Restaurante Sabor da Casa", meta: "4,7★ · Alimentação" },
  },
  {
    id: "embalagens",
    group: "Comércio, Atacado, Logística & RH",
    label: "Embalagens Personalizadas & Descartáveis",
    segment: "Embalagens",
    text: "Fornecimento de embalagens personalizadas com a marca da sua empresa, sacolas, caixas para delivery e descartáveis com preço direto de fábrica.",
    sampleLead: { initials: "HB", name: "Hamburgueria Artesanal Club", meta: "4,9★ · Delivery" },
  },
  {
    id: "uniformes",
    group: "Comércio, Atacado, Logística & RH",
    label: "Uniformes Profissionais & EPIs",
    segment: "Uniformes",
    text: "Confecção de uniformes corporativos bordados/estampados sob medida e fornecimento de EPIs certificados com entrega rápida para toda a equipe.",
    sampleLead: { initials: "OF", name: "Oficina Mecânica Express", meta: "4,8★ · Serviços" },
  },
  {
    id: "logistica",
    group: "Comércio, Atacado, Logística & RH",
    label: "Transportadora, Fretes & Logística B2B",
    segment: "Logística",
    text: "Coleta e entrega expressa de cargas fracionadas e dedicadas com rastreamento em tempo real, seguro incluso e tabela competitiva para envios frequentes.",
    sampleLead: { initials: "CM", name: "Comercial Atacadista Brasil", meta: "4,7★ · Atacado" },
  },
  {
    id: "rh_recrutamento",
    group: "Comércio, Atacado, Logística & RH",
    label: "Recrutamento, Seleção & Consultoria de RH",
    segment: "RH",
    text: "Recrutamento e seleção assertivo para preencher vagas operacionais, comerciais e de liderança rapidamente, reduzindo turnover na sua empresa.",
    sampleLead: { initials: "CL", name: "Clínica Integrada Sul", meta: "4,9★ · Saúde" },
  },
  {
    id: "sst_esocial",
    group: "Comércio, Atacado, Logística & RH",
    label: "Medicina & Segurança do Trabalho (SST / eSocial)",
    segment: "SST",
    text: "Elaboração de PGR, PCMSO, exames ocupacionais (ASO) e envio completo dos eventos de SST ao eSocial para manter sua empresa 100% em dia.",
    sampleLead: { initials: "PN", name: "Panificadora Nova Era", meta: "4,8★ · Comércio" },
  },
  {
    id: "consultoria_vendas",
    group: "Comércio, Atacado, Logística & RH",
    label: "Consultoria Comercial, Vendas & Treinamento",
    segment: "Consultoria",
    text: "Estruturação de processo comercial, scripts de atendimento e treinamento prático para equipes de vendas aumentarem a taxa de fechamento.",
    sampleLead: { initials: "CV", name: "Concessionária Via Motors", meta: "4,7★ · Vendas" },
  },
  {
    id: "eventos_buffet",
    group: "Comércio, Atacado, Logística & RH",
    label: "Eventos Corporativos, Coffee Break & Buffet",
    segment: "Eventos",
    text: "Organização de coffee breaks, almoços empresariais, confraternizações e eventos corporativos completos com cardápio personalizado e pontualidade.",
    sampleLead: { initials: "AE", name: "Associação Empresarial Local", meta: "4,9★ · Corporativo" },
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
  const [senderType, setSenderType] = useState<"company" | "freelancer">("company");
  const [companyName, setCompanyName] = useState("");
  const [businessArea, setBusinessArea] = useState("");
  const [differential, setDifferential] = useState("");
  const [offer, setOffer] = useState(DEFAULT_PRESET.text);
  const [tone, setTone] = useState<"consultivo" | "direto" | "amigavel">("consultivo");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEFAULT_PRESET.id);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const isCustomMode = selectedPresetId === "outro";

  useEffect(() => {
    // Carrega cache local imediatamente e sincroniza com o PostgreSQL do usuário logado
    try {
      const raw = localStorage.getItem("ml-evo-cfg");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.senderType === "freelancer" || parsed.senderType === "company") {
          setSenderType(parsed.senderType);
        }
        if (parsed.companyName) setCompanyName(parsed.companyName);
        if (parsed.businessArea) setBusinessArea(parsed.businessArea);
        if (parsed.differential) setDifferential(parsed.differential);
        if (parsed.offerRaw || parsed.offer) setOffer(parsed.offerRaw || parsed.offer);
        if (parsed.tone) setTone(parsed.tone);
        if (parsed.presetId) setSelectedPresetId(parsed.presetId);
      }
    } catch {}
    apiFetch<{ profile?: Record<string, string> }>("/api/v1/ai/profile")
      .then((res) => {
        const p = res?.profile;
        if (!p || Object.keys(p).length === 0) return;
        if (p.senderType === "freelancer" || p.senderType === "company") {
          setSenderType(p.senderType);
        }
        if (p.companyName !== undefined) setCompanyName(p.companyName);
        if (p.businessArea !== undefined) setBusinessArea(p.businessArea);
        if (p.differential !== undefined) setDifferential(p.differential);
        if (p.offerRaw || p.offer) setOffer(p.offerRaw || p.offer);
        if (p.tone === "consultivo" || p.tone === "direto" || p.tone === "amigavel") {
          setTone(p.tone);
        }
        if (p.presetId) setSelectedPresetId(p.presetId);
        try {
          const cur = JSON.parse(localStorage.getItem("ml-evo-cfg") || "{}");
          localStorage.setItem("ml-evo-cfg", JSON.stringify({ ...cur, ...p }));
        } catch {}
      })
      .catch(() => {});
  }, []);

  function buildFullOffer(
    sType: "company" | "freelancer",
    cName: string,
    area: string,
    rawOffer: string,
    diff: string
  ): string {
    const parts: string[] = [];
    if (sType === "freelancer") {
      parts.push(
        cName.trim()
          ? `Quem envia: profissional autônomo/freelancer chamado(a) ${cName.trim()} (escreva SEMPRE em 1ª pessoa do singular: "eu", "trabalho", "ajudo", nunca diga "nós" ou "da empresa").`
          : `Quem envia: profissional autônomo/freelancer (escreva SEMPRE em 1ª pessoa do singular: "eu", "trabalho", "ajudo", nunca diga "nós" ou "da empresa").`
      );
    } else if (cName.trim()) {
      parts.push(
        `Quem envia: empresa/equipe chamada ${cName.trim()} (escreva em 1ª pessoa do plural: "nós", "atuamos", "trabalhamos").`
      );
    }
    if (area.trim()) parts.push(`Ramo/Profissão: ${area.trim()}.`);
    parts.push(`O que oferece: ${rawOffer.trim() || DEFAULT_PRESET.text}`);
    if (diff.trim()) parts.push(`Diferenciais/Detalhes para a IA: ${diff.trim()}.`);
    return parts.join(" ");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const offerClean = offer.trim() || DEFAULT_PRESET.text;
    const payload = {
      senderType,
      companyName: companyName.trim(),
      businessArea: businessArea.trim(),
      differential: differential.trim(),
      presetId: selectedPresetId,
      offerRaw: offerClean,
      offer: buildFullOffer(senderType, companyName, businessArea, offerClean, differential),
      tone,
    };
    try {
      await apiFetch("/api/v1/ai/profile", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      try {
        const raw = localStorage.getItem("ml-evo-cfg");
        const cur = raw ? JSON.parse(raw) : {};
        localStorage.setItem("ml-evo-cfg", JSON.stringify({ ...cur, ...payload }));
      } catch {}
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      // fallback local caso offline
      try {
        const raw = localStorage.getItem("ml-evo-cfg");
        const cur = raw ? JSON.parse(raw) : {};
        localStorage.setItem("ml-evo-cfg", JSON.stringify({ ...cur, ...payload }));
      } catch {}
    } finally {
      setSaving(false);
    }
  }

  function selectCustomOther(prefillArea?: string) {
    setSelectedPresetId("outro");
    if (prefillArea !== undefined) setBusinessArea(prefillArea);
    else if (OFFER_PRESETS.some((p) => p.label === businessArea)) setBusinessArea("");
    if (OFFER_PRESETS.some((p) => p.text.trim() === offer.trim())) {
      setOffer("");
    }
  }

  function applyPreset(p: OfferPreset) {
    setSelectedPresetId(p.id);
    setBusinessArea(p.label);
    setOffer(p.text);
  }

  function handleReset() {
    setCompanyName("");
    setBusinessArea("");
    setDifferential("");
    setSelectedPresetId(DEFAULT_PRESET.id);
    setOffer(DEFAULT_PRESET.text);
    setTone("consultivo");
  }

  const groupedPresets = useMemo(() => {
    const map = new Map<string, OfferPreset[]>();
    for (const p of OFFER_PRESETS) {
      const arr = map.get(p.group) || [];
      arr.push(p);
      map.set(p.group, arr);
    }
    return Array.from(map.entries());
  }, []);

  const matchedPreset = useMemo(
    () =>
      OFFER_PRESETS.find((p) => p.id === selectedPresetId) ||
      OFFER_PRESETS.find((p) => p.text.trim() === offer.trim()) ||
      DEFAULT_PRESET,
    [selectedPresetId, offer]
  );

  const previewText = useMemo(() => {
    const cleanOffer = (offer || DEFAULT_PRESET.text).trim();
    const shortOffer = cleanOffer.length > 150 ? `${cleanOffer.slice(0, 147)}…` : cleanOffer;
    const leadName = matchedPreset.sampleLead.name;
    const isFree = senderType === "freelancer";
    const introWho = companyName.trim()
      ? isFree
        ? ` Aqui é ${companyName.trim()}.`
        : ` Aqui é da ${companyName.trim()}.`
      : "";

    if (tone === "direto") {
      return isFree
        ? `Olá, equipe da ${leadName}!${introWho} Vi a atuação de vocês na região e trabalho com ${shortOffer.toLowerCase()} Posso te enviar uma apresentação objetiva em 1 minuto, sem compromisso?`
        : `Olá, equipe da ${leadName}!${introWho} Vi a atuação de vocês na região e trabalhamos com ${shortOffer.toLowerCase()} Posso te enviar uma apresentação objetiva em 1 minuto, sem compromisso?`;
    }
    if (tone === "amigavel") {
      return isFree
        ? `Oi pessoal da ${leadName}, tudo bem? 😊${introWho} Estava conhecendo o trabalho de vocês por aqui e parabéns pela reputação! Eu ajudo empresas da região com ${shortOffer.toLowerCase()} Se fizer sentido, posso te mandar uma ideia rápida?`
        : `Oi pessoal da ${leadName}, tudo bem? 😊${introWho} Estava conhecendo o trabalho de vocês por aqui e parabéns pela reputação! Nós ajudamos empresas da região com ${shortOffer.toLowerCase()} Se fizer sentido, posso te mandar uma ideia rápida?`;
    }
    return isFree
      ? `Olá, equipe da ${leadName}! Tudo bem?${introWho} Vi a excelente reputação de vocês no Google Maps e acredito que posso agregar bastante ao momento da empresa. Trabalho com ${shortOffer.toLowerCase()} Faz sentido te enviar um resumo rápido do meu trabalho, sem compromisso?`
      : `Olá, equipe da ${leadName}! Tudo bem?${introWho} Vi a excelente reputação de vocês no Google Maps e acredito que podemos agregar bastante ao momento da empresa. Atuamos com ${shortOffer.toLowerCase()} Faz sentido te enviar um resumo rápido de como trabalhamos, sem compromisso?`;
  }, [offer, tone, companyName, senderType, matchedPreset]);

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
          {/* Seletor limpo de 36 profissões / ramos + Outro */}
          <div className="p-4 rounded-xl bg-violet-50/40 border border-violet-200/60 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                Escolher modelo pronto por profissão ({OFFER_PRESETS.length} segmentos + Outro)
              </span>
              <span className="text-[11px] text-slate-500">
                Preenche automaticamente — você pode editar depois
              </span>
            </div>

            <select
              value={selectedPresetId}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "outro") {
                  selectCustomOther();
                  return;
                }
                const found = OFFER_PRESETS.find((p) => p.id === val);
                if (found) applyPreset(found);
              }}
              className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 focus:border-violet-600 focus:ring-4 focus:ring-violet-600/10 text-xs font-semibold text-slate-900 outline-none transition"
            >
              <option value="outro">
                Outro — Especificar minha profissão / negócio manualmente
              </option>
              {groupedPresets.map(([group, items]) => (
                <optgroup key={group} label={group}>
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.segment})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {isCustomMode && (
            <div className="px-4 py-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="font-bold">Modo personalizado ativo — ajude a IA a entender seu negócio:</div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Informe abaixo qual é a sua profissão/ramo, o que exatamente você vende ou executa e qual é o principal benefício para o cliente. A IA vai usar essas informações em todas as abordagens.
              </p>
            </div>
          )}

          {/* Como você atua: Autônomo/Freelancer ou Empresa */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-800">
              Como você atua?
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSenderType("freelancer")}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                  senderType === "freelancer"
                    ? "bg-violet-50/70 border-violet-500 ring-2 ring-violet-500/15"
                    : "bg-slate-50/60 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    senderType === "freelancer"
                      ? "bg-violet-600 text-white"
                      : "bg-white border border-slate-200 text-slate-500"
                  }`}
                >
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    Autônomo / Freelancer
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Fala em 1ª pessoa (&ldquo;Eu trabalho com…&rdquo;)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSenderType("company")}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                  senderType === "company"
                    ? "bg-violet-50/70 border-violet-500 ring-2 ring-violet-500/15"
                    : "bg-slate-50/60 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    senderType === "company"
                      ? "bg-violet-600 text-white"
                      : "bg-white border border-slate-200 text-slate-500"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    Empresa / Agência / Escritório
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Fala como equipe (&ldquo;Atuamos com…&rdquo;)
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Identidade do Negócio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                {senderType === "freelancer" ? (
                  <User className="w-3.5 h-3.5 text-violet-600" />
                ) : (
                  <Building2 className="w-3.5 h-3.5 text-violet-600" />
                )}
                {senderType === "freelancer"
                  ? "Seu nome (como quer se apresentar)"
                  : "Nome da sua empresa"}
              </span>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder={
                  senderType === "freelancer"
                    ? "Ex.: Lucas Andrade, Dr. Marcos, Ana Paula…"
                    : "Ex.: Construtora Silva, Agência Prime…"
                }
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-xs text-slate-900 outline-none transition"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-violet-600" />
                Seu ramo / profissão {isCustomMode && <span className="text-red-500">*</span>}
              </span>
              <input
                value={businessArea}
                required={isCustomMode}
                onChange={(e) => setBusinessArea(e.target.value)}
                placeholder="Ex.: Paisagismo comercial, Terraplanagem, Energia, Advocacia…"
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-xs text-slate-900 outline-none transition"
              />
            </label>
          </div>

          {/* Oferta */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-violet-600" />
                O que você faz e oferece para essas empresas? {isCustomMode && <span className="text-red-500">*</span>}
              </label>
              <span className="text-[11px] font-mono text-slate-400">
                {offer.trim().length} caracteres
              </span>
            </div>
            <textarea
              rows={4}
              value={offer}
              required
              onChange={(e) => setOffer(e.target.value)}
              placeholder="Explique para a IA o que você vende ou faz, qual problema resolve e o principal benefício para quem contratar você…"
              className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 focus:ring-4 focus:ring-violet-600/10 text-xs text-slate-900 leading-relaxed outline-none transition resize-none"
            />
          </div>

          {/* Diferenciais / Instruções extras para a IA */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">
              Diferenciais ou informações extras para a IA (opcional)
            </label>
            <input
              value={differential}
              onChange={(e) => setDifferential(e.target.value)}
              placeholder="Ex.: Orçamento gratuito, atendimento em todo o estado, parcelamento em 12x, 10 anos de mercado…"
              className="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-violet-600 text-xs text-slate-900 outline-none transition"
            />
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
            disabled={saving}
            className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {saving ? "Salvando…" : "Salvar perfil da IA"}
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
