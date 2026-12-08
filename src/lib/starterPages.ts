import type { ColoringPage } from '../types';

export const STARTER_PAGES: ColoringPage[] = [
  {
    id: 'starter-lotus-mandala',
    userId: 'starter',
    title: 'Lotus Rosette Mandala',
    category: 'Mandalas',
    complexity: 'medium',
    prompt: 'Symmetric 12-fold lotus blossom mandala with concentric scallop rings and corner botanical leaves.',
    createdAt: '2026-01-01T00:00:00.000Z',
    isStarter: true,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">
  <rect x="0" y="0" width="800" height="1000" fill="#FFFFFF" stroke="none" />
  <g stroke="#000000" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <defs>
      <g id="outer-petal">
        <path d="M 400 190 C 438 240, 444 295, 400 335 C 356 295, 362 240, 400 190 Z" fill="#FFFFFF" stroke="#000000" stroke-width="2.8" />
        <path d="M 400 218 C 418 250, 418 288, 400 322 C 382 288, 382 250, 400 218 Z" fill="#FFFFFF" stroke="#000000" stroke-width="2" />
        <line x1="400" y1="226" x2="400" y2="312" stroke="#000000" stroke-width="1.8" />
      </g>
      <g id="inner-petal">
        <path d="M 400 320 C 425 352, 425 390, 400 415 C 375 390, 375 352, 400 320 Z" fill="#FFFFFF" stroke="#000000" stroke-width="2.5" />
        <circle cx="400" cy="368" r="8" fill="#FFFFFF" stroke="#000000" stroke-width="2" />
      </g>
      <g id="scallop-arch">
        <path d="M 358 214 Q 400 162 442 214" fill="none" stroke="#000000" stroke-width="2.6" />
        <circle cx="400" cy="176" r="10" fill="#FFFFFF" stroke="#000000" stroke-width="2.2" />
      </g>
    </defs>

    <circle cx="400" cy="500" r="326" fill="#FFFFFF" stroke="#000000" stroke-width="3.4" />
    <circle cx="400" cy="500" r="306" fill="#FFFFFF" stroke="#000000" stroke-width="2.2" />

    <use href="#scallop-arch" transform="rotate(0 400 500)" />
    <use href="#scallop-arch" transform="rotate(30 400 500)" />
    <use href="#scallop-arch" transform="rotate(60 400 500)" />
    <use href="#scallop-arch" transform="rotate(90 400 500)" />
    <use href="#scallop-arch" transform="rotate(120 400 500)" />
    <use href="#scallop-arch" transform="rotate(150 400 500)" />
    <use href="#scallop-arch" transform="rotate(180 400 500)" />
    <use href="#scallop-arch" transform="rotate(210 400 500)" />
    <use href="#scallop-arch" transform="rotate(240 400 500)" />
    <use href="#scallop-arch" transform="rotate(270 400 500)" />
    <use href="#scallop-arch" transform="rotate(300 400 500)" />
    <use href="#scallop-arch" transform="rotate(330 400 500)" />

    <circle cx="400" cy="500" r="245" fill="#FFFFFF" stroke="#000000" stroke-width="2.8" />

    <use href="#outer-petal" transform="rotate(15 400 500)" />
    <use href="#outer-petal" transform="rotate(45 400 500)" />
    <use href="#outer-petal" transform="rotate(75 400 500)" />
    <use href="#outer-petal" transform="rotate(105 400 500)" />
    <use href="#outer-petal" transform="rotate(135 400 500)" />
    <use href="#outer-petal" transform="rotate(165 400 500)" />
    <use href="#outer-petal" transform="rotate(195 400 500)" />
    <use href="#outer-petal" transform="rotate(225 400 500)" />
    <use href="#outer-petal" transform="rotate(255 400 500)" />
    <use href="#outer-petal" transform="rotate(285 400 500)" />
    <use href="#outer-petal" transform="rotate(315 400 500)" />
    <use href="#outer-petal" transform="rotate(345 400 500)" />

    <circle cx="400" cy="500" r="172" fill="#FFFFFF" stroke="#000000" stroke-width="2.8" />

    <use href="#inner-petal" transform="rotate(0 400 500)" />
    <use href="#inner-petal" transform="rotate(30 400 500)" />
    <use href="#inner-petal" transform="rotate(60 400 500)" />
    <use href="#inner-petal" transform="rotate(90 400 500)" />
    <use href="#inner-petal" transform="rotate(120 400 500)" />
    <use href="#inner-petal" transform="rotate(150 400 500)" />
    <use href="#inner-petal" transform="rotate(180 400 500)" />
    <use href="#inner-petal" transform="rotate(210 400 500)" />
    <use href="#inner-petal" transform="rotate(240 400 500)" />
    <use href="#inner-petal" transform="rotate(270 400 500)" />
    <use href="#inner-petal" transform="rotate(300 400 500)" />
    <use href="#inner-petal" transform="rotate(330 400 500)" />

    <circle cx="400" cy="500" r="88" fill="#FFFFFF" stroke="#000000" stroke-width="2.8" />
    <circle cx="400" cy="500" r="64" fill="#FFFFFF" stroke="#000000" stroke-width="2.2" />
    <circle cx="400" cy="500" r="32" fill="#FFFFFF" stroke="#000000" stroke-width="2.6" />
    <circle cx="400" cy="500" r="12" fill="#FFFFFF" stroke="#000000" stroke-width="2.2" />

    <!-- Corner botanical flourishes -->
    <path d="M 85 170 C 85 110, 120 85, 175 85 C 145 125, 125 145, 85 170 Z" fill="#FFFFFF" stroke="#000000" stroke-width="2.5" />
    <path d="M 715 170 C 715 110, 680 85, 625 85 C 655 125, 675 145, 715 170 Z" fill="#FFFFFF" stroke="#000000" stroke-width="2.5" />
    <path d="M 85 830 C 85 890, 120 915, 175 915 C 145 875, 125 855, 85 830 Z" fill="#FFFFFF" stroke="#000000" stroke-width="2.5" />
    <path d="M 715 830 C 715 890, 680 915, 625 915 C 655 875, 675 855, 715 830 Z" fill="#FFFFFF" stroke="#000000" stroke-width="2.5" />
  </g>
</svg>`,
  },
];
