import { clearHints, createStoryboard } from './build';
import { InsertRequest, InsertResult, describeSelection, insertShots } from './insert';
import { LIMITS, PRESETS, RatioId } from './template';

type UiMessage =
  | { type: 'ready' }
  | { type: 'create'; ratio: RatioId; shots: number; title: string }
  | ({ type: 'insert' } & InsertRequest)
  | { type: 'clear-hints' };

figma.showUI(__html__, { width: 300, height: 640, themeColors: true });

function postSelection(): void {
  figma.ui.postMessage({ type: 'selection', shots: describeSelection() });
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function describeInsert({ shotNames, newPageCount }: InsertResult): string {
  const first = shotNames[0];
  const last = shotNames[shotNames.length - 1];
  const shots = shotNames.length === 1 ? first : `${shotNames.length} shots, ${first} to ${last}`;
  const pages = newPageCount > 0 ? `, added ${plural(newPageCount, 'page')}` : '';
  return `Inserted ${shots}${pages}`;
}

async function handleMessage(message: UiMessage): Promise<void> {
  switch (message.type) {
    case 'ready':
      figma.ui.postMessage({ type: 'init', presets: PRESETS, limits: LIMITS });
      postSelection();
      return;
    case 'create': {
      const pages = await createStoryboard({
        ratio: message.ratio,
        shots: message.shots,
        title: message.title || 'Storyboard',
      });
      figma.notify(
        `Created ${plural(message.shots, 'shot')} at ${message.ratio} on ${plural(pages.length, 'page')}`,
      );
      break;
    }
    case 'insert': {
      const result = await insertShots(message);
      if (!result) {
        figma.notify('Select a shot or a storyboard page to insert next to it');
        return;
      }
      figma.notify(describeInsert(result));
      break;
    }
    case 'clear-hints': {
      const { cleared, darkened } = await clearHints();
      figma.notify(
        cleared + darkened === 0
          ? 'No hints to clear here'
          : `Cleared ${plural(cleared, 'hint')}, darkened ${plural(darkened, 'filled field')}`,
      );
      break;
    }
  }
  figma.commitUndo();
}

figma.on('selectionchange', postSelection);

// One at a time: a double click must not interleave two inserts while fonts load.
let queue = Promise.resolve();

figma.ui.onmessage = (message: UiMessage) => {
  queue = queue
    .then(() => handleMessage(message))
    .catch((error: Error) => {
      figma.notify(`Plugin stopped: ${error.message}`, { error: true });
    });
};
