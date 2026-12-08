export type ColoringCategory =
  | 'Animals'
  | 'Cars'
  | 'Nature'
  | 'Fantasy'
  | 'Mandalas'
  | 'Dinosaurs';

export type ColoringComplexity = 'easy' | 'medium' | 'detailed';

export interface ColoringPage {
  id: string;
  userId: string;
  title: string;
  category: ColoringCategory;
  complexity: ColoringComplexity;
  prompt: string;
  svg: string;
  createdAt: string;
  isStarter?: boolean;
}

export interface ColoringBook {
  id: string;
  title: string;
  subtitle: string;
  paperSize: 'letter' | 'a4';
  includeCover: boolean;
  pageIds: string[];
  updatedAt?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export const CATEGORIES: ColoringCategory[] = [
  'Animals',
  'Cars',
  'Nature',
  'Fantasy',
  'Mandalas',
  'Dinosaurs',
];

export const COMPLEXITY_META: Record<
  ColoringComplexity,
  { label: string; summary: string; toolTip: string }
> = {
  easy: {
    label: 'Easy',
    summary: 'Bold outlines and large open spaces, ideal for markers and crayons.',
    toolTip: '4–5 pt strokes · spacious shapes',
  },
  medium: {
    label: 'Medium',
    summary: 'Balanced linework with layered scenes for pencils or fine markers.',
    toolTip: '2.5–3 pt strokes · classic density',
  },
  detailed: {
    label: 'Detailed',
    summary: 'Intricate fine-line patterns, textures, and filigree for deep focus.',
    toolTip: '1.5–2 pt strokes · fine line art',
  },
};

export const CATEGORY_STARTER_IDEAS: Record<ColoringCategory, string[]> = {
  Animals: [
    'Fox curled among woodland ferns',
    'Barn owl on a cherry blossom branch',
    'Sea turtle swimming above coral',
  ],
  Cars: [
    'Vintage coupe on a coastal road',
    'Retro camper van beside pine trees',
    'Rally car on a winding mountain pass',
  ],
  Nature: [
    'Botanical greenhouse with sunflowers',
    'Woodland mushroom cluster & butterflies',
    'Mountain lake with pines and clouds',
  ],
  Fantasy: [
    'Winged dragon guarding a hilltop castle',
    'Unicorn under a crescent moon',
    'Whimsical wizard treehouse library',
  ],
  Mandalas: [
    '12-fold lotus blossom mandala',
    'Celestial sun & moon radial mandala',
    'Botanical leaf & diamond rosette',
  ],
  Dinosaurs: [
    'T-Rex among giant prehistoric ferns',
    'Triceratops beside cycad palms',
    'Brachiosaurus reaching treetop leaves',
  ],
};
