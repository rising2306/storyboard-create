// Everything that defines how a storyboard looks lives here.
// To rename a field, change a hint or add a row, this is the only file to edit.

export type RatioId = '16:9' | '9:16' | '1:1';

export interface Preset {
  id: RatioId;
  name: string;
  imageWidth: number;
  imageHeight: number;
  columns: number;
  rows: number;
  pageWidth: number;
  pageMinHeight: number;
}

export interface Field {
  label: string;
  hint: string;
  lines: number;
}

// A plain field reads label-left, value-right. An array shares one row in columns.
export type FieldRow = Field | Field[];

export const PAGE = {
  paddingX: 40,
  paddingY: 56,
  columnGap: 24,
  rowGap: 48,
  gapBetweenPages: 120,
};

const COLUMNS = 4;
const ROWS = 2;

// The original templates sit on A-series paper. 1:1 follows the same idea:
// the page takes the orientation of the shot, so square shots get a square page.
const LANDSCAPE_A = Math.SQRT2;
const PORTRAIT_A = 1 / Math.SQRT2;
const SQUARE = 1;

function preset(
  id: RatioId,
  name: string,
  imageWidth: number,
  imageHeight: number,
  paperRatio: number,
): Preset {
  const pageWidth = COLUMNS * imageWidth + (COLUMNS - 1) * PAGE.columnGap + 2 * PAGE.paddingX;
  return {
    id,
    name,
    imageWidth,
    imageHeight,
    columns: COLUMNS,
    rows: ROWS,
    pageWidth,
    pageMinHeight: Math.round(pageWidth / paperRatio),
  };
}

export const PRESETS: Record<RatioId, Preset> = {
  '16:9': preset('16:9', 'Landscape', 400, 225, LANDSCAPE_A),
  '9:16': preset('9:16', 'Portrait', 288, 512, PORTRAIT_A),
  '1:1': preset('1:1', 'Square', 320, 320, SQUARE),
};

export const SHOT_HEADER = {
  scene: { label: 'Scene', hint: 'INT/EXT, location, day/night', lines: 1 },
  duration: { label: 'Duration', hint: '0s', lines: 1 },
};

// Follows how a shot is read: what we see, how it is filmed, what we hear, why it exists.
export const FIELD_ROWS: FieldRow[] = [
  { label: 'Description', hint: 'Who does what, where, and how', lines: 3 },
  { label: 'Focal Point', hint: "Where the viewer's eye lands", lines: 1 },
  [
    { label: 'Shot size', hint: 'WS / MS / CU', lines: 1 },
    { label: 'Angle', hint: 'Eye / High…', lines: 1 },
    { label: 'Movement', hint: 'Static / Pan…', lines: 1 },
  ],
  { label: 'Voice', hint: 'Dialogue or voice-over', lines: 2 },
  { label: 'SFX / Music', hint: 'Sound effects, score', lines: 1 },
  { label: 'Goal', hint: 'What viewers should get or feel', lines: 2 },
];

export const COLOR = {
  paper: '#FFFFFF',
  ink: '#1A1A1A',
  hint: '#767676',
  rule: '#CCCCCC',
};

export const FONT_FAMILY = 'Inter';

export const TEXT = {
  number: { fontStyle: 'Bold', size: 16, lineHeight: 24, color: COLOR.ink },
  label: { fontStyle: 'Semi Bold', size: 11, lineHeight: 18, color: COLOR.ink },
  value: { fontStyle: 'Regular', size: 12, lineHeight: 18, color: COLOR.hint },
};

export const SHOT = {
  headerGap: 8,
  imageGap: 10,
  imageStroke: 1.5,
  ruleWeight: 0.5,
  labelWidth: 76,
  rowPadding: 6,
  columnGap: 8,
};

export const LIMITS = { minShots: 1, maxShots: 200 };
