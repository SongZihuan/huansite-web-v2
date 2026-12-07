/**
 * 依赖输入：访客本地时间（小时 0–24，支持浮点或外部覆盖）。
 * 目标输出：办公室落地窗外的天色渐变、城市天际线剪影、窗灯亮度与室内外同步光照参数。
 * 任务边界：纯数值与颜色插值计算，不依赖 React、DOM 或 Three.js。
 */

export type TimeOfDayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export type OfficeLightingSpec = {
  readonly phase: TimeOfDayPhase;
  readonly skyTop: string;
  readonly skyMid: string;
  readonly skyBottom: string;
  readonly skylineNear: string;
  readonly skylineFar: string;
  readonly windowGlow: number;
  readonly starOpacity: number;
  readonly fogColor: string;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly sunPosition: readonly [number, number, number];
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly hemiIntensity: number;
  readonly interiorLampIntensity: number;
  readonly ceilingGlow: number;
};

type Keyframe = {
  readonly hour: number;
  readonly spec: Omit<OfficeLightingSpec, 'phase'>;
};

const KEYFRAMES: readonly Keyframe[] = [
  {
    hour: 0,
    spec: {
      skyTop: '#060c1f',
      skyMid: '#0d1b38',
      skyBottom: '#182b4f',
      skylineNear: '#0c162b',
      skylineFar: '#122240',
      windowGlow: 0.92,
      starOpacity: 0.9,
      fogColor: '#101d34',
      sunColor: '#7ea8ff',
      sunIntensity: 0.95,
      sunPosition: [-4, 8, -7],
      hemiSky: '#8bb4f8',
      hemiGround: '#3d364a',
      hemiIntensity: 0.78,
      interiorLampIntensity: 1.55,
      ceilingGlow: 1.0,
    },
  },
  {
    hour: 5.5,
    spec: {
      skyTop: '#162552',
      skyMid: '#58629c',
      skyBottom: '#f2a988',
      skylineNear: '#273557',
      skylineFar: '#465480',
      windowGlow: 0.45,
      starOpacity: 0.35,
      fogColor: '#48547a',
      sunColor: '#ffba8a',
      sunIntensity: 1.45,
      sunPosition: [-7, 5, -5],
      hemiSky: '#ffd9c2',
      hemiGround: '#826e68',
      hemiIntensity: 0.86,
      interiorLampIntensity: 0.85,
      ceilingGlow: 0.65,
    },
  },
  {
    hour: 8,
    spec: {
      skyTop: '#5cb0f7',
      skyMid: '#9fd4fc',
      skyBottom: '#e2f2ff',
      skylineNear: '#9ab9d9',
      skylineFar: '#bad4eb',
      windowGlow: 0,
      starOpacity: 0,
      fogColor: '#d2e7f7',
      sunColor: '#fff5e4',
      sunIntensity: 2.35,
      sunPosition: [-5, 10, 7],
      hemiSky: '#ffffff',
      hemiGround: '#edd6b8',
      hemiIntensity: 1.02,
      interiorLampIntensity: 0.25,
      ceilingGlow: 0.35,
    },
  },
  {
    hour: 13,
    spec: {
      skyTop: '#4da6f5',
      skyMid: '#94d0fc',
      skyBottom: '#dff1ff',
      skylineNear: '#94b5d6',
      skylineFar: '#b6d2ea',
      windowGlow: 0,
      starOpacity: 0,
      fogColor: '#d0e6f7',
      sunColor: '#fff4df',
      sunIntensity: 2.55,
      sunPosition: [-3, 12, 8],
      hemiSky: '#ffffff',
      hemiGround: '#f0d8b6',
      hemiIntensity: 1.08,
      interiorLampIntensity: 0.2,
      ceilingGlow: 0.3,
    },
  },
  {
    hour: 16.5,
    spec: {
      skyTop: '#4e8ce0',
      skyMid: '#a9c7ed',
      skyBottom: '#ffe0ba',
      skylineNear: '#7f98bd',
      skylineFar: '#a1b6d4',
      windowGlow: 0.12,
      starOpacity: 0,
      fogColor: '#d9d5dc',
      sunColor: '#ffdaab',
      sunIntensity: 2.1,
      sunPosition: [4, 7.5, 5],
      hemiSky: '#fff0dd',
      hemiGround: '#d8b798',
      hemiIntensity: 0.96,
      interiorLampIntensity: 0.45,
      ceilingGlow: 0.45,
    },
  },
  {
    hour: 18.2,
    spec: {
      skyTop: '#2a3775',
      skyMid: '#d9696b',
      skyBottom: '#ffbe6e',
      skylineNear: '#3b3759',
      skylineFar: '#694e73',
      windowGlow: 0.58,
      starOpacity: 0.2,
      fogColor: '#6d5878',
      sunColor: '#ff9b5e',
      sunIntensity: 1.65,
      sunPosition: [7, 4.2, -3],
      hemiSky: '#ffcfb0',
      hemiGround: '#785e73',
      hemiIntensity: 0.88,
      interiorLampIntensity: 1.05,
      ceilingGlow: 0.78,
    },
  },
  {
    hour: 20,
    spec: {
      skyTop: '#081026',
      skyMid: '#122245',
      skyBottom: '#21365e',
      skylineNear: '#0e1930',
      skylineFar: '#162747',
      windowGlow: 0.9,
      starOpacity: 0.85,
      fogColor: '#13223b',
      sunColor: '#7ea8ff',
      sunIntensity: 0.98,
      sunPosition: [-3, 8.5, -7],
      hemiSky: '#8cb5f8',
      hemiGround: '#433b50',
      hemiIntensity: 0.8,
      interiorLampIntensity: 1.5,
      ceilingGlow: 0.98,
    },
  },
  {
    hour: 24,
    spec: {
      skyTop: '#060c1f',
      skyMid: '#0d1b38',
      skyBottom: '#182b4f',
      skylineNear: '#0c162b',
      skylineFar: '#122240',
      windowGlow: 0.92,
      starOpacity: 0.9,
      fogColor: '#101d34',
      sunColor: '#7ea8ff',
      sunIntensity: 0.95,
      sunPosition: [-4, 8, -7],
      hemiSky: '#8bb4f8',
      hemiGround: '#3d364a',
      hemiIntensity: 0.78,
      interiorLampIntensity: 1.55,
      ceilingGlow: 1.0,
    },
  },
];

export function normalizeHours(hours: number): number {
  if (!Number.isFinite(hours)) return 12;
  const wrapped = ((hours % 24) + 24) % 24;
  return wrapped;
}

export function currentLocalHours(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60;
}

export function classifyTimeOfDay(hours: number): TimeOfDayPhase {
  const h = normalizeHours(hours);
  if (h >= 5.5 && h < 7.5) return 'dawn';
  if (h >= 7.5 && h < 17) return 'day';
  if (h >= 17 && h < 19.5) return 'dusk';
  return 'night';
}

function parseHex(hex: string): readonly [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const hexByte = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${hexByte(r)}${hexByte(g)}${hexByte(b)}`;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  return toHex(lerpNum(ar, br, t), lerpNum(ag, bg, t), lerpNum(ab, bb, t));
}

function lerpVec3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): readonly [number, number, number] {
  return [
    lerpNum(a[0], b[0], t),
    lerpNum(a[1], b[1], t),
    lerpNum(a[2], b[2], t),
  ];
}

function findSegment(h: number): readonly [Keyframe, Keyframe, number] {
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    const start = KEYFRAMES[i];
    const end = KEYFRAMES[i + 1];
    if (!start || !end) continue;
    if (h >= start.hour && h <= end.hour) {
      const span = end.hour - start.hour;
      const t = span > 0 ? (h - start.hour) / span : 0;
      return [start, end, t];
    }
  }
  const first = KEYFRAMES[0] as Keyframe;
  return [first, first, 0];
}

export function computeOfficeLighting(hours: number): OfficeLightingSpec {
  const h = normalizeHours(hours);
  const [a, b, t] = findSegment(h);
  const sA = a.spec;
  const sB = b.spec;
  return {
    phase: classifyTimeOfDay(h),
    skyTop: lerpHex(sA.skyTop, sB.skyTop, t),
    skyMid: lerpHex(sA.skyMid, sB.skyMid, t),
    skyBottom: lerpHex(sA.skyBottom, sB.skyBottom, t),
    skylineNear: lerpHex(sA.skylineNear, sB.skylineNear, t),
    skylineFar: lerpHex(sA.skylineFar, sB.skylineFar, t),
    windowGlow: lerpNum(sA.windowGlow, sB.windowGlow, t),
    starOpacity: lerpNum(sA.starOpacity, sB.starOpacity, t),
    fogColor: lerpHex(sA.fogColor, sB.fogColor, t),
    sunColor: lerpHex(sA.sunColor, sB.sunColor, t),
    sunIntensity: lerpNum(sA.sunIntensity, sB.sunIntensity, t),
    sunPosition: lerpVec3(sA.sunPosition, sB.sunPosition, t),
    hemiSky: lerpHex(sA.hemiSky, sB.hemiSky, t),
    hemiGround: lerpHex(sA.hemiGround, sB.hemiGround, t),
    hemiIntensity: lerpNum(sA.hemiIntensity, sB.hemiIntensity, t),
    interiorLampIntensity: lerpNum(
      sA.interiorLampIntensity,
      sB.interiorLampIntensity,
      t,
    ),
    ceilingGlow: lerpNum(sA.ceilingGlow, sB.ceilingGlow, t),
  };
}
