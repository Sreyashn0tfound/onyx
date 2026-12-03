'use client';

import React, { useId } from 'react';
import Link from 'next/link';

interface OnyxLogoProps {
  /** Pixel size of the crystal emblem */
  size?: number;
  /** Show the "Onyx." wordmark beside the crystal emblem */
  showWordmark?: boolean;
  /** Optional subtitle badge (e.g., "Orbital Command", "Vault Access") */
  subtitle?: string;
  /** Optional link destination when clicked */
  href?: string;
  /** Optional extra Tailwind classes */
  className?: string;
  /** Wordmark text size override */
  textClassName?: string;
}

export default function OnyxLogo({
  size = 36,
  showWordmark = true,
  subtitle,
  href,
  className = '',
  textClassName = 'text-2xl',
}: OnyxLogoProps) {
  const uid = useId().replace(/:/g, '');

  const content = (
    <div className={`inline-flex items-center gap-3 select-none group ${className}`}>
      {/* Animated Faceted Obsidian Crystal + Neural Constellation + Orbital Ring */}
      <div
        className="relative flex items-center justify-center shrink-0 transition-transform duration-500 group-hover:scale-105"
        style={{ width: size, height: size }}
      >
        {/* Ambient Dual-Tone Glow */}
        <div
          className="absolute inset-0 rounded-full opacity-70 blur-md transition-opacity duration-500 group-hover:opacity-100 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(56,189,248,0.45) 0%, rgba(168,85,247,0.45) 55%, rgba(0,0,0,0) 100%)',
          }}
        />

        <svg
          viewBox="0 0 128 128"
          width={size}
          height={size}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 overflow-visible drop-shadow-[0_0_12px_rgba(56,189,248,0.35)]"
        >
          <defs>
            <linearGradient id={`rim-${uid}`} x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="48%" stopColor="#f0f9ff" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
            <linearGradient id={`facetL-${uid}`} x1="20" y1="14" x2="64" y2="114" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e293b" stopOpacity="0.96" />
              <stop offset="55%" stopColor="#0f172a" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#070a12" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id={`facetR-${uid}`} x1="64" y1="14" x2="108" y2="114" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e1b4b" stopOpacity="0.94" />
              <stop offset="55%" stopColor="#090714" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#3b0764" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={`neural-${uid}`} x1="26" y1="24" x2="102" y2="104" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>
            <linearGradient id={`orbit-${uid}`} x1="8" y1="78" x2="120" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Back half of tilted orbital ring */}
          <path
            d="M 14 74 A 53 18 0 0 1 114 54"
            stroke={`url(#orbit-${uid})`}
            strokeWidth="2.8"
            strokeDasharray="4 4"
            strokeOpacity="0.45"
            fill="none"
            transform="rotate(-18 64 64)"
          />

          {/* Obsidian Crystal Body */}
          <polygon points="64,10 104,34 96,92 64,118 32,92 24,34" fill="#06060b" />
          <polygon points="64,10 64,62 32,92 24,34" fill={`url(#facetL-${uid})`} />
          <polygon points="64,10 104,34 96,92 64,62" fill={`url(#facetR-${uid})`} />
          <polygon points="64,62 96,92 64,118 32,92" fill="#0d0a1a" />

          {/* Internal Facet Ridges & Neural Constellation Circuit */}
          <g stroke={`url(#neural-${uid})`} strokeLinecap="round">
            <line x1="64" y1="10" x2="64" y2="118" strokeWidth="2.2" strokeOpacity="0.75" />
            <line x1="24" y1="34" x2="96" y2="92" strokeWidth="1.6" strokeOpacity="0.5" />
            <line x1="104" y1="34" x2="32" y2="92" strokeWidth="1.6" strokeOpacity="0.5" />
            <polygon
              points="42,40 64,28 86,44 78,76 50,78"
              strokeWidth="2"
              strokeOpacity="0.92"
              fill="rgba(56,189,248,0.08)"
            />
            <line x1="42" y1="40" x2="64" y2="62" strokeWidth="1.8" strokeOpacity="0.85" />
            <line x1="86" y1="44" x2="64" y2="62" strokeWidth="1.8" strokeOpacity="0.85" />
            <line x1="78" y1="76" x2="64" y2="62" strokeWidth="1.8" strokeOpacity="0.85" />
            <line x1="50" y1="78" x2="64" y2="62" strokeWidth="1.8" strokeOpacity="0.85" />
          </g>

          {/* Faceted Outer Rim */}
          <polygon
            points="64,10 104,34 96,92 64,118 32,92 24,34"
            stroke={`url(#rim-${uid})`}
            strokeWidth="4.2"
            strokeLinejoin="round"
            fill="none"
          />

          {/* Glowing Neural Constellation Nodes */}
          <circle cx="64" cy="28" r="3.4" fill="#38bdf8" />
          <circle cx="42" cy="40" r="3.2" fill="#22d3ee" />
          <circle cx="86" cy="44" r="3.2" fill="#a855f7" />
          <circle cx="50" cy="78" r="3" fill="#38bdf8" />
          <circle cx="78" cy="76" r="3" fill="#c084fc" />
          <circle cx="64" cy="62" r="7" fill="#38bdf8" fillOpacity="0.35" />
          <circle cx="64" cy="62" r="3.8" fill="#ffffff" />

          {/* Front half of tilted orbital ring + satellite node */}
          <path
            d="M 114 54 A 53 18 0 0 1 14 74"
            stroke={`url(#orbit-${uid})`}
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
            transform="rotate(-18 64 64)"
          />
          <circle cx="107" cy="44" r="4" fill="#22d3ee" />
        </svg>
      </div>

      {/* Wordmark & Optional Subtitle */}
      {showWordmark && (
        <div className="flex items-center gap-2.5">
          <span
            className={`font-bold tracking-tighter text-white leading-none flex items-center ${textClassName}`}
          >
            Onyx
            <span className="bg-gradient-to-r from-[#38bdf8] to-[#a855f7] bg-clip-text text-transparent">
              .
            </span>
          </span>
          {subtitle && (
            <span className="text-[#86868b] font-mono font-normal text-[11px] tracking-[0.2em] uppercase pl-2.5 border-l border-white/15 hidden sm:inline-block">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center focus:outline-none">
        {content}
      </Link>
    );
  }

  return content;
}
