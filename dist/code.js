"use strict";
(() => {
  // src/template.ts
  var PAGE = {
    paddingX: 40,
    paddingY: 56,
    columnGap: 24,
    rowGap: 48,
    gapBetweenPages: 120
  };
  var COLUMNS = 4;
  var ROWS = 2;
  var LANDSCAPE_A = Math.SQRT2;
  var PORTRAIT_A = 1 / Math.SQRT2;
  var SQUARE = 1;
  function preset(id, name, imageWidth, imageHeight, paperRatio) {
    const pageWidth = COLUMNS * imageWidth + (COLUMNS - 1) * PAGE.columnGap + 2 * PAGE.paddingX;
    return {
      id,
      name,
      imageWidth,
      imageHeight,
      columns: COLUMNS,
      rows: ROWS,
      pageWidth,
      pageMinHeight: Math.round(pageWidth / paperRatio)
    };
  }
  var PRESETS = {
    "16:9": preset("16:9", "Landscape", 400, 225, LANDSCAPE_A),
    "9:16": preset("9:16", "Portrait", 288, 512, PORTRAIT_A),
    "1:1": preset("1:1", "Square", 320, 320, SQUARE)
  };
  var SHOT_HEADER = {
    scene: { label: "Scene", hint: "INT/EXT, location, day/night", lines: 1 },
    duration: { label: "Duration", hint: "0s", lines: 1 }
  };
  var FIELD_ROWS = [
    { label: "Description", hint: "Who does what, where, and how", lines: 3 },
    { label: "Focal Point", hint: "Where the viewer's eye lands", lines: 1 },
    [
      { label: "Shot size", hint: "WS / MS / CU", lines: 1 },
      { label: "Angle", hint: "Eye / High\u2026", lines: 1 },
      { label: "Movement", hint: "Static / Pan\u2026", lines: 1 }
    ],
    { label: "Voice", hint: "Dialogue or voice-over", lines: 2 },
    { label: "SFX / Music", hint: "Sound effects, score", lines: 1 },
    { label: "Goal", hint: "What viewers should get or feel", lines: 2 }
  ];
  var COLOR = {
    paper: "#FFFFFF",
    ink: "#1A1A1A",
    hint: "#767676",
    rule: "#CCCCCC"
  };
  var FONT_FAMILY = "Inter";
  var TEXT = {
    number: { fontStyle: "Bold", size: 16, lineHeight: 24, color: COLOR.ink },
    label: { fontStyle: "Semi Bold", size: 11, lineHeight: 18, color: COLOR.ink },
    value: { fontStyle: "Regular", size: 12, lineHeight: 18, color: COLOR.hint }
  };
  var SHOT = {
    headerGap: 8,
    imageGap: 10,
    imageStroke: 1.5,
    ruleWeight: 0.5,
    labelWidth: 76,
    rowPadding: 6,
    columnGap: 8
  };
  var LIMITS = { minShots: 1, maxShots: 200 };

  // src/build.ts
  var HINT_KEY = "hint";
  var IMAGE_NAME = "Image";
  var NUMBER_NAME = "Shot number";
  var PAGE_NAME = /^(.*), (?:page|trang) (\d+)$/;
  function shotLabel(shotNumber) {
    return String(shotNumber).padStart(2, "0");
  }
  function pageName(boardName, pageNumber2) {
    return `${boardName}, page ${pageNumber2}`;
  }
  function uniqueBoardName(baseName) {
    const taken = /* @__PURE__ */ new Set();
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
  async function loadTemplateFonts() {
    const fontStyles = Object.values(TEXT).map((style) => style.fontStyle);
    await Promise.all(
      fontStyles.map((style) => figma.loadFontAsync({ family: FONT_FAMILY, style }))
    );
  }
  function paint(hex) {
    const channel = (start) => parseInt(hex.slice(start, start + 2), 16) / 255;
    return { type: "SOLID", color: { r: channel(1), g: channel(3), b: channel(5) } };
  }
  function autoFrame(name, mode) {
    const node = figma.createFrame();
    node.name = name;
    node.layoutMode = mode;
    node.primaryAxisSizingMode = "AUTO";
    node.counterAxisSizingMode = "AUTO";
    node.fills = [];
    node.clipsContent = false;
    return node;
  }
  function addText(parent, name, characters, style) {
    const node = figma.createText();
    node.name = name;
    node.fontName = { family: FONT_FAMILY, style: style.fontStyle };
    node.fontSize = style.size;
    node.lineHeight = { value: style.lineHeight, unit: "PIXELS" };
    node.fills = [paint(style.color)];
    node.characters = characters;
    parent.appendChild(node);
    return node;
  }
  function addValue(parent, field) {
    const node = addText(parent, field.label, field.hint, TEXT.value);
    node.setPluginData(HINT_KEY, field.hint);
    return node;
  }
  function fillWidth(node) {
    if (node.type === "TEXT") node.textAutoResize = "HEIGHT";
    node.layoutSizingHorizontal = "FILL";
  }
  function addRow(details, name, lines) {
    const row = autoFrame(name, "HORIZONTAL");
    details.appendChild(row);
    fillWidth(row);
    row.paddingTop = SHOT.rowPadding;
    row.paddingBottom = SHOT.rowPadding;
    row.minHeight = lines * TEXT.value.lineHeight + 2 * SHOT.rowPadding;
    row.strokes = [paint(COLOR.rule)];
    row.strokeAlign = "INSIDE";
    row.strokeTopWeight = 0;
    row.strokeRightWeight = 0;
    row.strokeLeftWeight = 0;
    row.strokeBottomWeight = SHOT.ruleWeight;
    return row;
  }
  function addFieldRow(details, field) {
    const row = addRow(details, field.label, field.lines);
    const label = addText(row, "Label", field.label, TEXT.label);
    label.textAutoResize = "HEIGHT";
    label.resize(SHOT.labelWidth, label.height);
    fillWidth(addValue(row, field));
  }
  function addColumnsRow(details, fields) {
    const row = addRow(details, "Camera", 2);
    row.itemSpacing = SHOT.columnGap;
    for (const field of fields) {
      const column = autoFrame(field.label, "VERTICAL");
      row.appendChild(column);
      fillWidth(column);
      fillWidth(addText(column, "Label", field.label, TEXT.label));
      fillWidth(addValue(column, field));
    }
  }
  function addHeader(card, shotNumber) {
    const header = autoFrame("Shot header", "HORIZONTAL");
    card.appendChild(header);
    fillWidth(header);
    header.itemSpacing = SHOT.headerGap;
    header.counterAxisAlignItems = "BASELINE";
    addText(header, NUMBER_NAME, shotLabel(shotNumber), TEXT.number);
    fillWidth(addValue(header, SHOT_HEADER.scene));
    addValue(header, SHOT_HEADER.duration);
  }
  function addImage(card, preset2) {
    const image = figma.createFrame();
    image.name = IMAGE_NAME;
    image.resize(preset2.imageWidth, preset2.imageHeight);
    image.fills = [paint(COLOR.paper)];
    image.strokes = [paint(COLOR.ink)];
    image.strokeWeight = SHOT.imageStroke;
    image.strokeAlign = "INSIDE";
    image.clipsContent = true;
    card.appendChild(image);
  }
  function addCard(row, preset2, shotNumber) {
    const card = autoFrame(`Shot ${shotLabel(shotNumber)}`, "VERTICAL");
    card.counterAxisSizingMode = "FIXED";
    card.resize(preset2.imageWidth, card.height);
    row.appendChild(card);
    card.itemSpacing = SHOT.imageGap;
    addHeader(card, shotNumber);
    addImage(card, preset2);
    const details = autoFrame("Details", "VERTICAL");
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
  function addShotRow(page) {
    const row = autoFrame("Shot row", "HORIZONTAL");
    row.itemSpacing = PAGE.columnGap;
    page.appendChild(row);
    return row;
  }
  function addPage(name, preset2, shotNumbers) {
    const page = autoFrame(name, "VERTICAL");
    page.counterAxisSizingMode = "FIXED";
    page.resize(preset2.pageWidth, preset2.pageMinHeight);
    page.minHeight = preset2.pageMinHeight;
    page.fills = [paint(COLOR.paper)];
    page.paddingLeft = PAGE.paddingX;
    page.paddingRight = PAGE.paddingX;
    page.paddingTop = PAGE.paddingY;
    page.paddingBottom = PAGE.paddingY;
    page.itemSpacing = PAGE.rowGap;
    for (const rowNumbers of chunk(shotNumbers, preset2.columns)) {
      const row = addShotRow(page);
      rowNumbers.forEach((shotNumber) => addCard(row, preset2, shotNumber));
    }
    return page;
  }
  function chunk(items, size) {
    const chunks = [];
    for (let start = 0; start < items.length; start += size) {
      chunks.push(items.slice(start, start + size));
    }
    return chunks;
  }
  function firstPagePosition() {
    const existing = figma.currentPage.children;
    if (existing.length === 0) return figma.viewport.center;
    return {
      x: Math.max(...existing.map((node) => node.x + node.width)) + PAGE.gapBetweenPages,
      y: Math.min(...existing.map((node) => node.y))
    };
  }
  async function createStoryboard(options) {
    const preset2 = PRESETS[options.ratio];
    await loadTemplateFonts();
    const shotNumbers = Array.from({ length: options.shots }, (_, index) => index + 1);
    const pagesOfShots = chunk(shotNumbers, preset2.columns * preset2.rows);
    const start = firstPagePosition();
    const boardName = uniqueBoardName(`${options.title} ${preset2.id}`);
    let nextX = start.x;
    const pages = pagesOfShots.map((pageShots, index) => {
      const page = addPage(pageName(boardName, index + 1), preset2, pageShots);
      page.x = nextX;
      page.y = start.y;
      nextX += page.width + PAGE.gapBetweenPages;
      return page;
    });
    figma.currentPage.selection = pages;
    figma.viewport.scrollAndZoomIntoView(pages);
    return pages;
  }
  function findHintNodes() {
    const selection = figma.currentPage.selection;
    const roots = selection.length > 0 ? selection : [figma.currentPage];
    const nodes = [];
    for (const root of roots) {
      if (root.type === "TEXT") {
        if (root.getPluginData(HINT_KEY)) nodes.push(root);
      } else if ("findAllWithCriteria" in root) {
        nodes.push(
          ...root.findAllWithCriteria({ types: ["TEXT"], pluginData: { keys: [HINT_KEY] } })
        );
      }
    }
    return nodes;
  }
  async function clearHints() {
    let cleared = 0;
    let darkened = 0;
    for (const node of findHintNodes()) {
      if (node.characters === node.getPluginData(HINT_KEY)) {
        await figma.loadFontAsync(node.fontName);
        node.characters = "";
        cleared += 1;
      } else if (node.characters !== "") {
        darkened += 1;
      }
      node.fills = [paint(COLOR.ink)];
    }
    return { cleared, darkened };
  }

  // src/insert.ts
  var IMAGE_NAMES = [IMAGE_NAME, "Khung h\xECnh"];
  var NUMBER_NAMES = [NUMBER_NAME, "S\u1ED1 shot"];
  function isFrame(node) {
    return node.type === "FRAME";
  }
  function isImage(node) {
    return IMAGE_NAMES.includes(node.name);
  }
  function isCard(node) {
    return isFrame(node) && node.children.some(isImage);
  }
  function pageOfCard(card) {
    const row = card.parent;
    const page = row && row.parent;
    return page && isFrame(page) ? page : null;
  }
  function cardsOfPage(page) {
    const cards = [];
    for (const row of page.children.filter(isFrame)) {
      cards.push(...row.children.filter(isCard));
    }
    return cards;
  }
  function shotsPerPage(preset2) {
    return preset2.columns * preset2.rows;
  }
  function presetOfCard(card) {
    const image = card.findChild(isImage);
    if (!image) return void 0;
    const ratio = image.width / image.height;
    return Object.values(PRESETS).find(
      (preset2) => Math.abs(preset2.imageWidth / preset2.imageHeight - ratio) < 0.01
    );
  }
  function selectedCards() {
    const selection = figma.currentPage.selection;
    if (selection.length !== 1) return [];
    const node = selection[0];
    for (let current = node; current; current = current.parent) {
      if (isCard(current)) return [current];
    }
    if (!isFrame(node)) return [];
    const rowCards = node.children.filter(isCard);
    return rowCards.length > 0 ? rowCards : cardsOfPage(node);
  }
  function selectedShots() {
    const cards = selectedCards();
    if (cards.length === 0) return null;
    const range = { first: cards[0], last: cards[cards.length - 1] };
    return pageOfCard(range.first) && presetOfCard(range.first) ? range : null;
  }
  function describeSelection() {
    const shots = selectedShots();
    const preset2 = shots && presetOfCard(shots.first);
    if (!shots || !preset2) return null;
    return {
      first: shots.first.name,
      last: shots.last.name,
      shotsPerPage: shotsPerPage(preset2)
    };
  }
  function pageNumber(node, title) {
    const match = PAGE_NAME.exec(node.name);
    return match && match[1] === title ? Number(match[2]) : null;
  }
  function findBoardPages(page) {
    const match = PAGE_NAME.exec(page.name);
    if (!match || !page.parent) return [page];
    const title = match[1];
    const number = Number(match[2]);
    const pages = page.parent.children.filter(isFrame).filter((node) => pageNumber(node, title) !== null).sort((a, b) => a.x - b.x || a.y - b.y);
    const start = pages.indexOf(page);
    const walk = (step) => {
      const found = [];
      let index = start + step;
      while (pages[index] && pageNumber(pages[index], title) === number + step * (found.length + 1)) {
        found.push(pages[index]);
        index += step;
      }
      return found;
    };
    return [...walk(-1).reverse(), page, ...walk(1)];
  }
  function positionAfter(last, preset2) {
    const parent = last.parent;
    const top = last.y;
    const bottom = last.y + preset2.pageMinHeight;
    const rightEdges = parent.children.filter((node) => node.x >= last.x && node.y < bottom && node.y + node.height > top).map((node) => node.x + node.width);
    return { x: Math.max(...rightEdges) + PAGE.gapBetweenPages, y: top };
  }
  function addOverflowPage(board, preset2) {
    const last = board[board.length - 1];
    const match = PAGE_NAME.exec(board[0].name);
    const title = match ? match[1] : board[0].name;
    const number = (match ? Number(match[2]) : 1) + board.length;
    const position = positionAfter(last, preset2);
    const page = addPage(pageName(title, number), preset2, []);
    last.parent.appendChild(page);
    page.x = position.x;
    page.y = position.y;
    return page;
  }
  function rowOfPage(page, rowIndex) {
    const rows = page.children.filter(isFrame);
    return rows[rowIndex] || addShotRow(page);
  }
  function reflow(board, cards, preset2) {
    const perPage = shotsPerPage(preset2);
    cards.forEach((card, index) => {
      const pageIndex = Math.floor(index / perPage);
      if (pageIndex === board.length) board.push(addOverflowPage(board, preset2));
      const row = rowOfPage(board[pageIndex], Math.floor(index % perPage / preset2.columns));
      const columnIndex = index % preset2.columns;
      if (row.children[columnIndex] !== card) row.insertChild(columnIndex, card);
    });
  }
  function numberNodeOf(card) {
    return card.findOne(
      (node) => node.type === "TEXT" && NUMBER_NAMES.includes(node.name)
    );
  }
  function firstShotNumber(card) {
    const node = numberNodeOf(card);
    return node && parseInt(node.characters, 10) || 1;
  }
  async function renumber(cards, firstNumber) {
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
  function revealIfOffscreen(card, page) {
    const box = card.absoluteBoundingBox;
    const view = figma.viewport.bounds;
    const isVisible = box !== null && box.x >= view.x && box.y >= view.y && box.x + box.width <= view.x + view.width && box.y + box.height <= view.y + view.height;
    if (!isVisible) figma.viewport.scrollAndZoomIntoView([page]);
  }
  async function insertShots(request) {
    const shots = selectedShots();
    const preset2 = shots && presetOfCard(shots.first);
    if (!shots || !preset2) return null;
    await loadTemplateFonts();
    const anchor = request.side === "before" ? shots.first : shots.last;
    const board = findBoardPages(pageOfCard(anchor));
    const pageCountBefore = board.length;
    const cards = [];
    board.forEach((page) => cards.push(...cardsOfPage(page)));
    const firstNumber = firstShotNumber(cards[0]);
    const shotCount = request.unit === "pages" ? request.count * shotsPerPage(preset2) : request.count;
    const newCards = Array.from(
      { length: shotCount },
      () => addCard(anchor.parent, preset2, firstNumber)
    );
    const position = cards.indexOf(anchor) + (request.side === "after" ? 1 : 0);
    cards.splice(position, 0, ...newCards);
    reflow(board, cards, preset2);
    await renumber(cards, firstNumber);
    const nextAnchor = request.side === "after" ? newCards[newCards.length - 1] : newCards[0];
    figma.currentPage.selection = [nextAnchor];
    revealIfOffscreen(nextAnchor, pageOfCard(nextAnchor));
    return {
      shotNames: newCards.map((card) => card.name),
      newPageCount: board.length - pageCountBefore
    };
  }

  // src/code.ts
  figma.showUI(__html__, { width: 300, height: 640, themeColors: true });
  function postSelection() {
    figma.ui.postMessage({ type: "selection", shots: describeSelection() });
  }
  function plural(count, noun) {
    return `${count} ${noun}${count === 1 ? "" : "s"}`;
  }
  function describeInsert({ shotNames, newPageCount }) {
    const first = shotNames[0];
    const last = shotNames[shotNames.length - 1];
    const shots = shotNames.length === 1 ? first : `${shotNames.length} shots, ${first} to ${last}`;
    const pages = newPageCount > 0 ? `, added ${plural(newPageCount, "page")}` : "";
    return `Inserted ${shots}${pages}`;
  }
  async function handleMessage(message) {
    switch (message.type) {
      case "ready":
        figma.ui.postMessage({ type: "init", presets: PRESETS, limits: LIMITS });
        postSelection();
        return;
      case "create": {
        const pages = await createStoryboard({
          ratio: message.ratio,
          shots: message.shots,
          title: message.title || "Storyboard"
        });
        figma.notify(
          `Created ${plural(message.shots, "shot")} at ${message.ratio} on ${plural(pages.length, "page")}`
        );
        break;
      }
      case "insert": {
        const result = await insertShots(message);
        if (!result) {
          figma.notify("Select a shot or a storyboard page to insert next to it");
          return;
        }
        figma.notify(describeInsert(result));
        break;
      }
      case "clear-hints": {
        const { cleared, darkened } = await clearHints();
        figma.notify(
          cleared + darkened === 0 ? "No hints to clear here" : `Cleared ${plural(cleared, "hint")}, darkened ${plural(darkened, "filled field")}`
        );
        break;
      }
    }
    figma.commitUndo();
  }
  figma.on("selectionchange", postSelection);
  var queue = Promise.resolve();
  figma.ui.onmessage = (message) => {
    queue = queue.then(() => handleMessage(message)).catch((error) => {
      figma.notify(`Plugin stopped: ${error.message}`, { error: true });
    });
  };
})();
