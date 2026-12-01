import {
  IMAGE_NAME,
  NUMBER_NAME,
  PAGE_NAME,
  addCard,
  addPage,
  addShotRow,
  loadTemplateFonts,
  pageName,
  shotLabel,
} from './build';
import { PAGE, PRESETS, Preset } from './template';

export interface InsertRequest {
  side: 'before' | 'after';
  count: number;
  unit: 'shots' | 'pages';
}

export interface InsertResult {
  shotNames: string[];
  newPageCount: number;
}

interface ShotRange {
  first: FrameNode;
  last: FrameNode;
}

// Boards made before the plugin went English keep their Vietnamese layer names.
const IMAGE_NAMES = [IMAGE_NAME, 'Khung hình'];
const NUMBER_NAMES = [NUMBER_NAME, 'Số shot'];

function isFrame(node: BaseNode): node is FrameNode {
  return node.type === 'FRAME';
}

function isImage(node: BaseNode): boolean {
  return IMAGE_NAMES.includes(node.name);
}

function isCard(node: BaseNode): node is FrameNode {
  return isFrame(node) && node.children.some(isImage);
}

function pageOfCard(card: FrameNode): FrameNode | null {
  const row = card.parent;
  const page = row && row.parent;
  return page && isFrame(page) ? page : null;
}

function cardsOfPage(page: FrameNode): FrameNode[] {
  const cards: FrameNode[] = [];
  for (const row of page.children.filter(isFrame)) {
    cards.push(...row.children.filter(isCard));
  }
  return cards;
}

function shotsPerPage(preset: Preset): number {
  return preset.columns * preset.rows;
}

function presetOfCard(card: FrameNode): Preset | undefined {
  const image = card.findChild(isImage);
  if (!image) return undefined;
  const ratio = image.width / image.height;
  return Object.values(PRESETS).find(
    (preset) => Math.abs(preset.imageWidth / preset.imageHeight - ratio) < 0.01,
  );
}

function selectedCards(): FrameNode[] {
  const selection = figma.currentPage.selection;
  if (selection.length !== 1) return [];
  const node = selection[0];

  for (let current: BaseNode | null = node; current; current = current.parent) {
    if (isCard(current)) return [current];
  }
  if (!isFrame(node)) return [];

  // A selected row or page stands for the shots it holds.
  const rowCards = node.children.filter(isCard);
  return rowCards.length > 0 ? rowCards : cardsOfPage(node);
}

function selectedShots(): ShotRange | null {
  const cards = selectedCards();
  if (cards.length === 0) return null;
  const range = { first: cards[0], last: cards[cards.length - 1] };
  return pageOfCard(range.first) && presetOfCard(range.first) ? range : null;
}

export function describeSelection(): {
  first: string;
  last: string;
  shotsPerPage: number;
} | null {
  const shots = selectedShots();
  const preset = shots && presetOfCard(shots.first);
  if (!shots || !preset) return null;
  return {
    first: shots.first.name,
    last: shots.last.name,
    shotsPerPage: shotsPerPage(preset),
  };
}

function pageNumber(node: SceneNode, title: string): number | null {
  const match = PAGE_NAME.exec(node.name);
  return match && match[1] === title ? Number(match[2]) : null;
}

// Pages of one board are linked only by their names, and a copied board shares them.
// Walking outward stops at the first page that does not continue the numbering:
// better to leave a page out than to renumber someone else's board.
function findBoardPages(page: FrameNode): FrameNode[] {
  const match = PAGE_NAME.exec(page.name);
  if (!match || !page.parent) return [page];
  const title = match[1];
  const number = Number(match[2]);

  const pages = page.parent.children
    .filter(isFrame)
    .filter((node) => pageNumber(node, title) !== null)
    .sort((a, b) => a.x - b.x || a.y - b.y);
  const start = pages.indexOf(page);

  const walk = (step: 1 | -1): FrameNode[] => {
    const found: FrameNode[] = [];
    let index = start + step;
    while (pages[index] && pageNumber(pages[index], title) === number + step * (found.length + 1)) {
      found.push(pages[index]);
      index += step;
    }
    return found;
  };

  return [...walk(-1).reverse(), page, ...walk(1)];
}

// Clears everything to the right of the board at this height, not just the last page.
function positionAfter(last: FrameNode, preset: Preset): Vector {
  const parent = last.parent as BaseNode & ChildrenMixin;
  const top = last.y;
  const bottom = last.y + preset.pageMinHeight;
  const rightEdges = parent.children
    .filter((node) => node.x >= last.x && node.y < bottom && node.y + node.height > top)
    .map((node) => node.x + node.width);
  return { x: Math.max(...rightEdges) + PAGE.gapBetweenPages, y: top };
}

function addOverflowPage(board: FrameNode[], preset: Preset): FrameNode {
  const last = board[board.length - 1];
  const match = PAGE_NAME.exec(board[0].name);
  const title = match ? match[1] : board[0].name;
  const number = (match ? Number(match[2]) : 1) + board.length;
  const position = positionAfter(last, preset);

  const page = addPage(pageName(title, number), preset, []);
  (last.parent as BaseNode & ChildrenMixin).appendChild(page);
  page.x = position.x;
  page.y = position.y;
  return page;
}

function rowOfPage(page: FrameNode, rowIndex: number): FrameNode {
  const rows = page.children.filter(isFrame);
  return rows[rowIndex] || addShotRow(page);
}

// Every card is placed in reading order, so each move is always towards the front
// of its row and a card pushed out of its slot is picked up on a later turn.
function reflow(board: FrameNode[], cards: FrameNode[], preset: Preset): void {
  const perPage = shotsPerPage(preset);
  cards.forEach((card, index) => {
    const pageIndex = Math.floor(index / perPage);
    if (pageIndex === board.length) board.push(addOverflowPage(board, preset));

    const row = rowOfPage(board[pageIndex], Math.floor((index % perPage) / preset.columns));
    const columnIndex = index % preset.columns;
    if (row.children[columnIndex] !== card) row.insertChild(columnIndex, card);
  });
}

function numberNodeOf(card: FrameNode): TextNode | null {
  return card.findOne(
    (node) => node.type === 'TEXT' && NUMBER_NAMES.includes(node.name),
  ) as TextNode | null;
}

function firstShotNumber(card: FrameNode): number {
  const node = numberNodeOf(card);
  return (node && parseInt(node.characters, 10)) || 1;
}

// A hand-written number such as "03A" is left as it is.
async function renumber(cards: FrameNode[], firstNumber: number): Promise<void> {
  for (let index = 0; index < cards.length; index += 1) {
    const label = shotLabel(firstNumber + index);
    cards[index].name = `Shot ${label}`;

    const node = numberNodeOf(cards[index]);
    if (node && /^\d+$/.test(node.characters) && node.characters !== label) {
      const fonts = node.getRangeAllFontNames(0, node.characters.length);
      await Promise.all(fonts.map((font) => figma.loadFontAsync(font)));
      node.characters = label;
    }
  }
}

function revealIfOffscreen(card: FrameNode, page: FrameNode): void {
  const box = card.absoluteBoundingBox;
  const view = figma.viewport.bounds;
  const isVisible =
    box !== null &&
    box.x >= view.x &&
    box.y >= view.y &&
    box.x + box.width <= view.x + view.width &&
    box.y + box.height <= view.y + view.height;
  if (!isVisible) figma.viewport.scrollAndZoomIntoView([page]);
}

export async function insertShots(request: InsertRequest): Promise<InsertResult | null> {
  const shots = selectedShots();
  const preset = shots && presetOfCard(shots.first);
  if (!shots || !preset) return null;
  await loadTemplateFonts();

  const anchor = request.side === 'before' ? shots.first : shots.last;
  const board = findBoardPages(pageOfCard(anchor) as FrameNode);
  const pageCountBefore = board.length;

  const cards: FrameNode[] = [];
  board.forEach((page) => cards.push(...cardsOfPage(page)));
  const firstNumber = firstShotNumber(cards[0]);

  const shotCount = request.unit === 'pages' ? request.count * shotsPerPage(preset) : request.count;
  const newCards = Array.from({ length: shotCount }, () =>
    addCard(anchor.parent as FrameNode, preset, firstNumber),
  );
  const position = cards.indexOf(anchor) + (request.side === 'after' ? 1 : 0);
  cards.splice(position, 0, ...newCards);

  reflow(board, cards, preset);
  await renumber(cards, firstNumber);

  // Selecting the far end of the new shots lets the next insert carry on from there.
  const nextAnchor = request.side === 'after' ? newCards[newCards.length - 1] : newCards[0];
  figma.currentPage.selection = [nextAnchor];
  revealIfOffscreen(nextAnchor, pageOfCard(nextAnchor) as FrameNode);
  return {
    shotNames: newCards.map((card) => card.name),
    newPageCount: board.length - pageCountBefore,
  };
}
