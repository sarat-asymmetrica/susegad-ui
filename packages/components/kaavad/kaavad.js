// <sg-kaavad>: hinged storytelling cabinet with nested wooden doors swinging open
// sequentially to reveal inner wings and a central sanctum.
// Powered by packages/paper/hinge.core.js (kaavadState) and kaavad.core.js.

import { SgElement, defineComponent } from '../../core/component.js';
import { announce } from '../../core/announce.js';
import { clampLayer, handleKaavadKey, layerLabel, kaavadWingLayout, stepKaavad } from './kaavad.core.js';

let uid = 0;

function mkCrownMarkup(id) {
  return `
    <svg class="sg-kaavad-crown-art" viewBox="0 0 360 66" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8b3120"/>
          <stop offset="48%" stop-color="#692013"/>
          <stop offset="100%" stop-color="#431209"/>
        </linearGradient>
        <linearGradient id="${id}-teak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6f4124"/>
          <stop offset="55%" stop-color="#4d2a16"/>
          <stop offset="100%" stop-color="#2f180b"/>
        </linearGradient>
        <linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f5df9c"/>
          <stop offset="45%" stop-color="#d5a349"/>
          <stop offset="100%" stop-color="#8c611b"/>
        </linearGradient>
        <radialGradient id="${id}-sheen" cx="50%" cy="22%" r="60%">
          <stop offset="0%" stop-color="#ffe7b5" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#ffe7b5" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <!-- Apex lotus finial -->
      <path d="M180 4 C184 10, 189 15, 185 20 L175 20 C171 15, 176 10, 180 4 Z" fill="url(#${id}-gold)" stroke="#3e1409" stroke-width="1"/>
      <circle cx="180" cy="4.5" r="2.2" fill="#f7e3a4"/>
      <!-- Scalloped 9-lobed torana crest -->
      <path d="M22 50 Q26 38, 38 40 Q46 30, 62 34 Q78 24, 98 30 Q120 18, 146 24 Q162 12, 180 12 Q198 12, 214 24 Q240 18, 262 30 Q282 24, 298 34 Q314 30, 322 40 Q334 38, 338 50 Z"
            fill="url(#${id}-wood)" stroke="#381008" stroke-width="1.4"/>
      <path d="M22 50 Q26 38, 38 40 Q46 30, 62 34 Q78 24, 98 30 Q120 18, 146 24 Q162 12, 180 12 Q198 12, 214 24 Q240 18, 262 30 Q282 24, 298 34 Q314 30, 322 40 Q334 38, 338 50"
            fill="none" stroke="url(#${id}-gold)" stroke-width="1.3" opacity="0.88"/>
      <!-- Inner carved gold-leaf arch trim -->
      <path d="M36 48 Q46 37, 64 40 Q82 31, 102 36 Q124 25, 149 30 Q165 20, 180 20 Q195 20, 211 30 Q236 25, 258 36 Q278 31, 296 40 Q314 37, 324 48"
            fill="none" stroke="url(#${id}-gold)" stroke-width="0.95" opacity="0.72"/>
      <!-- Overhead museum light sheen -->
      <path d="M22 50 Q26 38, 38 40 Q46 30, 62 34 Q78 24, 98 30 Q120 18, 146 24 Q162 12, 180 12 Q198 12, 214 24 Q240 18, 262 30 Q282 24, 298 34 Q314 30, 322 40 Q334 38, 338 50 Z"
            fill="url(#${id}-sheen)"/>
      <!-- Central lotus medallion -->
      <g transform="translate(180 35)">
        <ellipse cx="0" cy="-7" rx="3.4" ry="7" fill="url(#${id}-gold)"/>
        <ellipse cx="-6.5" cy="-4.5" rx="3" ry="6.2" transform="rotate(-36 -6.5 -4.5)" fill="url(#${id}-gold)" opacity="0.9"/>
        <ellipse cx="6.5" cy="-4.5" rx="3" ry="6.2" transform="rotate(36 6.5 -4.5)" fill="url(#${id}-gold)" opacity="0.9"/>
        <ellipse cx="-11" cy="0" rx="2.5" ry="5.5" transform="rotate(-68 -11 0)" fill="url(#${id}-gold)" opacity="0.78"/>
        <ellipse cx="11" cy="0" rx="2.5" ry="5.5" transform="rotate(68 11 0)" fill="url(#${id}-gold)" opacity="0.78"/>
        <circle cx="0" cy="1" r="3.6" fill="#9c2c1b" stroke="url(#${id}-gold)" stroke-width="1.2"/>
        <circle cx="0" cy="1" r="1.4" fill="#f7e3a4"/>
      </g>
      <!-- Symmetrical carved scroll accents -->
      <path d="M132 39 C118 33, 108 38, 112 45 C115 48, 122 46, 120 42" fill="none" stroke="url(#${id}-gold)" stroke-width="1.15" stroke-linecap="round"/>
      <path d="M228 39 C242 33, 252 38, 248 45 C245 48, 238 46, 240 42" fill="none" stroke="url(#${id}-gold)" stroke-width="1.15" stroke-linecap="round"/>
      <circle cx="84" cy="40" r="2.1" fill="url(#${id}-gold)"/>
      <circle cx="276" cy="40" r="2.1" fill="url(#${id}-gold)"/>
      <!-- Tiered stepped wooden cornice mouldings -->
      <rect x="8" y="49" width="344" height="6" rx="1.5" fill="url(#${id}-teak)" stroke="#241108" stroke-width="0.9"/>
      <line x1="10" y1="50.2" x2="350" y2="50.2" stroke="url(#${id}-gold)" stroke-width="0.85" opacity="0.85"/>
      <rect x="2" y="55" width="356" height="6.5" rx="1.5" fill="url(#${id}-wood)" stroke="#2c0d07" stroke-width="1"/>
      <line x1="4" y1="56.5" x2="356" y2="56.5" stroke="#f2cf84" stroke-width="0.7" opacity="0.55"/>
      <rect x="0" y="61.5" width="360" height="4.5" rx="1" fill="#2f160b"/>
      <line x1="2" y1="62.2" x2="358" y2="62.2" stroke="url(#${id}-gold)" stroke-width="0.7" opacity="0.7"/>
    </svg>
  `;
}

function mkHingeSvg(id, size = 'large') {
  const isLarge = size === 'large';
  const w = isLarge ? 42 : 34;
  const h = isLarge ? 58 : 44;
  return `
    <svg class="sg-kaavad-hinge-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f4dc98"/>
          <stop offset="35%" stop-color="#c9993f"/>
          <stop offset="72%" stop-color="#8b6119"/>
          <stop offset="100%" stop-color="#4e330a"/>
        </linearGradient>
        <linearGradient id="${id}-barrel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#6c4911"/>
          <stop offset="38%" stop-color="#f2d58a"/>
          <stop offset="75%" stop-color="#9e7122"/>
          <stop offset="100%" stop-color="#452c08"/>
        </linearGradient>
      </defs>
      ${isLarge ? `
        <!-- Cast shadow -->
        <path d="M8 10 C18 4, 34 3, 39 14 C36 24, 34 29, 39 44 C34 55, 18 54, 8 48 Z" fill="rgba(18, 8, 4, 0.42)" transform="translate(1.8 2.2)"/>
        <!-- Butterfly brass wing -->
        <path d="M8 9 C18 3, 34 2, 38 14 C34 23, 33 29, 38 44 C34 56, 18 55, 8 49 Z" fill="url(#${id}-brass)" stroke="#3e2706" stroke-width="1"/>
        <path d="M11 13 C19 8, 30 7, 33 16 C30 24, 30 34, 33 42 C30 51, 19 50, 11 45" fill="none" stroke="#fbe6ad" stroke-width="0.7" opacity="0.55"/>
        <!-- Knuckle barrel -->
        <rect x="2" y="6" width="7.5" height="46" rx="3.2" fill="url(#${id}-barrel)" stroke="#3b2405" stroke-width="1"/>
        <line x1="2.5" y1="18" x2="9" y2="18" stroke="#3b2405" stroke-width="1"/>
        <line x1="2.5" y1="40" x2="9" y2="40" stroke="#3b2405" stroke-width="1"/>
        <!-- Forged brass rivets -->
        <circle cx="17" cy="17" r="2.7" fill="#593a0b"/><circle cx="16.7" cy="16.5" r="2" fill="#ebd086"/><circle cx="16.1" cy="15.8" r="0.75" fill="#fff7d4"/>
        <circle cx="30" cy="15" r="2.7" fill="#593a0b"/><circle cx="29.7" cy="14.5" r="2" fill="#ebd086"/><circle cx="29.1" cy="13.8" r="0.75" fill="#fff7d4"/>
        <circle cx="23" cy="29" r="2.7" fill="#593a0b"/><circle cx="22.7" cy="28.5" r="2" fill="#ebd086"/><circle cx="22.1" cy="27.8" r="0.75" fill="#fff7d4"/>
        <circle cx="17" cy="41" r="2.7" fill="#593a0b"/><circle cx="16.7" cy="40.5" r="2" fill="#ebd086"/><circle cx="16.1" cy="39.8" r="0.75" fill="#fff7d4"/>
        <circle cx="30" cy="43" r="2.7" fill="#593a0b"/><circle cx="29.7" cy="42.5" r="2" fill="#ebd086"/><circle cx="29.1" cy="41.8" r="0.75" fill="#fff7d4"/>
      ` : `
        <!-- Smaller antique brass hinge for layer 1 -->
        <path d="M7 9 C16 5, 28 7, 31 15 C28 21, 28 23, 31 29 C28 37, 16 39, 7 35 Z" fill="rgba(10, 14, 22, 0.45)" transform="translate(1.5 1.8)"/>
        <path d="M7 8 C16 4, 28 6, 31 14 C27 20, 27 24, 31 30 C28 38, 16 40, 7 36 Z" fill="url(#${id}-brass)" stroke="#382205" stroke-width="0.9"/>
        <rect x="2" y="6" width="6" height="32" rx="2.5" fill="url(#${id}-barrel)" stroke="#382205" stroke-width="0.9"/>
        <circle cx="15" cy="15" r="2.2" fill="#593a0b"/><circle cx="14.7" cy="14.6" r="1.6" fill="#ebd086"/>
        <circle cx="24" cy="22" r="2.2" fill="#593a0b"/><circle cx="23.7" cy="21.6" r="1.6" fill="#ebd086"/>
        <circle cx="15" cy="29" r="2.2" fill="#593a0b"/><circle cx="14.7" cy="28.6" r="1.6" fill="#ebd086"/>
      `}
    </svg>
  `;
}

function mkLatchSvg(id, layerIndex, side) {
  if (layerIndex === 1) {
    return `
      <svg class="sg-kaavad-latch-svg sg-kaavad-latch-small" viewBox="0 0 28 36" aria-hidden="true">
        <defs>
          <linearGradient id="${id}-lbrass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f2d68d"/>
            <stop offset="50%" stop-color="#bd8c34"/>
            <stop offset="100%" stop-color="#6b4810"/>
          </linearGradient>
        </defs>
        ${side === 'left'
          ? `<path d="M28 8 C18 8, 12 12, 12 18 C12 24, 18 28, 28 28 Z" fill="url(#${id}-lbrass)" stroke="#3e2706" stroke-width="1"/>
             <circle cx="20" cy="18" r="2" fill="#f7e3a4" stroke="#4f330a" stroke-width="0.8"/>`
          : `<path d="M0 8 C10 8, 16 12, 16 18 C16 24, 10 28, 0 28 Z" fill="url(#${id}-lbrass)" stroke="#3e2706" stroke-width="1"/>
             <circle cx="8" cy="18" r="3" fill="url(#${id}-lbrass)" stroke="#3e2706" stroke-width="0.9"/>`}
      </svg>
    `;
  }

  if (side === 'left') {
    return `
      <svg class="sg-kaavad-latch-svg sg-kaavad-latch-left" viewBox="0 0 42 74" aria-hidden="true">
        <defs>
          <linearGradient id="${id}-kbrass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f7e29f"/>
            <stop offset="40%" stop-color="#cf9e42"/>
            <stop offset="80%" stop-color="#8b611a"/>
            <stop offset="100%" stop-color="#4e3208"/>
          </linearGradient>
        </defs>
        <!-- Cast shadow on vermilion wood -->
        <path d="M40 12 C26 10, 16 18, 12 28 C8 35, 8 39, 12 46 C16 56, 26 64, 40 62 Z" fill="rgba(22, 8, 4, 0.45)" transform="translate(2 2.5)"/>
        <!-- Lotus half-backplate -->
        <path d="M41 11 C27 9, 17 17, 13 27 C9 34, 9 40, 13 47 C17 57, 27 65, 41 63 Z" fill="url(#${id}-kbrass)" stroke="#3a2305" stroke-width="1.1"/>
        <path d="M39 16 C29 16, 21 23, 18 32" fill="none" stroke="#fbe6ad" stroke-width="0.8" opacity="0.55"/>
        <!-- Rivets -->
        <circle cx="26" cy="21" r="2.3" fill="#4f3309"/><circle cx="25.7" cy="20.6" r="1.7" fill="#f0d589"/>
        <circle cx="26" cy="53" r="2.3" fill="#4f3309"/><circle cx="25.7" cy="52.6" r="1.7" fill="#f0d589"/>
        <!-- Staple eye -->
        <rect x="33" y="31" width="8" height="12" rx="4" fill="url(#${id}-kbrass)" stroke="#3a2305" stroke-width="1"/>
      </svg>
    `;
  }

  // Right leaf carries the hinged hasp & suspended drop-ring (bridges seam when closed)
  return `
    <svg class="sg-kaavad-latch-svg sg-kaavad-latch-right" viewBox="0 0 64 88" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-rbrass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f8e5a7"/>
          <stop offset="42%" stop-color="#cf9e41"/>
          <stop offset="82%" stop-color="#875d17"/>
          <stop offset="100%" stop-color="#4b3008"/>
        </linearGradient>
      </defs>
      <!-- Shadow under plate and ring -->
      <path d="M18 11 C32 9, 42 17, 46 27 C50 34, 50 40, 46 47 C42 57, 32 65, 18 63 Z" fill="rgba(22, 8, 4, 0.45)" transform="translate(2 2.5)"/>
      <circle cx="18" cy="56" r="14.5" fill="none" stroke="rgba(18, 7, 3, 0.45)" stroke-width="4.5" transform="translate(2 3)"/>
      <!-- Backplate -->
      <path d="M18 11 C32 9, 42 17, 46 27 C50 34, 50 40, 46 47 C42 57, 32 65, 18 63 Z" fill="url(#${id}-rbrass)" stroke="#3a2305" stroke-width="1.1"/>
      <circle cx="33" cy="21" r="2.3" fill="#4f3309"/><circle cx="32.7" cy="20.6" r="1.7" fill="#f0d589"/>
      <circle cx="33" cy="53" r="2.3" fill="#4f3309"/><circle cx="32.7" cy="52.6" r="1.7" fill="#f0d589"/>
      <!-- Articulated hasp bar spanning the center seam -->
      <path d="M10 30 L32 30 C35 30, 36 33, 36 37 C36 41, 35 44, 32 44 L10 44 C7 44, 5 41, 5 37 C5 33, 7 30, 10 30 Z" fill="url(#${id}-rbrass)" stroke="#3a2305" stroke-width="1.1"/>
      <!-- Chased lotus rosette boss -->
      <circle cx="18" cy="37" r="7.5" fill="url(#${id}-rbrass)" stroke="#3a2305" stroke-width="1"/>
      <circle cx="18" cy="37" r="3.4" fill="#a2311d" stroke="#f7e29f" stroke-width="0.9"/>
      <!-- Suspended brass drop-ring (kunda) -->
      <circle cx="18" cy="56" r="14" fill="none" stroke="#3a2305" stroke-width="5.2"/>
      <circle cx="18" cy="56" r="14" fill="none" stroke="url(#${id}-rbrass)" stroke-width="3.4"/>
      <path d="M8 50 A14 14 0 0 1 28 50" fill="none" stroke="#fff4cc" stroke-width="1" opacity="0.7"/>
      <!-- Boss collar holding ring -->
      <rect x="14.5" y="39" width="7" height="6" rx="2" fill="url(#${id}-rbrass)" stroke="#3a2305" stroke-width="0.9"/>
    </svg>
  `;
}

function mkOuterDoorMarkup(id, layerIndex, side) {
  const isOuter = layerIndex === 0;
  const leafId = `${id}-l${layerIndex}-${side}`;
  const flip = side === 'right' ? 'transform="translate(180 0) scale(-1 1)"' : '';

  if (isOuter) {
    return `
      <svg class="sg-kaavad-door-art" viewBox="0 0 180 400" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="${leafId}-lacquer" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#a83b24"/>
            <stop offset="48%" stop-color="#872817"/>
            <stop offset="100%" stop-color="#5e180c"/>
          </linearGradient>
          <linearGradient id="${leafId}-panel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#96311d"/>
            <stop offset="50%" stop-color="#7c2313"/>
            <stop offset="100%" stop-color="#5d170b"/>
          </linearGradient>
          <linearGradient id="${leafId}-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f2d68d"/>
            <stop offset="50%" stop-color="#d49e42"/>
            <stop offset="100%" stop-color="#9b6b1d"/>
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="180" height="400" fill="url(#${leafId}-lacquer)"/>
        <!-- Subtle vertical hand-rubbed wood grain -->
        <g stroke="#3d0e06" stroke-width="0.8" opacity="0.22" fill="none">
          <path d="M18 0 Q21 120, 17 240 T19 400"/>
          <path d="M38 0 Q35 150, 39 280 T37 400"/>
          <path d="M68 0 Q72 130, 67 260 T70 400"/>
          <path d="M106 0 Q103 140, 108 270 T105 400"/>
          <path d="M138 0 Q142 120, 137 250 T140 400"/>
          <path d="M162 0 Q159 150, 163 290 T161 400"/>
        </g>
        <!-- Outer carved wooden stiles & rails -->
        <rect x="5" y="5" width="170" height="390" fill="none" stroke="#421008" stroke-width="2.5"/>
        <rect x="9" y="9" width="162" height="382" fill="none" stroke="#f0cd82" stroke-width="0.9" opacity="0.45"/>
        <!-- Recessed inner timber panel bevel -->
        <rect x="18" y="20" width="144" height="360" rx="3" fill="url(#${leafId}-panel)" stroke="#3e0f07" stroke-width="2"/>
        <rect x="20" y="22" width="140" height="356" rx="2" fill="none" stroke="#f6d894" stroke-width="0.9" opacity="0.32"/>
        <!-- Double ochre-gold decorative framing rule -->
        <rect x="25" y="27" width="130" height="346" rx="2" fill="none" stroke="url(#${leafId}-gold)" stroke-width="1.35" opacity="0.9"/>
        <rect x="29" y="31" width="122" height="338" rx="1.5" fill="none" stroke="url(#${leafId}-gold)" stroke-width="0.75" opacity="0.68"/>
        <!-- Hand-painted ochre/gold corner lotus spandrels -->
        <g fill="url(#${leafId}-gold)" opacity="0.86">
          <path d="M29 31 C39 31, 46 37, 46 49 C37 46, 32 40, 29 31 Z"/>
          <path d="M151 31 C141 31, 134 37, 134 49 C143 46, 148 40, 151 31 Z"/>
          <path d="M29 369 C39 369, 46 363, 46 351 C37 354, 32 360, 29 369 Z"/>
          <path d="M151 369 C141 369, 134 363, 134 351 C143 354, 148 360, 151 369 Z"/>
        </g>
        <!-- Decorative scalloped cusped arch niche inside the panel -->
        <path d="M40 350 L40 120 Q40 100, 54 92 Q62 76, 76 74 Q83 60, 90 56 Q97 60, 104 74 Q118 76, 126 92 Q140 100, 140 120 L140 350 Z"
              fill="#6a1b0e" fill-opacity="0.46" stroke="url(#${leafId}-gold)" stroke-width="1.5"/>
        <path d="M45 345 L45 123 Q45 106, 58 98 Q66 84, 78 81 Q84 70, 90 66 Q96 70, 102 81 Q114 84, 122 98 Q135 106, 135 123 L135 345 Z"
              fill="none" stroke="url(#${leafId}-gold)" stroke-width="0.75" opacity="0.72"/>
        <!-- Hand-painted floral vine & lotus center motif inside the arch -->
        <g transform="translate(90 202)" stroke="url(#${leafId}-gold)" fill="none" opacity="0.88">
          <circle cx="0" cy="0" r="24" stroke-width="1.1"/>
          <circle cx="0" cy="0" r="17" stroke-width="0.75" stroke-dasharray="2.5 2.5"/>
          <path d="M0 -16 C5 -9, 5 -4, 0 0 C-5 -4, -5 -9, 0 -16 Z" fill="url(#${leafId}-gold)" stroke="none"/>
          <path d="M0 16 C5 9, 5 4, 0 0 C-5 4, -5 9, 0 16 Z" fill="url(#${leafId}-gold)" stroke="none"/>
          <path d="M-16 0 C-9 -5, -4 -5, 0 0 C-4 5, -9 5, -16 0 Z" fill="url(#${leafId}-gold)" stroke="none"/>
          <path d="M16 0 C9 -5, 4 -5, 0 0 C4 5, 9 5, 16 0 Z" fill="url(#${leafId}-gold)" stroke="none"/>
          <circle cx="0" cy="0" r="3.4" fill="#f7e2a4" stroke="#53160a" stroke-width="1"/>
          <path d="M0 -30 L0 -84 M0 30 L0 88" stroke-width="0.9" opacity="0.7"/>
          <path d="M0 -54 C-10 -60, -14 -68, -6 -72 C-2 -74, 0 -64, 0 -54 Z" fill="url(#${leafId}-gold)" stroke="none" opacity="0.8"/>
          <path d="M0 -54 C10 -60, 14 -68, 6 -72 C2 -74, 0 -64, 0 -54 Z" fill="url(#${leafId}-gold)" stroke="none" opacity="0.8"/>
          <path d="M0 56 C-10 62, -14 70, -6 74 C-2 76, 0 66, 0 56 Z" fill="url(#${leafId}-gold)" stroke="none" opacity="0.8"/>
          <path d="M0 56 C10 62, 14 70, 6 74 C2 76, 0 66, 0 56 Z" fill="url(#${leafId}-gold)" stroke="none" opacity="0.8"/>
        </g>
        <!-- Warm lacquer sheen along inner bevel -->
        <g ${flip}>
          <rect x="0" y="0" width="10" height="400" fill="#2d0904" opacity="0.28"/>
        </g>
      </svg>
      <div class="sg-kaavad-hinge sg-kaavad-hinge-top" aria-hidden="true">${mkHingeSvg(`${leafId}-ht`, 'large')}</div>
      <div class="sg-kaavad-hinge sg-kaavad-hinge-bottom" aria-hidden="true">${mkHingeSvg(`${leafId}-hb`, 'large')}</div>
      <div class="sg-kaavad-latch" aria-hidden="true">${mkLatchSvg(`${leafId}-lt`, 0, side)}</div>
    `;
  }

  // Layer 1: Deep Goan indigo-peacock lacquer with gold-leaf medallion inlays
  return `
    <svg class="sg-kaavad-door-art" viewBox="0 0 180 400" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="${leafId}-indigo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#27536a"/>
          <stop offset="50%" stop-color="#1b3c4e"/>
          <stop offset="100%" stop-color="#102532"/>
        </linearGradient>
        <linearGradient id="${leafId}-ipanel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#21495d"/>
          <stop offset="55%" stop-color="#173546"/>
          <stop offset="100%" stop-color="#0f2330"/>
        </linearGradient>
        <linearGradient id="${leafId}-igold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f6e0a2"/>
          <stop offset="50%" stop-color="#d29f46"/>
          <stop offset="100%" stop-color="#8c631c"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="180" height="400" fill="url(#${leafId}-indigo)"/>
      <g stroke="#09151d" stroke-width="0.75" opacity="0.24" fill="none">
        <path d="M24 0 Q28 130, 23 260 T25 400"/>
        <path d="M62 0 Q59 140, 64 270 T61 400"/>
        <path d="M118 0 Q122 120, 117 250 T120 400"/>
        <path d="M154 0 Q151 150, 155 290 T153 400"/>
      </g>
      <rect x="5" y="5" width="170" height="390" fill="none" stroke="#0c1c26" stroke-width="2.2"/>
      <rect x="16" y="18" width="148" height="364" rx="2.5" fill="url(#${leafId}-ipanel)" stroke="#0d1f2a" stroke-width="1.8"/>
      <rect x="22" y="24" width="136" height="352" rx="1.5" fill="none" stroke="url(#${leafId}-igold)" stroke-width="1.2" opacity="0.88"/>
      <rect x="27" y="29" width="126" height="342" rx="1" fill="none" stroke="url(#${leafId}-igold)" stroke-width="0.7" stroke-dasharray="3 2" opacity="0.65"/>
      <!-- Corner botanical trefoils -->
      <g fill="url(#${leafId}-igold)" opacity="0.82">
        <circle cx="34" cy="36" r="3"/><circle cx="146" cy="36" r="3"/>
        <circle cx="34" cy="364" r="3"/><circle cx="146" cy="364" r="3"/>
        <path d="M27 45 Q38 42, 43 29" fill="none" stroke="url(#${leafId}-igold)" stroke-width="1"/>
        <path d="M153 45 Q142 42, 137 29" fill="none" stroke="url(#${leafId}-igold)" stroke-width="1"/>
        <path d="M27 355 Q38 358, 43 371" fill="none" stroke="url(#${leafId}-igold)" stroke-width="1"/>
        <path d="M153 355 Q142 358, 137 371" fill="none" stroke="url(#${leafId}-igold)" stroke-width="1"/>
      </g>
      <!-- Upper & lower gold-leaf geometric diamond cartouches -->
      <g stroke="url(#${leafId}-igold)" fill="none" opacity="0.85">
        <polygon points="90,56 112,86 90,116 68,86" stroke-width="1.15" fill="#102735" fill-opacity="0.45"/>
        <circle cx="90" cy="86" r="5" fill="url(#${leafId}-igold)"/>
        <polygon points="90,284 112,314 90,344 68,314" stroke-width="1.15" fill="#102735" fill-opacity="0.45"/>
        <circle cx="90" cy="314" r="5" fill="url(#${leafId}-igold)"/>
        <!-- Central Goan-Rajasthani 8-petal botanical medallion -->
        <circle cx="90" cy="200" r="32" stroke-width="1.3"/>
        <circle cx="90" cy="200" r="24" stroke-width="0.75" stroke-dasharray="2 2"/>
        <polygon points="90,162 104,186 128,200 104,214 90,238 76,214 52,200 76,186" stroke-width="1.1" fill="#143242" fill-opacity="0.5"/>
        <circle cx="90" cy="200" r="10" fill="url(#${leafId}-igold)" opacity="0.9"/>
        <circle cx="90" cy="200" r="4.2" fill="#1a3a4c" stroke="#f7e2a4" stroke-width="0.9"/>
        <!-- Connecting gold-leaf stem -->
        <line x1="90" y1="116" x2="90" y2="162" stroke-width="0.9" opacity="0.7"/>
        <line x1="90" y1="238" x2="90" y2="284" stroke-width="0.9" opacity="0.7"/>
      </g>
    </svg>
    <div class="sg-kaavad-hinge sg-kaavad-hinge-top" aria-hidden="true">${mkHingeSvg(`${leafId}-ht`, 'small')}</div>
    <div class="sg-kaavad-hinge sg-kaavad-hinge-bottom" aria-hidden="true">${mkHingeSvg(`${leafId}-hb`, 'small')}</div>
    <div class="sg-kaavad-latch" aria-hidden="true">${mkLatchSvg(`${leafId}-lt`, 1, side)}</div>
  `;
}

function mkWingFrameMarkup(id) {
  return `
    <svg class="sg-kaavad-wing-frame" viewBox="0 0 180 400" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-wg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#c99335"/>
          <stop offset="100%" stop-color="#8b5f18"/>
        </linearGradient>
      </defs>
      <!-- Fine double vermilion-and-gold hand-painted border -->
      <rect x="7" y="7" width="166" height="386" rx="2" fill="none" stroke="#9e2f1c" stroke-width="1.35" opacity="0.78"/>
      <rect x="11" y="11" width="158" height="378" rx="1.5" fill="none" stroke="url(#${id}-wg)" stroke-width="0.9" opacity="0.82"/>
      <!-- Top cusped arch garland -->
      <path d="M11 40 Q26 37, 36 27 Q54 27, 68 18 Q80 18, 90 12 Q100 18, 112 18 Q126 27, 144 27 Q154 37, 169 40"
            fill="none" stroke="#9e2f1c" stroke-width="1.15" opacity="0.72"/>
      <circle cx="90" cy="17.5" r="2.3" fill="#c79236"/>
      <!-- Subtle corner lotus flourishes & lower tailpiece -->
      <path d="M11 372 Q22 372, 26 389" fill="none" stroke="#9e2f1c" stroke-width="1" opacity="0.65"/>
      <path d="M169 372 Q158 372, 154 389" fill="none" stroke="#9e2f1c" stroke-width="1" opacity="0.65"/>
      <circle cx="17" cy="383" r="1.8" fill="#c79236"/>
      <circle cx="163" cy="383" r="1.8" fill="#c79236"/>
      <g transform="translate(90 342)" opacity="0.72">
        <line x1="-42" y1="0" x2="-12" y2="0" stroke="url(#${id}-wg)" stroke-width="0.8"/>
        <line x1="12" y1="0" x2="42" y2="0" stroke="url(#${id}-wg)" stroke-width="0.8"/>
        <path d="M0 -8 C3 -3, 3 -1, 0 0 C-3 -1, -3 -3, 0 -8 Z" fill="#9e2f1c"/>
        <path d="M0 8 C3 3, 3 1, 0 0 C-3 1, -3 3, 0 8 Z" fill="#9e2f1c"/>
        <path d="M-8 0 C-3 -2.5, -1 -2.5, 0 0 C-1 2.5, -3 2.5, -8 0 Z" fill="url(#${id}-wg)"/>
        <path d="M8 0 C3 -2.5, 1 -2.5, 0 0 C1 2.5, 3 2.5, 8 0 Z" fill="url(#${id}-wg)"/>
        <circle cx="0" cy="0" r="1.8" fill="#c79236"/>
      </g>
    </svg>
  `;
}

function mkSanctumArchMarkup(id) {
  return `
    <svg class="sg-kaavad-arch-svg" viewBox="0 0 340 420" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-awood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#4e190f"/>
          <stop offset="16%" stop-color="#752819"/>
          <stop offset="50%" stop-color="#5d1d11"/>
          <stop offset="84%" stop-color="#752819"/>
          <stop offset="100%" stop-color="#43130a"/>
        </linearGradient>
        <linearGradient id="${id}-agold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f6e09e"/>
          <stop offset="50%" stop-color="#cf9b3e"/>
          <stop offset="100%" stop-color="#8b5f19"/>
        </linearGradient>
      </defs>
      <!-- Carved spandrel arch frame leaving central niche clear -->
      <path d="M0 0 H340 V420 H322 V92 Q322 68, 294 58 Q278 38, 248 36 Q226 18, 196 22 Q180 8, 170 8 Q160 8, 144 22 Q114 18, 92 36 Q62 38, 46 58 Q18 68, 18 92 V420 H0 Z"
            fill="url(#${id}-awood)" stroke="#2e0c06" stroke-width="1.4"/>
      <!-- Gold-leaf cusped inner trim -->
      <path d="M18 416 V92 Q18 68, 46 58 Q62 38, 92 36 Q114 18, 144 22 Q160 8, 170 8 Q180 8, 196 22 Q226 18, 248 36 Q278 38, 294 58 Q322 68, 322 92 V416"
            fill="none" stroke="url(#${id}-agold)" stroke-width="1.8" opacity="0.88"/>
      <path d="M23 416 V95 Q23 73, 49 63 Q65 44, 94 42 Q115 24, 145 28 Q160 15, 170 15 Q180 15, 195 28 Q225 24, 246 42 Q275 44, 291 63 Q317 73, 317 95 V416"
            fill="none" stroke="url(#${id}-agold)" stroke-width="0.75" opacity="0.6"/>
      <!-- Apex lotus keystone -->
      <circle cx="170" cy="14" r="4" fill="url(#${id}-agold)" stroke="#3e1209" stroke-width="0.9"/>
      <circle cx="170" cy="14" r="1.5" fill="#9a2b18"/>
    </svg>
  `;
}

export class SgKaavad extends SgElement {
  static observedAttributes = ['register', 'progress', 'layers', 'label'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #id = `sgk-${++uid}`;
  #built = false;
  #layers = 2;
  #progress = 0;
  #animProgress = 0;
  #vel = 0;
  #raf = 0;
  #lastTs = 0;
  #stage = null;
  #doorPairs = [];
  #sanctum = null;
  #btnPrev = null;
  #btnNext = null;
  #btnAll = null;
  #range = null;
  #status = null;

  get progress() { return this.#progress; }
  set progress(v) {
    const next = clampLayer(v, this.#layers);
    if (Math.abs(next - this.#progress) < 1e-4) return;
    this.#progress = next;
    this.setAttribute('progress', String(next));
    this.#sync();
  }

  state() {
    return {
      register: this.register,
      motion: this.motion,
      progress: this.#progress,
      layers: this.#layers,
    };
  }

  syncView() {
    this.#renderFrame();
  }

  connected() {
    if (!this.#built) this.#build();
    const init = this.hasAttribute('progress') ? Number(this.getAttribute('progress')) : this.#layers;
    this.#progress = clampLayer(init, this.#layers);
    this.#animProgress = this.#progress;
    this.#vel = 0;
    this.#renderFrame();
  }

  disconnected() {
    if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = 0; }
    delete this.dataset.springing;
  }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (old === now || !this.#built) return;
    if (name === 'progress') {
      const next = clampLayer(now ?? 0, this.#layers);
      if (Math.abs(next - this.#progress) < 1e-4) return;
      this.#progress = next;
    }
    if (name === 'label') this.setAttribute('aria-label', now || 'Kaavad hinged cabinet');
    this.#sync();
  }

  #build() {
    this.#built = true;
    const outerL = this.querySelector('[data-door="outer-left"]');
    const outerR = this.querySelector('[data-door="outer-right"]');
    const innerL = this.querySelector('[data-door="inner-left"]');
    const innerR = this.querySelector('[data-door="inner-right"]');
    const sanctum = this.querySelector('[data-sanctum]');
    this.#layers = (innerL || innerR) ? 2 : 1;

    this.setAttribute('role', 'region');
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute('aria-label', this.getAttribute('label') || 'Kaavad hinged cabinet');
    }

    this.addEventListener('sg-skin', () => this.#sync());

    const stage = document.createElement('div');
    stage.className = 'sg-kaavad-stage';
    stage.tabIndex = 0;
    stage.setAttribute('aria-roledescription', 'hinged storytelling cabinet');
    stage.addEventListener('keydown', e => {
      const next = handleKaavadKey(e.key, { step: this.#progress, layers: this.#layers });
      if (next === null) return;
      e.preventDefault();
      this.#setStep(next, true);
    });

    const cabinet = document.createElement('div');
    cabinet.className = 'sg-kaavad-cabinet';

    const crown = document.createElement('div');
    crown.className = 'sg-kaavad-crown';
    crown.setAttribute('aria-hidden', 'true');
    crown.innerHTML = mkCrownMarkup(this.#id);

    const body = document.createElement('div');
    body.className = 'sg-kaavad-body';

    const sWrap = document.createElement('div');
    sWrap.className = 'sg-kaavad-sanctum';
    const arch = document.createElement('div');
    arch.className = 'sg-kaavad-arch';
    arch.setAttribute('aria-hidden', 'true');
    arch.innerHTML = mkSanctumArchMarkup(this.#id);
    sWrap.append(arch);
    if (sanctum) sWrap.append(sanctum);
    body.append(sWrap);
    this.#sanctum = sWrap;

    const mkDoorPair = (layerIndex, leftEl, rightEl) => {
      const wrap = document.createElement('div');
      wrap.className = `sg-kaavad-pair sg-kaavad-layer-${layerIndex}`;
      const mkLeaf = (side, authored) => {
        const leaf = document.createElement('div');
        leaf.className = `sg-kaavad-leaf sg-kaavad-${side}`;

        const outer = document.createElement('div');
        outer.className = 'sg-kaavad-face sg-kaavad-outer';
        outer.setAttribute('aria-hidden', 'true');
        outer.innerHTML = mkOuterDoorMarkup(this.#id, layerIndex, side);

        const inner = document.createElement('div');
        inner.className = 'sg-kaavad-face sg-kaavad-inner';
        const frame = document.createElement('div');
        frame.className = 'sg-kaavad-wing-frame-wrap';
        frame.setAttribute('aria-hidden', 'true');
        frame.innerHTML = mkWingFrameMarkup(`${this.#id}-w${layerIndex}${side}`);
        inner.append(frame);
        if (authored) inner.append(authored);

        leaf.append(outer, inner);
        leaf.addEventListener('click', () => {
          if (this.dataset.mode === 'flat') return;
          const target = this.#progress < layerIndex + 0.5 ? layerIndex + 1 : layerIndex;
          this.#setStep(target, true);
        });
        return leaf;
      };
      const left = mkLeaf('left', leftEl);
      const right = mkLeaf('right', rightEl);
      wrap.append(left, right);
      body.append(wrap);
      return { layerIndex, wrap, left, right };
    };

    // Inner doors mount deeper (behind outer doors)
    if (this.#layers === 2) {
      this.#doorPairs[1] = mkDoorPair(1, innerL, innerR);
    }
    this.#doorPairs[0] = mkDoorPair(0, outerL, outerR);

    const plinth = document.createElement('div');
    plinth.className = 'sg-kaavad-plinth';
    plinth.setAttribute('aria-hidden', 'true');
    plinth.innerHTML = `
      <div class="sg-kaavad-plinth-tier sg-kaavad-plinth-upper"></div>
      <div class="sg-kaavad-plinth-tier sg-kaavad-plinth-lower"></div>
      <div class="sg-kaavad-plinth-feet"><span></span><span></span></div>
      <div class="sg-kaavad-table-shadow"></div>
    `;

    cabinet.append(crown, body, plinth);
    stage.append(cabinet);
    this.#stage = stage;

    // Native controls bar
    const nav = document.createElement('div');
    nav.className = 'sg-kaavad-controls';
    const mkBtn = (cls, text, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = text;
      b.addEventListener('click', fn);
      return b;
    };
    this.#btnPrev = mkBtn('sg-kaavad-btn', 'Close a layer', () => this.#setStep(Math.max(0, Math.floor(this.#progress - 0.01)), true));
    this.#range = document.createElement('input');
    this.#range.type = 'range';
    this.#range.className = 'sg-kaavad-range';
    this.#range.min = '0';
    this.#range.max = String(this.#layers);
    this.#range.step = '0.02';
    this.#range.setAttribute('aria-label', 'Cabinet openness');
    this.#range.addEventListener('input', () => {
      this.#progress = clampLayer(this.#range.value, this.#layers);
      this.#animProgress = this.#progress;
      this.#vel = 0;
      this.setAttribute('progress', String(this.#progress));
      this.#renderFrame();
    });
    this.#btnNext = mkBtn('sg-kaavad-btn', 'Open a layer', () => this.#setStep(Math.min(this.#layers, Math.ceil(this.#progress + 0.01)), true));
    this.#btnAll = mkBtn('sg-kaavad-btn', 'Close cabinet', () => this.#setStep(this.#progress > 0.5 ? 0 : this.#layers, true));
    this.#status = document.createElement('span');
    this.#status.className = 'sg-kaavad-status';
    this.#status.setAttribute('aria-live', 'polite');

    nav.append(this.#btnPrev, this.#range, this.#btnNext, this.#btnAll, this.#status);
    this.append(stage, nav);
  }

  #setStep(next, speak = false) {
    const val = clampLayer(next, this.#layers);
    const changed = Math.abs(val - this.#progress) > 1e-4;
    this.#progress = val;
    this.setAttribute('progress', String(val));
    this.#sync();
    if (changed) {
      this.emit('sg-kaavad-change', { progress: val, layers: this.#layers });
      if (speak) announce(layerLabel(val, this.#layers), { from: this });
    }
  }

  #tick = now => {
    this.#raf = 0;
    const still = this.motion === 'still' || this.register === 'quiet';
    if (!this.isConnected || still) {
      this.#animProgress = this.#progress;
      this.#vel = 0;
      delete this.dataset.springing;
      this.#renderFrame();
      return;
    }
    const dt = Math.min(0.1, Math.max(0, (now - this.#lastTs) / 1000));
    this.#lastTs = now;
    const next = stepKaavad(
      { value: this.#animProgress, velocity: this.#vel },
      this.#progress,
      dt,
      { layers: this.#layers, register: this.register, still },
    );
    this.#animProgress = next.value;
    this.#vel = next.velocity;
    this.#renderFrame();
    if (!next.settled) {
      this.dataset.springing = 'true';
      this.#raf = requestAnimationFrame(this.#tick);
    } else {
      delete this.dataset.springing;
    }
  };

  #sync() {
    if (!this.#built) return;
    const still = this.motion === 'still' || this.register === 'quiet';
    if (still || typeof requestAnimationFrame !== 'function') {
      if (this.#raf) { cancelAnimationFrame(this.#raf); this.#raf = 0; }
      this.#animProgress = this.#progress;
      this.#vel = 0;
      delete this.dataset.springing;
      this.#renderFrame();
      return;
    }
    this.#renderFrame();
    if (Math.abs(this.#progress - this.#animProgress) > 1e-3 || Math.abs(this.#vel) > 4e-3) {
      this.dataset.springing = 'true';
      if (!this.#raf) {
        this.#lastTs = performance.now();
        this.#raf = requestAnimationFrame(this.#tick);
      }
    }
  }

  #renderFrame() {
    if (!this.#built) return;
    const reg = this.register;
    const still = this.motion === 'still' || reg === 'quiet';
    const visP = still ? this.#progress : this.#animProgress;
    const layout = kaavadWingLayout({
      layers: this.#layers,
      progress: visP,
      register: reg,
      still,
    });

    this.dataset.mode = layout.mode;
    this.dataset.progress = this.#progress.toFixed(2);

    for (const leaf of layout.leaves) {
      const ui = this.#doorPairs[leaf.layer];
      if (!ui) continue;
      if (still) {
        ui.left.style.setProperty('--sg-leaf-tx', '0%');
        ui.left.style.setProperty('--sg-leaf-tz', '0px');
        ui.left.style.setProperty('--sg-leaf-deg', '0deg');
        ui.right.style.setProperty('--sg-leaf-tx', '0%');
        ui.right.style.setProperty('--sg-leaf-tz', '0px');
        ui.right.style.setProperty('--sg-leaf-deg', '0deg');
      } else {
        const tz = `calc(${leaf.tzBasePx}px + var(--sg-kaavad-leaf, 10rem) * ${leaf.tzLeafFactor.toFixed(4)})`;
        ui.left.style.setProperty('--sg-leaf-tx', `${leaf.leftTxPct.toFixed(3)}%`);
        ui.left.style.setProperty('--sg-leaf-tz', tz);
        ui.left.style.setProperty('--sg-leaf-deg', `${leaf.leftDeg.toFixed(2)}deg`);
        ui.right.style.setProperty('--sg-leaf-tx', `${leaf.rightTxPct.toFixed(3)}%`);
        ui.right.style.setProperty('--sg-leaf-tz', tz);
        ui.right.style.setProperty('--sg-leaf-deg', `${leaf.rightDeg.toFixed(2)}deg`);
      }
      ui.wrap.style.setProperty('--sg-kaavad-shade', leaf.shade.toFixed(3));
      ui.wrap.style.setProperty('--sg-kaavad-shadow', leaf.castShadow.toFixed(3));
      ui.wrap.dataset.open = leaf.open > 0.4 ? 'true' : 'false';
    }

    if (this.#sanctum) {
      this.#sanctum.style.setProperty('--sg-kaavad-sanctum', layout.state.sanctum.reveal.toFixed(3));
    }
    if (this.#range) this.#range.value = String(this.#progress);
    if (this.#btnPrev) this.#btnPrev.disabled = this.#progress <= 0.01;
    if (this.#btnNext) this.#btnNext.disabled = this.#progress >= this.#layers - 0.01;
    if (this.#btnAll) this.#btnAll.textContent = this.#progress > 0.5 ? 'Close cabinet' : 'Open all doors';
    if (this.#status) this.#status.textContent = layerLabel(this.#progress, this.#layers);
  }
}

defineComponent('sg-kaavad', SgKaavad);
