import { LeadRow } from "./api";

export interface LeadScoreInfo {
  score: number;
  label: string;
  badgeCls: string;
  isMobile: boolean;
}

export function isLikelyMobileBR(phone?: string): boolean {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return false;
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  // Celular brasileiro: DDD (2) + 9 + 8 dígitos (total 11)
  return local.length === 11 && local[2] === "9";
}

export function computeLeadScore(row: LeadRow): LeadScoreInfo {
  let score = 15;
  const hasSite = Boolean((row.website || "").trim());
  const hasSocial = Boolean(
    (row.instagram || row.facebook || row.linkedin || row.tiktok || row.youtube || "").trim()
  );
  const mobile = isLikelyMobileBR(row.phone);
  const rating = parseFloat(String(row.review_rating || "").replace(",", ".")) || 0;
  const reviews = parseInt(String(row.review_count || "").replace(/\D/g, ""), 10) || 0;

  if (!hasSite) score += 35; // Oportunidade forte de venda de site/presença digital
  if (mobile) score += 20; // Provável WhatsApp ativo
  if (!hasSocial) score += 10; // Pouca presença digital
  if (rating >= 4.5 && reviews >= 15) score += 15; // Empresa consolidada e faturando bem
  else if (rating >= 4.0 && reviews >= 5) score += 8;
  if ((row.category || "").trim()) score += 5;

  const finalScore = Math.min(100, Math.max(10, score));
  if (finalScore >= 80) {
    return {
      score: finalScore,
      label: "Ouro",
      badgeCls: "bg-amber-100 text-amber-800 border border-amber-200",
      isMobile: mobile,
    };
  }
  if (finalScore >= 60) {
    return {
      score: finalScore,
      label: "Forte",
      badgeCls: "bg-blue-50 text-blue-700 border border-blue-200/80",
      isMobile: mobile,
    };
  }
  return {
    score: finalScore,
    label: "Normal",
    badgeCls: "bg-slate-100 text-slate-600 border border-slate-200/80",
    isMobile: mobile,
  };
}
