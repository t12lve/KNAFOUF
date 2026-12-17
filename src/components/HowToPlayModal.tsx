import React, { useRef } from 'react';
import { Play, RotateCcw, X } from 'lucide-react';
import { useMenuNavigation } from './useMenuNavigation';

interface HowToPlayModalProps {
  tutorialCompleted: boolean;
  onResetTutorial: () => void;
  onClose: () => void;
  primaryLabel?: string;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  tutorialCompleted,
  onResetTutorial,
  onClose,
  primaryLabel = 'COMPRIS',
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  useMenuNavigation({ containerRef: rootRef, active: true, onBack: onClose });

  const pressedOutsideRef = useRef(false);

  const isOutsidePanel = (clientX: number, clientY: number): boolean => {
    const panel = panelRef.current;
    if (!panel) return false;
    const r = panel.getBoundingClientRect();
    return clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom;
  };

  return (
    <div
      ref={rootRef}
      className="animate-screen-enter absolute inset-0 z-50 flex items-center justify-center p-3.5"
      style={{ background: 'rgba(9, 11, 8, 0.9)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-dialog-title"
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsidePanel(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsidePanel(e.clientX, e.clientY)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div
        ref={panelRef}
        className="mil-panel w-full max-w-[348px] max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#2e372a] bg-[#131811] flex items-center justify-between gap-2">
          <h1
            id="howto-dialog-title"
            className="font-display text-base text-[#e8cb7d] tracking-wider"
          >
            MANUEL DE TERRAIN
          </h1>
          <button
            type="button"
            data-nav-item="true"
            onClick={onClose}
            aria-label="Fermer le manuel"
            className="arcade-btn mil-btn-steel w-8 h-8 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 text-[#ebe4d1]" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Tactical Briefing */}
        <div className="p-3.5 space-y-3.5 overflow-y-auto knafouf-scroll">
          {/* Animated Tactical Radar Diagram */}
          <div className="mil-inset p-2.5">
            <svg
              viewBox="0 0 310 128"
              className="w-full h-auto block"
              role="img"
              aria-label="Schéma : les Zemmings montent vers la Géante pendant que votre geste balaie les menaces sur le côté"
            >
              <defs>
                <linearGradient id="manualRoadGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#262f23" />
                  <stop offset="100%" stopColor="#141913" />
                </linearGradient>
                <linearGradient id="manualSwipeArc" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#e8cb7d" stopOpacity="0.1" />
                  <stop offset="65%" stopColor="#e8cb7d" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#fff3c4" stopOpacity="1" />
                </linearGradient>
              </defs>

              {/* Background tactical field */}
              <rect width="310" height="128" fill="#0d100c" />

              {/* Perspective 3-lane highway converging toward Giantess goal */}
              <polygon
                points="96,18 214,18 252,124 58,124"
                fill="url(#manualRoadGrad)"
                stroke="#46523f"
                strokeWidth="1.5"
              />
              <line
                x1="135"
                y1="20"
                x2="122"
                y2="122"
                stroke="#3a4534"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <line
                x1="175"
                y1="20"
                x2="188"
                y2="122"
                stroke="#3a4534"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />

              {/* Top Giantess Goal Zone */}
              <ellipse
                cx="155"
                cy="20"
                rx="64"
                ry="11"
                fill="#2c2412"
                stroke="#d4a84f"
                strokeWidth="1.8"
              />
              <text
                x="155"
                y="23"
                textAnchor="middle"
                fill="#f5e6b3"
                fontFamily="'Chakra Petch', sans-serif"
                fontWeight="700"
                fontSize="8"
                letterSpacing="1.1"
              >
                OBJECTIF · LA GÉANTE
              </text>

              {/* Upward march arrows */}
              <g fill="none" stroke="#8fc478" strokeWidth="1.6" opacity="0.8">
                <path d="M106 96 L112 40" strokeDasharray="3 3" />
                <polyline points="108,45 112,39 116,45" />
                <path d="M155 114 L155 36" strokeDasharray="3 3" />
                <polyline points="151,41 155,35 159,41" />
              </g>

              {/* Marching Pixel Zemmings */}
              {[
                { x: 102, y: 88, gold: false },
                { x: 147, y: 102, gold: true },
                { x: 114, y: 58, gold: false },
              ].map((z, idx) => (
                <g key={idx} transform={`translate(${z.x}, ${z.y})`}>
                  <rect
                    x="-2"
                    y="3"
                    width="4"
                    height="5"
                    rx="1"
                    fill="#eab08a"
                    stroke="#090b08"
                    strokeWidth="1"
                  />
                  <rect
                    x="12"
                    y="3"
                    width="4"
                    height="5"
                    rx="1"
                    fill="#eab08a"
                    stroke="#090b08"
                    strokeWidth="1"
                  />
                  <rect
                    x="1"
                    y="1"
                    width="12"
                    height="9"
                    rx="1.5"
                    fill="#eab08a"
                    stroke="#090b08"
                    strokeWidth="1.1"
                  />
                  {z.gold && (
                    <polygon
                      points="1,2 4,-2 7,0 10,-2 13,2"
                      fill="#eab308"
                      stroke="#090b08"
                      strokeWidth="0.9"
                    />
                  )}
                  <rect
                    x="0.5"
                    y="10"
                    width="13"
                    height="7"
                    fill={z.gold ? '#facc15' : '#e5e7eb'}
                    stroke="#090b08"
                    strokeWidth="1.1"
                  />
                  <rect
                    x="1.5"
                    y="12.2"
                    width="11"
                    height="1.6"
                    fill={z.gold ? '#7c2d12' : '#1f242d'}
                  />
                  <rect
                    x="1.5"
                    y="14.8"
                    width="11"
                    height="1.6"
                    fill={z.gold ? '#7c2d12' : '#1f242d'}
                  />
                </g>
              ))}

              {/* Hazard being flung off the right side of the road */}
              <g className="howto-hazard-eject">
                <rect
                  x="166"
                  y="56"
                  width="32"
                  height="18"
                  rx="2"
                  fill="#991b1b"
                  stroke="#090b08"
                  strokeWidth="1.6"
                />
                <line x1="170" y1="60" x2="194" y2="70" stroke="#fca5a5" strokeWidth="1.8" />
                <line x1="170" y1="70" x2="194" y2="60" stroke="#fca5a5" strokeWidth="1.8" />
                <text
                  x="182"
                  y="52"
                  textAnchor="middle"
                  fill="#f87171"
                  fontFamily="'Chakra Petch', sans-serif"
                  fontWeight="700"
                  fontSize="7.5"
                >
                  MENACE
                </text>
              </g>

              {/* Animated Brass Swipe Vector */}
              <g className="howto-swipe-motion">
                <path
                  d="M 134 72 Q 186 58 258 64"
                  fill="none"
                  stroke="url(#manualSwipeArc)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <polygon points="266,64 253,58 255,70" fill="#fff3c4" />
              </g>

              {/* Caption labels */}
              <text
                x="14"
                y="118"
                fill="#8fc478"
                fontFamily="'Chakra Petch', sans-serif"
                fontWeight="700"
                fontSize="8.5"
              >
                1. La horde monte seule
              </text>
              <text
                x="296"
                y="118"
                textAnchor="end"
                fill="#e8cb7d"
                fontFamily="'Chakra Petch', sans-serif"
                fontWeight="700"
                fontSize="8.5"
              >
                2. Glissez pour éjecter
              </text>
            </svg>
          </div>

          {/* 4 Core Rules — Clean Hairline Rows (Zero Nested Cards) */}
          <div className="divide-y divide-[#293124] text-xs">
            <div className="pb-2.5 space-y-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-arcade font-bold text-[#e8cb7d] text-[13px]">
                  Balayer menaces & égarés
                </h2>
                <span className="font-mono-num text-[10px] text-[#9aa392]">
                  Doigt · Souris · ←/→
                </span>
              </div>
              <p className="text-[#cfc8b4] leading-snug">
                Glissez directement sur les obstacles pour dégager la chaussée. Glissez aussi près
                des Zemmings poussés sur les bords pour les rabattre au centre.
              </p>
            </div>

            <div className="py-2.5 space-y-1">
              <h2 className="font-arcade font-bold text-[#f4eedc] text-[13px]">
                Connaître l’ennemi
              </h2>
              <ul className="space-y-1 text-[#cfc8b4] leading-snug">
                <li className="flex items-baseline justify-between gap-2">
                  <span>Tempêtes, fourgons & orages</span>
                  <span className="font-mono-num text-[11px] font-bold text-[#e8cb7d] shrink-0">
                    1 balayage
                  </span>
                </li>
                <li className="flex items-baseline justify-between gap-2">
                  <span>Barrages blindés</span>
                  <span className="font-mono-num text-[11px] font-bold text-[#f59e0b] shrink-0">
                    2 balayages
                  </span>
                </li>
                <li className="flex items-baseline justify-between gap-2">
                  <span>OVNI (sauve le Zemming capturé)</span>
                  <span className="font-mono-num text-[11px] font-bold text-[#8fc478] shrink-0">
                    1 balayage
                  </span>
                </li>
              </ul>
            </div>

            <div className="py-2.5 space-y-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-arcade font-bold text-[#f87171] text-[13px]">
                  Protéger la jauge SURVIE · FLOW
                </h2>
                <span className="font-mono-num text-[10px] text-[#f87171]">0% = Défaite</span>
              </div>
              <p className="text-[#cfc8b4] leading-snug">
                Chaque Zemming perdu ou menace laissée active sur la piste vide le{' '}
                <strong className="text-[#f4eedc]">FLOW</strong>. Gardez-le au-dessus de{' '}
                <span className="font-mono-num text-[#e8cb7d]">80%</span> avec un gros combo pour
                décrocher les 3 étoiles.
              </p>
            </div>

            <div className="pt-2.5 space-y-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-arcade font-bold text-[#8fc478] text-[13px]">
                  FEVER ×2 & Onde de Jupe
                </h2>
                <span className="font-mono-num text-[10px] text-[#9aa392]">Bouton ONDE / Espace</span>
              </div>
              <p className="text-[#cfc8b4] leading-snug">
                Le mode <strong className="text-[#8fc478]">FEVER ×2</strong> démarre seul à 100%.
                Quand <strong className="text-[#e8cb7d]">ONDE</strong> atteint 100%, déclenchez-la
                pour balayer instantanément tout l’écran !
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-3.5 py-3 border-t border-[#2e372a] bg-[#131811] flex items-center gap-2">
          {tutorialCompleted && (
            <button
              type="button"
              data-nav-item="true"
              onClick={() => {
                onResetTutorial();
                onClose();
              }}
              title="Réactiver les conseils guidés pendant la prochaine partie"
              className="arcade-btn mil-btn-steel h-10 px-2.5 font-arcade font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#e8cb7d]" aria-hidden="true" />
              Guidage
            </button>
          )}

          <button
            type="button"
            autoFocus
            data-nav-item="true"
            data-default-focus="true"
            onClick={onClose}
            className="arcade-btn mil-btn-primary flex-1 h-10 font-display text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-[#12150f]" aria-hidden="true" />
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
