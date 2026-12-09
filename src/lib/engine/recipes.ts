import type {
  AdjustState,
  ArtState,
  BeautyState,
  EditState,
  HairState,
  MakeupState,
  RelightState,
  ReshapeState,
} from './types';

export const RECIPES_STORAGE_KEY = 'me-anh-recipes-v1';

export interface RecipeStack {
  adjustments?: Partial<AdjustState>;
  filterId?: string | null;
  filterStrength?: number;
  beauty?: Partial<BeautyState>;
  reshape?: Partial<ReshapeState>;
  makeup?: Partial<MakeupState>;
  /** VÒNG 21 (D17) — relight/art/hair theo ref presets/recipes.ts.
   * V13 đã bỏ vì lúc đó Mê Ảnh chưa có 3 state này; giờ V14/V8 đã có
   * nên bổ sung đủ. Số liệu lấy đúng từ ref (intensity ref 0..100 → /100).
   * Màu tóc ref đều có trong HAIR_DYE_COLORS của Mê Ảnh (đã kiểm chứng). */
  relight?: Partial<RelightState>;
  art?: Partial<ArtState>;
  hair?: Partial<HairState>;
}

export interface Recipe {
  id: string;
  name: string;
  desc: string;
  kind: 'trending' | 'mine';
  createdAt: number;
  thumbnail: string;
  stack: RecipeStack;
}

export function captureCurrentStack(state: EditState): RecipeStack {
  return {
    adjustments: { ...state.adjust },
    filterId: state.filter,
    filterStrength: state.filterStrength,
    beauty: { ...state.beauty },
    reshape: { ...state.reshape },
    makeup: { ...state.makeup },
    relight: { ...state.relight },
    art: { ...state.art },
    hair: { ...state.hair },
  };
}

export function applyRecipeToState(
  state: EditState,
  recipe: Recipe,
): Partial<EditState> {
  const { stack } = recipe;

  return {
    adjust: stack.adjustments
      ? { ...state.adjust, ...stack.adjustments }
      : state.adjust,
    filter: stack.filterId === undefined ? state.filter : stack.filterId ?? 'original',
    filterStrength:
      stack.filterStrength === undefined
        ? state.filterStrength
        : stack.filterStrength,
    beauty: stack.beauty ? { ...state.beauty, ...stack.beauty } : state.beauty,
    reshape: stack.reshape
      ? { ...state.reshape, ...stack.reshape }
      : state.reshape,
    makeup: stack.makeup ? { ...state.makeup, ...stack.makeup } : state.makeup,
    relight: stack.relight
      ? { ...state.relight, ...stack.relight }
      : state.relight,
    art: stack.art ? { ...state.art, ...stack.art } : state.art,
    hair: stack.hair ? { ...state.hair, ...stack.hair } : state.hair,
    recipe: recipe.id,
  };
}

export function loadSavedRecipes(): Recipe[] {
  try {
    const serialized = localStorage.getItem(RECIPES_STORAGE_KEY);
    if (!serialized) return [];

    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(isRecipe);
  } catch {
    return [];
  }
}

export function persistSavedRecipes(recipes: Recipe[]): void {
  try {
    localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(recipes));
  } catch {
    // Storage may be unavailable or full.
  }
}

export function saveRecipe(
  name: string,
  state: EditState,
  thumbnail = '',
): Recipe {
  const recipe: Recipe = {
    id: `mine-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    name,
    desc: '',
    kind: 'mine',
    createdAt: Date.now(),
    thumbnail,
    stack: captureCurrentStack(state),
  };

  persistSavedRecipes([...loadSavedRecipes(), recipe]);
  return recipe;
}

export function deleteRecipe(id: string): void {
  persistSavedRecipes(loadSavedRecipes().filter((recipe) => recipe.id !== id));
}

export function captureThumbnail(
  source: HTMLCanvasElement | null,
  maxEdge = 160,
): string {
  if (!source || source.width <= 0 || source.height <= 0 || maxEdge <= 0) {
    return '';
  }

  try {
    const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));

    const context = canvas.getContext('2d');
    if (!context) return '';

    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.75);
  } catch {
    return '';
  }
}

function isRecipe(value: unknown): value is Recipe {
  if (typeof value !== 'object' || value === null) return false;

  const recipe = value as Record<string, unknown>;
  return (
    typeof recipe.id === 'string' &&
    typeof recipe.name === 'string' &&
    typeof recipe.desc === 'string' &&
    (recipe.kind === 'trending' || recipe.kind === 'mine') &&
    typeof recipe.createdAt === 'number' &&
    typeof recipe.thumbnail === 'string' &&
    typeof recipe.stack === 'object' &&
    recipe.stack !== null
  );
}

export const TRENDING_RECIPES: Recipe[] = [
  {
    id: 'trend-douyin',
    name: 'Nàng thơ Douyin',
    desc: 'Da sứ, má hồng, môi đỏ đất — chuẩn Douyin',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      relight: { preset: 'studio', intensity: 0.7 },
      hair: { color: 'milk-tea-pink', intensity: 0.55 },
      filterId: 'dy_pink',
      filterStrength: 0.85,
      beauty: {
        smooth: 0.65,
        whiten: 0.55,
        rosy: 0.45,
        detail: 0.5,
        iris: 0.4,
        teeth: 0.3,
      },
      reshape: { face: 0.35, chin: 0.25, eyes: 0.3, nose: 0.2, lips: 0.15 },
      makeup: {
        lipstick: {
          on: true,
          color: '#D42B4B',
          style: 'gloss',
          intensity: 0.75,
        },
        blush: { on: true, color: '#FF7A90', intensity: 0.6 },
        blushPosition: 'igari',
        eyeliner: { on: true, color: '#1F2937', intensity: 0.6 },
        lashes: { on: true, intensity: 0.55 },
        highlight: { on: true, intensity: 0.45 },
      },
    },
  },
  {
    id: 'trend-youth',
    name: 'Trong trẻo Thanh xuân',
    desc: 'Sáng, trong, tự nhiên như nắng sớm',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      relight: { preset: 'blinds', intensity: 0.55 },
      filterId: 'jp_airy',
      filterStrength: 0.8,
      adjustments: { brightness: 0.08, saturation: 0.06, temperature: -0.04 },
      beauty: { smooth: 0.45, whiten: 0.4, rosy: 0.25, detail: 0.6, iris: 0.3 },
      reshape: { eyes: 0.15, lips: 0.1 },
      makeup: {
        lipstick: {
          on: true,
          color: '#F2789F',
          style: 'gloss',
          intensity: 0.55,
        },
        blush: { on: true, color: '#FFB6C1', intensity: 0.45 },
        blushPosition: 'cheek',
      },
    },
  },
  {
    id: 'trend-hk90',
    name: 'Hồng Kông 1990s',
    desc: 'Film cổ điển, môi đỏ, tóc đen bóng',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      relight: { preset: 'sunset', intensity: 0.65 },
      hair: { color: 'blue-black', intensity: 0.6 },
      filterId: 'eu_vintage',
      filterStrength: 0.9,
      adjustments: { contrast: 0.1, saturation: -0.08, temperature: 0.12, fade: 0.18 },
      beauty: { smooth: 0.35, whiten: 0.2, detail: 0.45 },
      makeup: {
        lipstick: {
          on: true,
          color: '#8E1F3C',
          style: 'matte',
          intensity: 0.85,
        },
        browStyle: 'straight',
        eyeliner: { on: true, color: '#1F2937', intensity: 0.75 },
      },
    },
  },
  {
    id: 'trend-dalat',
    name: 'Nắng chiều Đà Lạt',
    desc: 'Vàng ấm, mơ màng, chiều thu',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      relight: { preset: 'sunset', intensity: 0.8 },
      filterId: 'eu_sunset',
      filterStrength: 0.85,
      adjustments: { temperature: 0.18, highlights: 0.1 },
      beauty: { smooth: 0.5, whiten: 0.45, rosy: 0.35, detail: 0.55, iris: 0.25 },
      reshape: { face: 0.2, eyes: 0.2 },
      makeup: {
        lipstick: {
          on: true,
          color: '#C68E7A',
          style: 'gloss',
          intensity: 0.6,
        },
        blush: { on: true, color: '#FF9EAA', intensity: 0.5 },
        highlight: { on: true, intensity: 0.4 },
      },
    },
  },
  {
    id: 'trend-korea',
    name: 'Sương mai Hàn Quốc',
    desc: 'Da căng bóng, trong veo như sương',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      relight: { preset: 'moon', intensity: 0.6 },
      hair: { color: 'cool-brown', intensity: 0.5 },
      filterId: 'korea_clear',
      filterStrength: 0.75,
      adjustments: { brightness: 0.1, highlights: 0.12, saturation: 0.04 },
      beauty: {
        smooth: 0.6,
        whiten: 0.6,
        rosy: 0.3,
        detail: 0.65,
        iris: 0.45,
        teeth: 0.35,
      },
      reshape: { face: 0.25, chin: 0.15, eyes: 0.25, nose: 0.15 },
      makeup: {
        lipstick: {
          on: true,
          color: '#FF6B81',
          style: 'gloss',
          intensity: 0.65,
        },
        blush: { on: true, color: '#FFB6C1', intensity: 0.55 },
        blushPosition: 'igari',
        lens: { on: true, color: '#7FB3D5', intensity: 0.4 },
        highlight: { on: true, intensity: 0.55 },
      },
    },
  },
  {
    id: 'trend-cyber',
    name: 'Neon Cyberpunk',
    desc: 'Hồng-xanh neon, cá tính, đêm phố',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      relight: { preset: 'neon', intensity: 0.9 },
      hair: { color: 'smoke-grey', intensity: 0.65 },
      filterId: 'dy_neon',
      filterStrength: 0.8,
      adjustments: { contrast: 0.14, saturation: 0.12 },
      beauty: { smooth: 0.55, whiten: 0.3, detail: 0.5, iris: 0.5 },
      makeup: {
        lipstick: {
          on: true,
          color: '#E91E63',
          style: 'gloss',
          intensity: 0.8,
        },
        eyeliner: { on: true, color: '#1F2937', intensity: 0.85 },
        lashes: { on: true, intensity: 0.7 },
      },
    },
  },
  {
    id: 'trend-clay',
    name: 'Búp bê Đất sét',
    desc: 'Da mịn như đất sét, má hồng đào',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      art: { style: 'clay', intensity: 0.65 },
      relight: { preset: 'studio', intensity: 0.6 },
      filterId: 'korea_milk',
      filterStrength: 0.7,
      beauty: { smooth: 0.75, whiten: 0.55, rosy: 0.4, detail: 0.35, iris: 0.35 },
      reshape: { face: 0.4, chin: 0.3, eyes: 0.4, nose: 0.25, lips: 0.25 },
      makeup: {
        lipstick: {
          on: true,
          color: '#F2789F',
          style: 'matte',
          intensity: 0.7,
        },
        blush: { on: true, color: '#FF9EAA', intensity: 0.65 },
        blushPosition: 'igari',
        lashes: { on: true, intensity: 0.6 },
      },
    },
  },
  {
    id: 'trend-anime',
    name: 'Nữ chính Anime',
    desc: 'Mắt to, da cel phẳng, tóc bạch kim',
    kind: 'trending',
    createdAt: 0,
    thumbnail: '',
    stack: {
      art: { style: 'anime', intensity: 0.7 },
      relight: { preset: 'studio', intensity: 0.65 },
      hair: { color: 'platinum', intensity: 0.75 },
      filterId: 'dy_glass',
      filterStrength: 0.8,
      beauty: { smooth: 0.7, whiten: 0.65, rosy: 0.35, detail: 0.4, iris: 0.55 },
      reshape: {
        face: 0.45,
        chin: 0.35,
        eyes: 0.55,
        nose: 0.3,
        lips: 0.2,
        forehead: 0.2,
      },
      makeup: {
        lipstick: {
          on: true,
          color: '#E7546B',
          style: 'gloss',
          intensity: 0.75,
        },
        blush: { on: true, color: '#FF7A90', intensity: 0.6 },
        blushPosition: 'igari',
        eyeliner: { on: true, color: '#1F2937', intensity: 0.8 },
        lashes: { on: true, intensity: 0.75 },
        lens: { on: true, color: '#8E7CC3', intensity: 0.55 },
      },
    },
  },
];
