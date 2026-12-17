import React, { useRef } from 'react';
import { CircleHelp, Play, RotateCw, Settings, Volume2, VolumeX } from 'lucide-react';
import type { LevelConfig, SaveData } from '../game/types';
import { useMenuNavigation } from './useMenuNavigation';

interface TitleScreenProps {
  save: SaveData;
  selectedLevel: LevelConfig;
  equippedQuestCount: number;
  hasAffordableSkill: boolean;
  navActive?: boolean;
  onQuickPlay: () => void;
  onOpenPrep: () => void;
  onOpenSkills: () => void;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onReplayTitleAudio: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  selectedLevel,
  equippedQuestCount,
  hasAffordableSkill,
  navActive = true,
  onQuickPlay,
  onOpenPrep,
  onOpenSkills,
  onOpenHelp,
  onOpenSettings,
  onToggleMute,
  onReplayTitleAudio,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useMenuNavigation({ containerRef: rootRef, active: navActive });

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none overflow-hidden"
    >
      {/* High-impact anime speedlines framing the colossal Giantess */}
      <svg
        viewBox="0 0 360 640"
        preserveAspectRatio="none"
        className="animate-anime-speedlines absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="animeKiVignette" cx="50%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#d4a84f" stopOpacity="0" />
            <stop offset="60%" stopColor="#8f6722" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#991b1b" stopOpacity="0.34" />
          </radialGradient>
        </defs>
        <rect width="360" height="640" fill="url(#animeKiVignette)" />
        {Array.from({ length: 28 }).map((_, i) => {
          const ang = (i / 28) * Math.PI * 2;
          const cx = 180;
          const cy = 185;
          const innerR = i % 3 === 0 ? 118 : 144;
          const outerR = 470;
          const x1 = cx + Math.cos(ang) * innerR;
          const y1 = cy + Math.sin(ang) * innerR;
          const x2 = cx + Math.cos(ang) * outerR;
          const y2 = cy + Math.sin(ang) * outerR;
          const stroke = i % 4 === 0 ? '#d4a84f' : i % 3 === 0 ? '#b91c1c' : '#e5dec9';
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={stroke}
              strokeWidth={i % 4 === 0 ? 2.2 : 1.1}
              strokeOpacity={i % 4 === 0 ? 0.54 : 0.28}
            />
          );
        })}
      </svg>

      {/* Top Safe-Area Anchored Corner Cluster */}
      <div className="relative z-10 safe-top px-3.5 flex items-center justify-between pointer-events-auto">
        <div
          className="hud-anchor h-9 px-3 flex items-center gap-1.5"
          style={{ borderColor: '#b8892c' }}
        >
          <span className="font-mono-num text-sm font-bold text-[#e8cb7d]" data-testid="title-coins">
            {save.reconCoins}
          </span>
          <span className="text-[11px] font-arcade font-bold text-[#9aa392] tracking-wider">RC</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-nav-item="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHelp();
            }}
            aria-label="Comment jouer — Manuel de terrain"
            className="arcade-btn hud-anchor h-9 px-2.5 flex items-center justify-center gap-1.5 text-xs font-arcade font-bold text-[#f4eedc] cursor-pointer whitespace-nowrap"
            style={!save.tutorialCompleted ? { borderColor: '#d4a84f', color: '#e8cb7d' } : undefined}
          >
            <CircleHelp className="w-3.5 h-3.5 text-[#e8cb7d] shrink-0" aria-hidden="true" />
            Règles
          </button>

          <button
            type="button"
            data-nav-item="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onReplayTitleAudio();
            }}
            aria-label="Rejouer la musique du titre"
            className="arcade-btn hud-anchor h-9 px-2.5 flex items-center justify-center gap-1.5 text-xs font-arcade font-bold text-[#e8cb7d] cursor-pointer whitespace-nowrap"
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Thème
          </button>

          <button
            type="button"
            data-nav-item="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={save.muted ? 'Activer le son' : 'Couper le son'}
            className="arcade-btn hud-anchor w-9 h-9 flex items-center justify-center text-[#ebe4d1] cursor-pointer"
          >
            {save.muted ? (
              <VolumeX className="w-4 h-4 text-[#dc2626]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#e8cb7d]" />
            )}
          </button>

          <button
            type="button"
            data-nav-item="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Paramètres"
            className="arcade-btn hud-anchor w-9 h-9 flex items-center justify-center text-[#ebe4d1] cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#e8cb7d]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Compact Bottom Safe-Area Command Deck leaving ~65% wide open for Colossal Giantess + Horde */}
      <div
        className="relative z-10 mt-auto safe-bottom px-4 pt-6 flex flex-col items-center gap-2.5 pointer-events-auto"
        style={{
          background:
            'linear-gradient(to top, rgba(11, 14, 10, 0.96) 0%, rgba(11, 14, 10, 0.8) 64%, rgba(11, 14, 10, 0) 100%)',
        }}
      >
        {/* Strict WWII Military Armored Stencil Emblem + Marching Swarm of Zemmings */}
        <div className="w-full max-w-[336px] flex flex-col items-center">
          <svg
            viewBox="0 0 400 166"
            className="w-full h-auto drop-shadow-[0_8px_0_rgba(7,8,10,0.96)]"
            role="img"
            aria-label="Logo militaire KNAFOUF avec essaim de Zemmings et brassard rouge à rond blanc"
          >
            <defs>
              <linearGradient id="ww2SteelPlate" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#3c4435" />
                <stop offset="48%" stopColor="#262c22" />
                <stop offset="100%" stopColor="#161a14" />
              </linearGradient>
              <linearGradient id="ww2InnerGunmetal" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#202521" />
                <stop offset="50%" stopColor="#141816" />
                <stop offset="100%" stopColor="#1d221c" />
              </linearGradient>
              <linearGradient id="ww2BrassGold" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f5e6b3" />
                <stop offset="52%" stopColor="#d4a84f" />
                <stop offset="100%" stopColor="#8f6722" />
              </linearGradient>
              <linearGradient id="ww2CrimsonBand" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#dc2626" />
                <stop offset="55%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </linearGradient>
              <linearGradient id="ww2StencilText" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f8f2dc" />
                <stop offset="55%" stopColor="#d9c89e" />
                <stop offset="100%" stopColor="#a69062" />
              </linearGradient>
              <g id="ww2Zemming">
                {/* Prominent protruding ears */}
                <rect x="-5" y="6" width="8" height="10" rx="2" fill="#eab08a" stroke="#0d0f0d" strokeWidth="1.9" />
                <rect x="-3" y="8" width="4" height="6" fill="#be744e" />
                <rect x="19" y="6" width="8" height="10" rx="2" fill="#eab08a" stroke="#0d0f0d" strokeWidth="1.9" />
                <rect x="21" y="8" width="4" height="6" fill="#be744e" />
                {/* Head + strict brow */}
                <rect x="2" y="2" width="18" height="17" rx="3" fill="#eab08a" stroke="#0d0f0d" strokeWidth="1.9" />
                <rect x="4" y="3.5" width="14" height="4" rx="1" fill="#f7cfb2" />
                <rect x="2" y="4" width="2.5" height="6" fill="#2a2421" />
                <rect x="17.5" y="4" width="2.5" height="6" fill="#2a2421" />
                {/* Eyes + stern furrowed military brow */}
                <path d="M5 8.5 L9.5 10 M17 8.5 L12.5 10" stroke="#0d0f0d" strokeWidth="1.6" strokeLinecap="square" />
                <rect x="5.5" y="10.2" width="3" height="2.8" fill="#0d0f0d" />
                <rect x="13.5" y="10.2" width="3" height="2.8" fill="#0d0f0d" />
                {/* Prominent big nose */}
                <path d="M9 10.5 L13 10.5 L13.8 18.2 Q11 20.5 8.2 18.2 Z" fill="#eab08a" stroke="#0d0f0d" strokeWidth="1.7" />
                <rect x="10.1" y="11.3" width="1.8" height="5" fill="#f7cfb2" />
                {/* Striped convict military tunic */}
                <rect x="1" y="19" width="20" height="11" fill="#e5e7eb" stroke="#0d0f0d" strokeWidth="1.9" />
                <rect x="2" y="21.5" width="18" height="2.2" fill="#1f242d" />
                <rect x="2" y="25.8" width="18" height="2.2" fill="#1f242d" />
              </g>
              <g id="ww2ZemmingVip">
                <rect x="-5" y="6" width="8" height="10" rx="2" fill="#f8cc98" stroke="#0d0f0d" strokeWidth="1.9" />
                <rect x="19" y="6" width="8" height="10" rx="2" fill="#f8cc98" stroke="#0d0f0d" strokeWidth="1.9" />
                <rect x="2" y="2" width="18" height="17" rx="3" fill="#f8cc98" stroke="#0d0f0d" strokeWidth="1.9" />
                {/* Officer field cap / golden crest */}
                <path d="M1 4 L5 -3 L11 0.5 L17 -3 L21 4 Z" fill="#eab308" stroke="#0d0f0d" strokeWidth="1.7" strokeLinejoin="miter" />
                <rect x="5.5" y="10" width="3" height="2.8" fill="#0d0f0d" />
                <rect x="13.5" y="10" width="3" height="2.8" fill="#0d0f0d" />
                <path d="M9 10.5 L13 10.5 L13.8 18.2 Q11 20.5 8.2 18.2 Z" fill="#f8cc98" stroke="#0d0f0d" strokeWidth="1.7" />
                <rect x="1" y="19" width="20" height="11" fill="#facc15" stroke="#0d0f0d" strokeWidth="1.9" />
                <rect x="2" y="21.5" width="18" height="2.2" fill="#7c2d12" />
                <rect x="2" y="25.8" width="18" height="2.2" fill="#7c2d12" />
              </g>
            </defs>

            {/* Back-Rank Marching Swarm Peering Over the Armored Parapet */}
            <g opacity="0.96">
              <use href="#ww2Zemming" transform="translate(26, 20) scale(0.86)" />
              <use href="#ww2Zemming" transform="translate(52, 16) scale(0.92)" />
              <use href="#ww2ZemmingVip" transform="translate(80, 14) scale(0.96)" />
              <use href="#ww2Zemming" transform="translate(109, 17) scale(0.9)" />
              <use href="#ww2Zemming" transform="translate(270, 17) scale(0.9)" />
              <use href="#ww2ZemmingVip" transform="translate(298, 14) scale(0.96)" />
              <use href="#ww2Zemming" transform="translate(326, 16) scale(0.92)" />
              <use href="#ww2Zemming" transform="translate(353, 20) scale(0.86)" />
            </g>

            {/* Top Military Winged Steel Bracket + Red Armband Crest (Plain White Circle) */}
            <g transform="translate(124, 4)">
              {/* Rigid armored wings */}
              <polygon points="0,19 28,9 124,9 152,19 144,29 8,29" fill="url(#ww2SteelPlate)" stroke="#0b0d0a" strokeWidth="3" />
              <line x1="16" y1="16" x2="42" y2="16" stroke="#d4a84f" strokeWidth="2.2" />
              <line x1="110" y1="16" x2="136" y2="16" stroke="#d4a84f" strokeWidth="2.2" />
              <line x1="12" y1="22" x2="36" y2="22" stroke="#9ca3af" strokeWidth="1.6" />
              <line x1="116" y1="22" x2="140" y2="22" stroke="#9ca3af" strokeWidth="1.6" />
              {/* Center Crimson Armband Shield + Plain White Circle */}
              <rect x="44" y="3" width="64" height="29" rx="2" fill="url(#ww2CrimsonBand)" stroke="#0b0d0a" strokeWidth="3" />
              <rect x="47" y="6" width="58" height="3" fill="#f87171" opacity="0.45" />
              <circle cx="76" cy="17.5" r="10.5" fill="#f8fafc" stroke="#0b0d0a" strokeWidth="2.4" />
              {/* Corner Brass Rivets */}
              <circle cx="51" cy="9" r="1.7" fill="#f5e6b3" />
              <circle cx="101" cy="9" r="1.7" fill="#f5e6b3" />
              <circle cx="51" cy="26" r="1.7" fill="#f5e6b3" />
              <circle cx="101" cy="26" r="1.7" fill="#f5e6b3" />
            </g>

            {/* Main WWII Chamfered Armored Steel Chassis */}
            <polygon
              points="18,35 382,35 394,47 394,104 382,116 18,116 6,104 6,47"
              fill="url(#ww2SteelPlate)"
              stroke="#0a0c09"
              strokeWidth="4"
            />
            {/* Brushed Brass Trim Frame */}
            <polygon
              points="21,40 379,40 389,50 389,101 379,111 21,111 11,101 11,50"
              fill="url(#ww2InnerGunmetal)"
              stroke="url(#ww2BrassGold)"
              strokeWidth="2.4"
            />

            {/* Strict Diagonal Military Armor Hazard Bars (Left & Right Flanks) */}
            <g opacity="0.88">
              <polygon points="15,43 26,43 18,108 13,102" fill="#2c3327" />
              <polygon points="31,43 42,43 32,108 21,108" fill="#2c3327" />
              <polygon points="356,43 367,43 357,108 346,108" fill="#2c3327" />
            </g>

            {/* Left Military Rank Chevrons */}
            <g transform="translate(21, 56)" fill="none" stroke="#d4a84f" strokeWidth="3.2" strokeLinecap="square">
              <polyline points="0,12 10,4 20,12" />
              <polyline points="0,22 10,14 20,22" />
              <polyline points="0,32 10,24 20,32" />
            </g>

            {/* Right Vertical Red Armband Band with Plain White Circle */}
            <g transform="translate(349, 41)">
              <rect x="0" y="0" width="35" height="69" fill="url(#ww2CrimsonBand)" stroke="#0a0c09" strokeWidth="2.8" />
              <line x1="4" y1="0" x2="4" y2="69" stroke="#fca5a5" strokeWidth="1.2" opacity="0.4" />
              <circle cx="17.5" cy="34.5" r="11" fill="#f8fafc" stroke="#0a0c09" strokeWidth="2.4" />
            </g>

            {/* Heavy Steel Corner Bolts / Rivets */}
            {[
              [22, 46],
              [378, 46],
              [22, 105],
              [378, 105],
            ].map(([rx, ry], idx) => (
              <g key={idx}>
                <circle cx={rx} cy={ry} r="3.4" fill="#d4a84f" stroke="#0a0c09" strokeWidth="1.6" />
                <line x1={rx - 2} y1={ry} x2={rx + 2} y2={ry} stroke="#3b2c10" strokeWidth="1" />
              </g>
            ))}

            {/* Military Serial & Unit Code Top Stamp */}
            <text
              x="194"
              y="52"
              textAnchor="middle"
              fill="#a3b18a"
              fontFamily="'JetBrains Mono', monospace"
              fontWeight="700"
              fontSize="8.5"
              letterSpacing="2.4"
            >
              UNITÉ 40 · FRONT DE LA JUPE · DIV. Z
            </text>

            {/* Bold WWII Military Stenciled KNAFOUF Wordmark */}
            <text
              x="193"
              y="95"
              textAnchor="middle"
              fill="url(#ww2StencilText)"
              stroke="#090b08"
              strokeWidth="8.5"
              paintOrder="stroke fill"
              fontFamily="'Bungee', sans-serif"
              fontSize="43"
              letterSpacing="2"
            >
              KNAFOUF
            </text>
            {/* Subtle Stencil Bridge Cuts across the Military Lettering */}
            <line x1="60" y1="77" x2="328" y2="77" stroke="#141816" strokeWidth="1.5" strokeDasharray="3 18 2 14" opacity="0.65" />

            {/* Lower Tactical Regiment Plate */}
            <polygon
              points="74,107 326,107 334,116 326,127 74,127 66,116"
              fill="#151814"
              stroke="#b91c1c"
              strokeWidth="2.6"
            />
            <text
              x="200"
              y="120.5"
              textAnchor="middle"
              fill="#f5e6b3"
              fontFamily="'Chakra Petch', sans-serif"
              fontWeight="700"
              fontSize="10.5"
              letterSpacing="2.2"
            >
              ESSAIM DES ZEMMINGS
            </text>

            {/* Foreground Dense Marching Swarm of Zemmings Storming Across the Base */}
            <g>
              <use href="#ww2Zemming" transform="translate(14, 126) scale(1.06)" />
              <use href="#ww2Zemming" transform="translate(46, 130) scale(1.12)" />
              <use href="#ww2Zemming" transform="translate(80, 128) scale(1.08)" />
              <use href="#ww2ZemmingVip" transform="translate(115, 130) scale(1.14)" />
              <use href="#ww2Zemming" transform="translate(152, 131) scale(1.15)" />
              <use href="#ww2Zemming" transform="translate(188, 132) scale(1.18)" />
              <use href="#ww2Zemming" transform="translate(225, 131) scale(1.15)" />
              <use href="#ww2ZemmingVip" transform="translate(262, 130) scale(1.14)" />
              <use href="#ww2Zemming" transform="translate(297, 128) scale(1.08)" />
              <use href="#ww2Zemming" transform="translate(331, 130) scale(1.12)" />
              <use href="#ww2Zemming" transform="translate(363, 126) scale(1.06)" />
            </g>
          </svg>
        </div>

        {/* Unboxed Tactical Stage Readout */}
        <div className="flex items-center justify-center gap-2 text-xs font-arcade text-[#d6cfb8] pt-0.5">
          <span className="font-bold text-[#e8cb7d]">Secteur {selectedLevel.id}/10</span>
          <span aria-hidden="true" className="text-[#5e6858]">/</span>
          <span className="font-semibold text-[#f4eedc]">{selectedLevel.name}</span>
          {equippedQuestCount > 0 && (
            <>
              <span aria-hidden="true" className="text-[#5e6858]">/</span>
              <span className="text-[#8fc478] font-bold">
                {equippedQuestCount} quête{equippedQuestCount > 1 ? 's' : ''}
              </span>
            </>
          )}
        </div>

        {/* Immediate First-Player Premise Strip */}
        <button
          type="button"
          data-nav-item="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenHelp();
          }}
          className="w-full max-w-[332px] px-2.5 py-1.5 mil-inset flex items-center justify-between gap-2 text-left cursor-pointer hover:border-[#6f7d65] transition-colors"
        >
          <span className="text-[11px] font-arcade text-[#d8d1bc] leading-tight truncate">
            <strong className="text-[#e8cb7d]">Balayez</strong> les menaces ·{' '}
            <strong className="text-[#f4eedc]">Quota {selectedLevel.quota} Zemmings</strong>
          </span>
          <span className="text-[10px] font-arcade font-bold text-[#e8cb7d] shrink-0 underline underline-offset-2">
            Gestes
          </span>
        </button>

        {/* Sharp Military Command Deck */}
        <div className="w-full max-w-[332px] flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            data-nav-item="true"
            data-default-focus="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onQuickPlay();
            }}
            className="arcade-btn mil-btn-primary w-full h-12 font-display text-lg tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-[#12150f]" aria-hidden="true" />
            JOUER
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-nav-item="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenPrep();
              }}
              className="arcade-btn mil-btn-steel h-10 font-arcade font-bold text-xs sm:text-sm flex items-center justify-center cursor-pointer whitespace-nowrap"
            >
              Niveaux & Quêtes
            </button>

            <button
              type="button"
              data-nav-item="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSkills();
              }}
              className="arcade-btn mil-btn-steel relative h-10 font-arcade font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              style={hasAffordableSkill ? { borderColor: '#b8892c' } : undefined}
            >
              Arbre Talents
              {hasAffordableSkill && (
                <span
                  className="px-1 py-0.5 text-[9px] font-mono-num font-bold bg-[#d4a84f] text-[#12150f] leading-none"
                  title="Amélioration disponible"
                >
                  +1
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
