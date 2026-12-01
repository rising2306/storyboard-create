# Storyboard Create

A Figma plugin that lays out storyboard pages in three aspect ratios. Each page holds 8 shots, in 4 columns and 2 rows.

| Ratio | Image | Page | Page shape |
| --- | --- | --- | --- |
| 16:9 | 400 × 225 | 1752 × 1239 | Landscape, A-series proportions |
| 9:16 | 288 × 512 | 1304 × 1844 | Portrait, A-series proportions |
| 1:1 | 320 × 320 | 1432 × 1432 | Square |

## Install in Figma

1. Open Figma Desktop. Unpublished plugins can only be imported from the desktop app.
2. Open a design file and go to **Plugins → Development → Import plugin from manifest…**
3. Choose `manifest.json` in this folder.
4. Run it from **Plugins → Development → Storyboard Create**.

`dist/code.js` is already built, so nothing needs to be installed to use the plugin.

## Create a storyboard

- Pick a ratio, enter the number of shots and a name, then press **Create**. Past 8 shots the plugin starts a new page and the numbering carries on.
- New pages land to the right of what is already on the canvas, so no layer gets covered.
- Paste sketches into the **Image** frame. It crops them to the ratio.
- The details use auto layout. Long text grows its row and the page, and nothing overlaps.

## Insert shots

Select a shot, a layer inside a shot, a row or a page on the canvas. Set how many **Pages** or **Shots** to add, then press **Before** or **After**. With a whole page selected, these mean before its first shot and after its last.

- Later shots move along and are renumbered. Their text and pasted images stay with them.
- A full page pushes its last shots onto the next page. Past the last page the plugin adds new pages to the right, clear of other layers.
- One page is 8 shots. Inserting pages in the middle of a page adds those 8 shots at that point, so the shots after it move to the same spot on a later page.
- The far end of the new shots stays selected, so pressing the same button again carries on from there.
- Each insert is one Cmd+Z step.
- A number you typed by hand, such as `03A`, is kept.

The plugin recognises a shot by its `Image` layer, and pages of one board by frame names such as `Storyboard 16:9, page 2`. So:

- Renaming `Image` stops that shot from being found.
- Renaming a page frame makes it a board of its own. Other pages stop renumbering with it, and overflow goes to a new page.
- Creating a board with a name already in use adds a suffix, such as `Storyboard 16:9 (2), page 1`, so the two never mix.

Boards made before the plugin went English still work. Their Vietnamese layer and frame names are recognised, but shots added to them use the current English template.

## Clear hints

Text typed over a hint keeps the hint's grey. When a board is finished, press **Clear hints** to remove the hints nobody filled in and darken what you typed. It acts on the selection, or on the whole Figma page when nothing is selected.

## Shot fields

Fields follow how a shot is read: what we see, how it is filmed, what we hear, why it exists.

| Group | Fields |
| --- | --- |
| Header | Shot number, Scene, Duration |
| Picture | Description, Focal Point |
| Camera | Shot size, Angle, Movement |
| Sound | Voice, SFX / Music |
| Intent | Goal |

## Change the template

Field names, hints, line counts, colours, type sizes and dimensions all live in `src/template.ts`. Rebuild after editing:

```bash
npm install
```

```bash
npm run build
```

Use `npm run watch` to rebuild on save, and `npm run typecheck` to check against the Figma API types.

## Icon

`assets/icon.svg` is the source. `assets/icon-128.png` is the file to upload, and `assets/icon-512.png` is a larger copy for other uses. Figma takes the icon in the **Choose some images** step of the Publish plugin dialog, so it appears once the plugin is published.
