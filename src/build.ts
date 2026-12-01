import {
  COLOR,
  FIELD_ROWS,
  FONT_FAMILY,
  Field,
  PAGE,
  PRESETS,
  Preset,
  RatioId,
  SHOT,
  SHOT_HEADER,
  TEXT,
} from './template';

const HINT_KEY = 'hint';

// insert.ts finds shots through these layer names.
export const IMAGE_NAME = 'Image';
export const NUMBER_NAME = 'Shot number';
// "trang" is how pages were named before the plugin went English.
export const PAGE_NAME = /^(.*), (?:page|trang) (\d+)$/;

type TextStyle = (typeof TEXT)[keyof typeof TEXT];

export interface StoryboardOptions {
  ratio: RatioId;
  shots: number;
  title: string;
}

export function shotLabel(shotNumber: number): string {
  return String(shotNumber).padStart(2, '0');
}

export function pageName(boardName: string, pageNumber: number): string {
  return `${boardName}, page ${pageNumber}`;
}

// Boards are told apart by name when inserting, so each one needs its own.
function uniqueBoardName(baseName: string): string {
  const taken = new Set<string>();
  for (const node of figma.currentPage.children) {
    const match = PAGE_NAME.exec(node.name);
    if (match) taken.add(match[1]);
  }

  let name = baseName;
  for (let copy = 2; taken.has(name); copy += 1) {
    name = `${baseName} (${copy})`;
  }
  return name;
}

export async function loadTemplateFonts(): Promise<void> {
  const fontStyles = Object.values(TEXT).map((style) => style.fontStyle);
  await Promise.all(
    fontStyles.map((style) => figma.loadFontAsync({ family: FONT_FAMILY, style })),
  );
}

function paint(hex: string): SolidPaint {
  const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16) / 255;
  return { type: 'SOLID', color: { r: channel(1), g: channel(3), b: channel(5) } };
}

function autoFrame(name: string, mode: 'HORIZONTAL' | 'VERTICAL'): FrameNode {
  const node = figma.createFrame();
  node.name = name;
  node.layoutMode = mode;
  node.primaryAxisSizingMode = 'AUTO';
  node.counterAxisSizingMode = 'AUTO';
  node.fills = [];
  node.clipsContent = false;
  return node;
}

function addText(
  parent: FrameNode,
  name: string,
  characters: string,
  style: TextStyle,
): TextNode {
  const node = figma.createText();
  node.name = name;
  node.fontName = { family: FONT_FAMILY, style: style.fontStyle };
  node.fontSize = style.size;
  node.lineHeight = { value: style.lineHeight, unit: 'PIXELS' };
  node.fills = [paint(style.color)];
  node.characters = characters;
  parent.appendChild(node);
  return node;
}

// Fill text carries its hint in plugin data, so "Clear hints" can tell an
// untouched field from one the user has typed into.
function addValue(parent: FrameNode, field: Field): TextNode {
  const node = addText(parent, field.label, field.hint, TEXT.value);
  node.setPluginData(HINT_KEY, field.hint);
  return node;
}

function fillWidth(node: TextNode | FrameNode): void {
  if (node.type === 'TEXT') node.textAutoResize = 'HEIGHT';
  node.layoutSizingHorizontal = 'FILL';
}

function addRow(details: FrameNode, name: string, lines: number): FrameNode {
  const row = autoFrame(name, 'HORIZONTAL');
  details.appendChild(row);
  fillWidth(row);
  row.paddingTop = SHOT.rowPadding;
  row.paddingBottom = SHOT.rowPadding;
  row.minHeight = lines * TEXT.value.lineHeight + 2 * SHOT.rowPadding;
  row.strokes = [paint(COLOR.rule)];
  row.strokeAlign = 'INSIDE';
  row.strokeTopWeight = 0;
  row.strokeRightWeight = 0;
  row.strokeLeftWeight = 0;
  row.strokeBottomWeight = SHOT.ruleWeight;
  return row;
}

function addFieldRow(details: FrameNode, field: Field): void {
  const row = addRow(details, field.label, field.lines);

  const label = addText(row, 'Label', field.label, TEXT.label);
  label.textAutoResize = 'HEIGHT';
  label.resize(SHOT.labelWidth, label.height);

  fillWidth(addValue(row, field));
}

function addColumnsRow(details: FrameNode, fields: Field[]): void {
  const row = addRow(details, 'Camera', 2);
  row.itemSpacing = SHOT.columnGap;

  for (const field of fields) {
    const column = autoFrame(field.label, 'VERTICAL');
    row.appendChild(column);
    fillWidth(column);

    fillWidth(addText(column, 'Label', field.label, TEXT.label));
    fillWidth(addValue(column, field));
  }
}

function addHeader(card: FrameNode, shotNumber: number): void {
  const header = autoFrame('Shot header', 'HORIZONTAL');
  card.appendChild(header);
  fillWidth(header);
  header.itemSpacing = SHOT.headerGap;
  header.counterAxisAlignItems = 'BASELINE';

  addText(header, NUMBER_NAME, shotLabel(shotNumber), TEXT.number);
  fillWidth(addValue(header, SHOT_HEADER.scene));
  addValue(header, SHOT_HEADER.duration);
}

function addImage(card: FrameNode, preset: Preset): void {
  const image = figma.createFrame();
  image.name = IMAGE_NAME;
  image.resize(preset.imageWidth, preset.imageHeight);
  image.fills = [paint(COLOR.paper)];
  image.strokes = [paint(COLOR.ink)];
  image.strokeWeight = SHOT.imageStroke;
  image.strokeAlign = 'INSIDE';
  image.clipsContent = true;
  card.appendChild(image);
}

export function addCard(row: FrameNode, preset: Preset, shotNumber: number): FrameNode {
  const card = autoFrame(`Shot ${shotLabel(shotNumber)}`, 'VERTICAL');
  card.counterAxisSizingMode = 'FIXED';
  card.resize(preset.imageWidth, card.height);
  row.appendChild(card);
  card.itemSpacing = SHOT.imageGap;

  addHeader(card, shotNumber);
  addImage(card, preset);

  const details = autoFrame('Details', 'VERTICAL');
  card.appendChild(details);
  fillWidth(details);
  for (const fieldRow of FIELD_ROWS) {
    if (Array.isArray(fieldRow)) {
      addColumnsRow(details, fieldRow);
    } else {
      addFieldRow(details, fieldRow);
    }
  }
  return card;
}

export function addShotRow(page: FrameNode): FrameNode {
  const row = autoFrame('Shot row', 'HORIZONTAL');
  row.itemSpacing = PAGE.columnGap;
  page.appendChild(row);
  return row;
}

export function addPage(name: string, preset: Preset, shotNumbers: number[]): FrameNode {
  const page = autoFrame(name, 'VERTICAL');
  page.counterAxisSizingMode = 'FIXED';
  page.resize(preset.pageWidth, preset.pageMinHeight);
  page.minHeight = preset.pageMinHeight;
  page.fills = [paint(COLOR.paper)];
  page.paddingLeft = PAGE.paddingX;
  page.paddingRight = PAGE.paddingX;
  page.paddingTop = PAGE.paddingY;
  page.paddingBottom = PAGE.paddingY;
  page.itemSpacing = PAGE.rowGap;

  for (const rowNumbers of chunk(shotNumbers, preset.columns)) {
    const row = addShotRow(page);
    rowNumbers.forEach((shotNumber) => addCard(row, preset, shotNumber));
  }
  return page;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

// Starts to the right of whatever is already on the page, so nothing gets covered.
function firstPagePosition(): Vector {
  const existing = figma.currentPage.children;
  if (existing.length === 0) return figma.viewport.center;
  return {
    x: Math.max(...existing.map((node) => node.x + node.width)) + PAGE.gapBetweenPages,
    y: Math.min(...existing.map((node) => node.y)),
  };
}

export async function createStoryboard(options: StoryboardOptions): Promise<FrameNode[]> {
  const preset = PRESETS[options.ratio];
  await loadTemplateFonts();

  const shotNumbers = Array.from({ length: options.shots }, (_, index) => index + 1);
  const pagesOfShots = chunk(shotNumbers, preset.columns * preset.rows);
  const start = firstPagePosition();
  const boardName = uniqueBoardName(`${options.title} ${preset.id}`);
  let nextX = start.x;

  const pages = pagesOfShots.map((pageShots, index) => {
    const page = addPage(pageName(boardName, index + 1), preset, pageShots);
    page.x = nextX;
    page.y = start.y;
    nextX += page.width + PAGE.gapBetweenPages;
    return page;
  });

  figma.currentPage.selection = pages;
  figma.viewport.scrollAndZoomIntoView(pages);
  return pages;
}

function findHintNodes(): TextNode[] {
  const selection = figma.currentPage.selection;
  const roots = selection.length > 0 ? selection : [figma.currentPage];
  const nodes: TextNode[] = [];
  for (const root of roots) {
    if (root.type === 'TEXT') {
      if (root.getPluginData(HINT_KEY)) nodes.push(root);
    } else if ('findAllWithCriteria' in root) {
      nodes.push(
        ...root.findAllWithCriteria({ types: ['TEXT'], pluginData: { keys: [HINT_KEY] } }),
      );
    }
  }
  return nodes;
}

// Typed text inherits the grey of the hint it replaced, so finishing a board
// means removing the hints nobody filled and darkening what people wrote.
export async function clearHints(): Promise<{ cleared: number; darkened: number }> {
  let cleared = 0;
  let darkened = 0;
  for (const node of findHintNodes()) {
    if (node.characters === node.getPluginData(HINT_KEY)) {
      await figma.loadFontAsync(node.fontName as FontName);
      node.characters = '';
      cleared += 1;
    } else if (node.characters !== '') {
      darkened += 1;
    }
    node.fills = [paint(COLOR.ink)];
  }
  return { cleared, darkened };
}
