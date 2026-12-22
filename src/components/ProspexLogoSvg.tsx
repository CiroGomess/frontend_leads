"use client";

import React, { useId } from "react";

export function ProspexLogoSvg({
  className = "w-10 h-10",
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `px-bg-${uid}`;
  const shineId = `px-shine-${uid}`;
  const maskId = `px-mask-${uid}`;

  return (
    <svg
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Prospex AI"
    >
      <defs>
        <linearGradient id={gradId} x1="20" y1="16" x2="236" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6344f5" />
          <stop offset="48%" stopColor="#3c52ee" />
          <stop offset="100%" stopColor="#1b6ef3" />
        </linearGradient>

        <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        {/* Máscara: recorta a seta ascendente dentro do "P" branco para revelar o gradiente */}
        <mask id={maskId}>
          <rect x="0" y="0" width="256" height="256" fill="white" />
          <g>
            {animated && (
              <animateTransform
                attributeName="transform"
                type="translate"
                values="0 62; 0 -4; 0 0"
                keyTimes="0; 0.72; 1"
                dur="0.85s"
                begin="0.18s"
                fill="freeze"
                calcMode="spline"
                keySplines="0.22 1 0.36 1; 0.22 1 0.36 1"
              />
            )}
            <path
              d="M 128 79 L 162 137 L 138 130 L 138 206 L 119 206 L 119 130 L 95 137 Z"
              fill="black"
            />
          </g>
        </mask>
      </defs>

      {/* Squircle principal */}
      <rect x="0" y="0" width="256" height="256" rx="56" fill={`url(#${gradId})`} />

      {/* Brilho sutil de vidro na borda superior */}
      <rect
        x="1.5"
        y="1.5"
        width="253"
        height="253"
        rx="54.5"
        fill={`url(#${shineId})`}
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="3"
      />

      {/* Monograma "P" geométrico branco com seta recortada */}
      <g mask={`url(#${maskId})`}>
        <path
          d="M 70 54 H 138 A 58 58 0 0 1 138 170 H 119 V 203 H 70 Z"
          fill="#ffffff"
        >
          {animated && (
            <animate
              attributeName="opacity"
              values="0; 1"
              dur="0.45s"
              fill="freeze"
            />
          )}
        </path>
      </g>
    </svg>
  );
}

export function ProspexEntranceOverlay({
  appName = "Prospex AI",
  subtitle = "Entrando no seu painel…",
}: {
  appName?: string;
  subtitle?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#070d1a] text-white overflow-hidden"
      style={{ animation: "pxOverlayFadeIn 280ms cubic-bezier(0.22,1,0.36,1) forwards" }}
    >
      <style>{`
        @keyframes pxOverlayFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes pxLogoPop {
          0% { opacity: 0; transform: scale(0.72) translateY(14px); }
          65% { opacity: 1; transform: scale(1.05) translateY(-2px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes pxRingPulse {
          0% { opacity: 0.6; transform: scale(0.85); }
          100% { opacity: 0; transform: scale(1.9); }
        }
        @keyframes pxTextUp {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes pxProgress {
          0% { width: 0%; }
          100% { width: 100%; }
        }
      `}</style>

      {/* Halo radial suave */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 46%, rgba(79,70,229,0.28), rgba(37,99,235,0.10) 36%, transparent 65%)",
        }}
      />

      <div className="relative flex flex-col items-center">
        {/* Anéis de pulso atrás da logo */}
        <div className="relative flex items-center justify-center">
          <span
            className="pointer-events-none absolute w-24 h-24 rounded-[26px] border border-blue-400/50"
            style={{ animation: "pxRingPulse 1.3s cubic-bezier(0.22,1,0.36,1) 0.15s infinite" }}
          />
          <span
            className="pointer-events-none absolute w-24 h-24 rounded-[26px] border border-indigo-400/35"
            style={{ animation: "pxRingPulse 1.3s cubic-bezier(0.22,1,0.36,1) 0.55s infinite" }}
          />

          <div
            className="relative"
            style={{ animation: "pxLogoPop 620ms cubic-bezier(0.22,1,0.36,1) forwards" }}
          >
            <ProspexLogoSvg
              animated
              className="w-24 h-24 drop-shadow-[0_18px_45px_rgba(59,130,246,0.48)]"
            />
          </div>
        </div>

        {/* Nome da marca + barra suave */}
        <div
          className="mt-6 text-center space-y-1.5"
          style={{
            opacity: 0,
            animation: "pxTextUp 480ms cubic-bezier(0.22,1,0.36,1) 240ms forwards",
          }}
        >
          <div className="font-display text-2xl font-extrabold tracking-tight text-white">
            {appName}
          </div>
          <div className="text-xs font-medium text-slate-400">{subtitle}</div>
        </div>

        <div className="mt-5 w-44 h-1 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-blue-400 to-cyan-300"
            style={{ animation: "pxProgress 1.25s cubic-bezier(0.22,1,0.36,1) 0.1s forwards" }}
          />
        </div>
      </div>
    </div>
  );
}
