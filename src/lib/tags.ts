export interface ContactTagDef {
  key: string;
  label: string;
  pillCls: string;
  dotCls: string;
}

export const CONTACT_TAGS: ContactTagDef[] = [
  {
    key: "quente",
    label: "Quente",
    pillCls: "bg-orange-50 text-orange-700 border-orange-200",
    dotCls: "bg-orange-500",
  },
  {
    key: "orcamento",
    label: "Pediu orçamento",
    pillCls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotCls: "bg-emerald-500",
  },
  {
    key: "retornar",
    label: "Retornar semana que vem",
    pillCls: "bg-blue-50 text-blue-700 border-blue-200",
    dotCls: "bg-blue-500",
  },
  {
    key: "aguardando",
    label: "Aguardando decisão",
    pillCls: "bg-violet-50 text-violet-700 border-violet-200",
    dotCls: "bg-violet-500",
  },
  {
    key: "vip",
    label: "VIP",
    pillCls: "bg-amber-50 text-amber-800 border-amber-200",
    dotCls: "bg-amber-500",
  },
  {
    key: "sem_interesse",
    label: "Sem interesse",
    pillCls: "bg-red-50 text-red-700 border-red-200",
    dotCls: "bg-red-500",
  },
];

export function getTagDef(key: string): ContactTagDef {
  return (
    CONTACT_TAGS.find((t) => t.key === key) || {
      key,
      label: key,
      pillCls: "bg-slate-100 text-slate-700 border-slate-200",
      dotCls: "bg-slate-400",
    }
  );
}
