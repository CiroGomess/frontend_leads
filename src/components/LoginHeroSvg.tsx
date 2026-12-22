"use client";

import React from "react";

interface IsoBlock {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
}

const CITY_BLOCKS: IsoBlock[] = [
  // Back / upper quadrant
  { x: 266, y: 118, w: 18, d: 14, h: 16 },
  { x: 294, y: 102, w: 22, d: 14, h: 12 },
  { x: 334, y: 104, w: 18, d: 16, h: 14 },
  { x: 368, y: 124, w: 20, d: 14, h: 18 },
  { x: 230, y: 140, w: 20, d: 16, h: 14 },
  { x: 196, y: 160, w: 18, d: 14, h: 12 },
  // Center downtown (taller buildings inside radar)
  { x: 274, y: 188, w: 16, d: 14, h: 28 },
  { x: 296, y: 174, w: 14, d: 12, h: 20 },
  { x: 342, y: 182, w: 18, d: 14, h: 22 },
  { x: 304, y: 212, w: 16, d: 14, h: 18 },
  { x: 348, y: 216, w: 16, d: 14, h: 16 },
  // Left side
  { x: 158, y: 184, w: 18, d: 14, h: 13 },
  { x: 122, y: 208, w: 16, d: 14, h: 11 },
  { x: 178, y: 232, w: 20, d: 16, h: 15 },
  { x: 212, y: 256, w: 18, d: 14, h: 14 },
  // Right side
  { x: 422, y: 166, w: 20, d: 16, h: 16 },
  { x: 454, y: 188, w: 18, d: 14, h: 13 },
  { x: 432, y: 234, w: 20, d: 14, h: 15 },
  { x: 468, y: 252, w: 16, d: 14, h: 12 },
  // Front / lower quadrant
  { x: 252, y: 282, w: 18, d: 16, h: 14 },
  { x: 286, y: 300, w: 20, d: 14, h: 12 },
  { x: 356, y: 292, w: 18, d: 16, h: 14 },
  { x: 394, y: 270, w: 18, d: 14, h: 13 },
  { x: 320, y: 324, w: 18, d: 14, h: 11 },
];

function renderIsoBlock(b: IsoBlock, idx: number) {
  const { x, y, w, d, h } = b;
  // Isometric axes: right-down (+w, +w*0.58), left-down (-d, +d*0.58)
  const dx1 = w;
  const dy1 = w * 0.58;
  const dx2 = -d;
  const dy2 = d * 0.58;

  // Top face (shifted up by h)
  const tx0 = x;
  const ty0 = y - h;
  const tx1 = x + dx1;
  const ty1 = y + dy1 - h;
  const tx2 = x + dx1 + dx2;
  const ty2 = y + dy1 + dy2 - h;
  const tx3 = x + dx2;
  const ty3 = y + dy2 - h;

  // Bottom vertices
  const bx1 = tx1;
  const by1 = ty1 + h;
  const bx2 = tx2;
  const by2 = ty2 + h;
  const bx3 = tx3;
  const by3 = ty3 + h;

  return (
    <g key={idx}>
      {/* Left face */}
      <polygon
        points={`${tx3},${ty3} ${tx2},${ty2} ${bx2},${by2} ${bx3},${by3}`}
        fill="#151f32"
        stroke="#27354f"
        strokeWidth="0.6"
      />
      {/* Right face */}
      <polygon
        points={`${tx2},${ty2} ${tx1},${ty1} ${bx1},${by1} ${bx2},${by2}`}
        fill="#0f172a"
        stroke="#22304a"
        strokeWidth="0.6"
      />
      {/* Top face */}
      <polygon
        points={`${tx0},${ty0} ${tx1},${ty1} ${tx2},${ty2} ${tx3},${ty3}`}
        fill="#24334d"
        stroke="#3b4f73"
        strokeWidth="0.65"
      />
    </g>
  );
}

interface PinSpec {
  id: string;
  x: number;
  y: number;
  color: "blue" | "green";
  delay: string;
}

const PINS: PinSpec[] = [
  { id: "p-left", x: 146, y: 214, color: "blue", delay: "0s" },
  { id: "p-top", x: 314, y: 174, color: "green", delay: "0.4s" },
  { id: "p-upright", x: 404, y: 152, color: "blue", delay: "0.9s" },
  { id: "p-inleft", x: 254, y: 252, color: "blue", delay: "0.2s" },
  { id: "p-inright", x: 382, y: 256, color: "blue", delay: "0.7s" },
  { id: "p-right", x: 488, y: 224, color: "green", delay: "1.1s" },
  { id: "p-bottom", x: 316, y: 312, color: "green", delay: "0.5s" },
];

function MapPinGlyph({ pin }: { pin: PinSpec }) {
  const isGreen = pin.color === "green";
  const gradId = isGreen ? "pinGradGreen" : "pinGradBlue";
  const glowColor = isGreen ? "#34d399" : "#60a5fa";
  const ringColor = isGreen ? "#10b981" : "#3b82f6";

  return (
    <g transform={`translate(${pin.x}, ${pin.y})`}>
      {/* Pulsing ground halo */}
      <ellipse cx="0" cy="2" rx="13" ry="7" fill={glowColor} opacity="0.28">
        <animate
          attributeName="rx"
          values="10;16;10"
          dur="2.8s"
          begin={pin.delay}
          repeatCount="indefinite"
        />
        <animate
          attributeName="ry"
          values="5.5;9;5.5"
          dur="2.8s"
          begin={pin.delay}
          repeatCount="indefinite"
        />
        <animate
          attributeName="opacity"
          values="0.38;0.12;0.38"
          dur="2.8s"
          begin={pin.delay}
          repeatCount="indefinite"
        />
      </ellipse>
      <ellipse cx="0" cy="2" rx="5.5" ry="3" fill={glowColor} opacity="0.75" />

      {/* Floating 3D Pin */}
      <g>
        <animateTransform
          attributeName="transform"
          type="translate"
          values="0 0; 0 -4.5; 0 0"
          dur="3.4s"
          begin={pin.delay}
          repeatCount="indefinite"
        />
        <path
          d="M 0 0 C -5 -7, -11 -13, -11 -20 A 11 11 0 1 1 11 -20 C 11 -13, 5 -7, 0 0 Z"
          fill={`url(#${gradId})`}
          stroke={glowColor}
          strokeWidth="1"
          filter="url(#softGlow)"
        />
        <circle cx="0" cy="-20" r="4.2" fill="#091122" stroke={ringColor} strokeWidth="0.9" />
      </g>
    </g>
  );
}

interface CardSpec {
  x: number;
  y: number;
  accent: "green" | "blue";
  delay: string;
  anchorX: number;
  anchorY: number;
}

const CARDS: CardSpec[] = [
  { x: 90, y: 92, accent: "green", delay: "0s", anchorX: 146, anchorY: 205 },
  { x: 356, y: 28, accent: "blue", delay: "1.1s", anchorX: 404, anchorY: 142 },
  { x: 462, y: 102, accent: "green", delay: "2.0s", anchorX: 488, anchorY: 214 },
];

function FloatingLeadCard({ card }: { card: CardSpec }) {
  const pillFill = card.accent === "green" ? "#10b981" : "#3b82f6";
  const pillBg = card.accent === "green" ? "rgba(16,185,129,0.2)" : "rgba(59,130,246,0.22)";

  return (
    <g>
      {/* Subtle projection cone from pin to card */}
      <polygon
        points={`${card.anchorX - 10},${card.anchorY - 12} ${card.anchorX + 10},${card.anchorY - 12} ${card.x + 88},${card.y + 52} ${card.x + 18},${card.y + 52}`}
        fill="url(#beamGrad)"
        opacity="0.22"
      />

      <g transform={`translate(${card.x}, ${card.y})`}>
        <animateTransform
          attributeName="transform"
          type="translate"
          values={`${card.x} ${card.y}; ${card.x} ${card.y - 4}; ${card.x} ${card.y}`}
          dur="4.4s"
          begin={card.delay}
          repeatCount="indefinite"
        />
        {/* Glass card */}
        <rect
          x="0"
          y="0"
          width="112"
          height="54"
          rx="8"
          fill="url(#cardBg)"
          stroke="rgba(148,163,184,0.34)"
          strokeWidth="1"
          filter="url(#cardShadow)"
        />
        {/* Top title skeleton */}
        <rect x="10" y="9" width="46" height="4.5" rx="2.25" fill="#64748b" opacity="0.8" />

        {/* Middle row: verified check + glowing blue progress bar */}
        <circle cx="14" cy="24.5" r="4.5" fill="#3b82f6" />
        <path
          d="M 12.2 24.6 L 13.5 26 L 16 23.2"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="23" y="22.3" width="76" height="4.5" rx="2.25" fill="#1e293b" />
        <rect x="23" y="22.3" width="46" height="4.5" rx="2.25" fill="url(#barGrad)">
          <animate
            attributeName="width"
            values="38;58;38"
            dur="4.2s"
            begin={card.delay}
            repeatCount="indefinite"
          />
        </rect>

        {/* Bottom row: WhatsApp green badge + bar + status pill */}
        <rect x="9.5" y="36" width="9" height="8" rx="2.2" fill="#10b981" />
        <path d="M 11.5 44 L 11.5 46 L 14 44 Z" fill="#10b981" />
        <rect x="23" y="38.2" width="38" height="3.8" rx="1.9" fill="#475569" opacity="0.8" />

        <rect
          x="77"
          y="35.5"
          width="24"
          height="9"
          rx="4.5"
          fill={pillBg}
          stroke={pillFill}
          strokeWidth="0.8"
        />
        <circle cx="96" cy="40" r="2.6" fill={pillFill} />
      </g>
    </g>
  );
}

export function LoginHeroSvg({ className = "w-full max-w-[490px] h-auto" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 410"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none`}
      role="img"
      aria-label="Mapa isométrico animado de prospecção comercial B2B"
    >
      <defs>
        {/* Base platform gradient */}
        <linearGradient id="slabTop" x1="60" y1="70" x2="580" y2="360" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1b263b" />
          <stop offset="50%" stopColor="#131c2e" />
          <stop offset="100%" stopColor="#0d1525" />
        </linearGradient>

        {/* Radar radial glow */}
        <radialGradient id="radarFill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.34" />
          <stop offset="58%" stopColor="#2563eb" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.02" />
        </radialGradient>

        {/* Sweep wedge gradient */}
        <linearGradient id="sweepGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>

        {/* Pin gradients */}
        <linearGradient id="pinGradBlue" x1="0" y1="-32" x2="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="55%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id="pinGradGreen" x1="0" y1="-32" x2="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>

        {/* Card glass gradient */}
        <linearGradient id="cardBg" x1="0" y1="0" x2="112" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.82" />
        </linearGradient>

        {/* Progress bar gradient */}
        <linearGradient id="barGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>

        {/* Beam cone */}
        <linearGradient id="beamGrad" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
        </linearGradient>

        {/* Glow filters */}
        <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="cardShadow" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#020617" floodOpacity="0.55" />
        </filter>

        {/* Clip path for rotating radar inside isometric ellipse */}
        <clipPath id="radarClip">
          <ellipse cx="320" cy="224" rx="146" ry="84" />
        </clipPath>
      </defs>

      {/* Ambient underglow beneath isometric map */}
      <ellipse cx="320" cy="242" rx="220" ry="118" fill="#2563eb" opacity="0.11" filter="url(#softGlow)" />

      {/* 3D Isometric Map Base Slab */}
      <g>
        {/* Left extruded side */}
        <polygon points="62,222 320,370 320,382 62,234" fill="#101829" stroke="#1e293b" strokeWidth="0.8" />
        {/* Right extruded side */}
        <polygon points="578,222 320,370 320,382 578,234" fill="#09101d" stroke="#1e293b" strokeWidth="0.8" />
        {/* Top isometric diamond */}
        <polygon
          points="320,74 578,222 320,370 62,222"
          fill="url(#slabTop)"
          stroke="#2d3f5e"
          strokeWidth="1.2"
        />

        {/* Isometric street grid lines */}
        <g stroke="#24344f" strokeWidth="0.9" opacity="0.75">
          {[1, 2, 3, 4, 5, 6].map((step) => {
            const t = step / 7;
            // NW -> SE lines
            const x1 = 320 - 258 * t;
            const y1 = 74 + 148 * t;
            const x2 = 578 - 258 * t;
            const y2 = 222 + 148 * t;
            // NE -> SW lines
            const ax1 = 320 + 258 * t;
            const ay1 = 74 + 148 * t;
            const ax2 = 62 + 258 * t;
            const ay2 = 222 + 148 * t;
            return (
              <React.Fragment key={step}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} />
                <line x1={ax1} y1={ay1} x2={ax2} y2={ay2} />
              </React.Fragment>
            );
          })}
        </g>

        {/* Glowing central cross-avenues */}
        <line x1="191" y1="148" x2="449" y2="296" stroke="#38bdf8" strokeWidth="1.8" opacity="0.55" filter="url(#softGlow)" />
        <line x1="449" y1="148" x2="191" y2="296" stroke="#38bdf8" strokeWidth="1.8" opacity="0.55" filter="url(#softGlow)" />
      </g>

      {/* 3D Extruded Isometric City Buildings */}
      <g>{CITY_BLOCKS.map((b, i) => renderIsoBlock(b, i))}</g>

      {/* Animated Isometric Radar Disc */}
      <g>
        <ellipse
          cx="320"
          cy="224"
          rx="146"
          ry="84"
          fill="url(#radarFill)"
          stroke="#60a5fa"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <ellipse cx="320" cy="224" rx="102" ry="59" stroke="#60a5fa" strokeOpacity="0.3" strokeWidth="1" />
        <ellipse cx="320" cy="224" rx="56" ry="32" stroke="#38bdf8" strokeOpacity="0.38" strokeWidth="1" />

        {/* Expanding sonar pulse ring */}
        <ellipse cx="320" cy="224" rx="20" ry="11" stroke="#38bdf8" strokeWidth="1.5" opacity="0">
          <animate attributeName="rx" values="18;146" dur="3.6s" repeatCount="indefinite" />
          <animate attributeName="ry" values="10;84" dur="3.6s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.75;0" dur="3.6s" repeatCount="indefinite" />
        </ellipse>

        {/* Rotating radar sweep beam (isometrically squashed) */}
        <g clipPath="url(#radarClip)">
          <g transform="translate(320, 224) scale(1, 0.575)">
            <g>
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0"
                to="360"
                dur="7s"
                repeatCount="indefinite"
              />
              <path d="M 0 0 L 150 0 A 150 150 0 0 1 112 100 Z" fill="url(#sweepGrad)" />
              <line x1="0" y1="0" x2="150" y2="0" stroke="#7dd3fc" strokeWidth="1.8" opacity="0.85" />
            </g>
          </g>
        </g>
      </g>

      {/* Glowing Curved Connection Arcs + Traveling Data Pulses */}
      <g>
        {/* Arc 1: Inner-left pin -> Left card */}
        <path
          id="arc-left"
          d="M 254 240 C 248 165, 224 128, 202 122"
          stroke="#60a5fa"
          strokeWidth="1.5"
          strokeOpacity="0.75"
          fill="none"
          filter="url(#softGlow)"
        />
        <circle r="2.8" fill="#93c5fd" filter="url(#softGlow)">
          <animateMotion dur="2.8s" repeatCount="indefinite" path="M 254 240 C 248 165, 224 128, 202 122" />
        </circle>

        {/* Arc 2: Top-center green pin -> Top-right card */}
        <path
          id="arc-top"
          d="M 314 156 C 318 102, 336 66, 356 58"
          stroke="#60a5fa"
          strokeWidth="1.5"
          strokeOpacity="0.8"
          fill="none"
          filter="url(#softGlow)"
        />
        <circle r="2.8" fill="#bae6fd" filter="url(#softGlow)">
          <animateMotion dur="2.5s" begin="0.5s" repeatCount="indefinite" path="M 314 156 C 318 102, 336 66, 356 58" />
        </circle>

        {/* Arc 3: Inner-right pin -> Right card */}
        <path
          id="arc-right"
          d="M 382 240 C 392 172, 424 134, 462 128"
          stroke="#34d399"
          strokeWidth="1.5"
          strokeOpacity="0.8"
          fill="none"
          filter="url(#softGlow)"
        />
        <circle r="2.8" fill="#6ee7b7" filter="url(#softGlow)">
          <animateMotion dur="3.0s" begin="1s" repeatCount="indefinite" path="M 382 240 C 392 172, 424 134, 462 128" />
        </circle>

        {/* Internal network arcs between pins */}
        <path
          d="M 254 242 C 266 196, 290 176, 314 166"
          stroke="#38bdf8"
          strokeWidth="1.2"
          strokeOpacity="0.55"
          fill="none"
        />
        <path
          d="M 314 166 C 344 176, 368 198, 382 244"
          stroke="#34d399"
          strokeWidth="1.2"
          strokeOpacity="0.55"
          fill="none"
        />
        <circle r="2.2" fill="#38bdf8">
          <animateMotion dur="3.4s" begin="0.3s" repeatCount="indefinite" path="M 254 242 C 266 196, 290 176, 314 166" />
        </circle>
        <circle r="2.2" fill="#34d399">
          <animateMotion dur="3.4s" begin="1.4s" repeatCount="indefinite" path="M 314 166 C 344 176, 368 198, 382 244" />
        </circle>
      </g>

      {/* 7 Glowing Map Pins */}
      <g>
        {PINS.map((pin) => (
          <MapPinGlyph key={pin.id} pin={pin} />
        ))}
      </g>

      {/* 3 Floating Glassmorphism Lead Cards */}
      <g>
        {CARDS.map((card, i) => (
          <FloatingLeadCard key={i} card={card} />
        ))}
      </g>
    </svg>
  );
}
