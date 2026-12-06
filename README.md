# PDF ink

**Handwritten annotation for PDFs inside Obsidian.** Pen, highlighter, shapes, text,
two erasers, lasso select — and blank pages you can add anywhere in the document.

[![release](https://img.shields.io/github/v/release/specialseeds/pdf-ink?display_name=tag&sort=semver)](https://github.com/specialseeds/pdf-ink/releases/latest)
[![downloads](https://img.shields.io/github/downloads/specialseeds/pdf-ink/total)](https://github.com/specialseeds/pdf-ink/releases)
[![licence](https://img.shields.io/badge/licence-0BSD-blue)](LICENSE)

The source PDF is never modified. Annotations live in a sidecar JSON file beside it,
recorded in PDF coordinates rather than pixels, so they stay put at any zoom, on any
screen, on any device. When you want something shareable, export a flattened copy — or
one whose strokes are still editable in Acrobat and Preview.

Works on desktop and on mobile.

---

## Opening PDFs

PDFs open straight into the ink view. Obsidian's built-in viewer is still there:
**Open in Obsidian's viewer** in a tab's menu, or the **Open current PDF in Obsidian's
viewer** command, switches the tab back to it.

Prefer the built-in viewer as the default? Turn off **Use as the default PDF viewer**
in settings and open the ink view per file instead. Disabling the plugin hands PDFs
back to the built-in viewer too.

## Install

Not yet in the community plugin browser.

**With [BRAT](https://github.com/TfTHacker/obsidian42-brat)** — add
`specialseeds/pdf-ink` as a beta plugin and BRAT will keep it updated.

**By hand** — download `main.js`, `manifest.json` and `styles.css` from the
[latest release](https://github.com/specialseeds/pdf-ink/releases/latest) into
`<vault>/.obsidian/plugins/pdf-ink/`, then enable **PDF ink** in
**Settings → Community plugins**.

Requires Obsidian 1.7.2 or later.

## Getting started

Open a PDF. It opens in the ink view, ready to write on.

With the default viewer setting off, run **PDF ink: Annotate current PDF** from the
command palette, or right-click the PDF in the file explorer and choose **Annotate
with ink**. The current tab becomes the ink view. `Cmd`/`Ctrl`-click the menu item to
open it in a new tab instead; the back button returns the tab to the built-in viewer.

## Creating a PDF

The **Create new PDF** button in the left ribbon makes a fresh PDF and opens it ready
to write on — a notebook of your own rather than a document to annotate.
Right-click a folder and choose **New PDF** to make one there, or run **Create new
PDF** from the command palette.

New PDFs are named `Untitled.pdf`, `Untitled 1.pdf` and so on, and land where
Obsidian puts new notes. Their page size (Letter or A4) and ruling are set under
**Creating files** in settings. The ruling is part of the PDF, so it reads the same in
any viewer, and pages you add to the notebook later take the same ruling.

## Notebooks

A notebook is a `.inknote` file: pages to write on with no PDF behind them. The
**New notebook** button in the left ribbon makes one and opens it, with one Letter page
ruled as a 5 mm grid. Right-click a folder and choose **New notebook** to make one
there, or run **New notebook** from the command palette. Notebooks are named
`Untitled.inknote`, `Untitled 1.inknote` and so on, and land where Obsidian puts new
notes.

Write near the bottom of the last page and the next page is added for you. A single
undo takes back both the writing and the page it added. Every other page tool works as
it does in a PDF: insert pages anywhere, re-rule them, or delete them. If you delete
every page, the notebook offers to add one back.

The notebook file holds the ink itself, in the same format as a PDF's sidecar, so there
is nothing beside it to keep track of. Export turns it into a PDF in the `annotated`
folder beside it.

> **Obsidian Sync:** `.inknote` is not a file type Obsidian Sync carries by default.
> Turn on **Sync all other types** under **Settings → Sync → Selective sync**, or notebooks
> will stay on the device that made them.

## Scratch ink on notes

For marking up a Markdown note while you read it: highlight a line, circle a word,
then let it go. Tap the **highlighter** button in a note's header (or run **Scratch
highlighter on this note**) and draw over the note with the pencil or the mouse.
Fingers still scroll. A bar at the top has four highlighter colours, a red pen, an
eraser, undo, clear, and **Done**, which stops drawing and leaves the ink showing.

- Highlights sit behind the text, so the words stay crisp, in light and dark themes.
- A highlighter sweep along a line of text straightens into one clean bar.
- Ink stays with the text it was drawn on as the note scrolls, as maths and pictures
  render, and as you type above it. Reading view and editing view each keep their own.
- The stylus eraser (the Pencil's eraser button, or a pen's eraser end) erases.

Scratch ink is **never saved**. Nothing is written to the note or anywhere else, and
it is gone as soon as the tab shows another file or closes, or Obsidian quits.

## Light and dark pages

The sun button in the top bar switches notebook and added pages between **light** and
**dark** paper. Each tab remembers its own choice. A tab that has never been switched
follows Obsidian's theme.

| | Paper | Grid | Base ink |
|---|---|---|---|
| Light | `#FFFFFF` | `#D5E1EC` | `#1A1A1A` |
| Dark | `#1E1E1E` | `#2C3A4A` | `#FFFFFF` |

Only **base ink** changes with the theme: anything you wrote in near black or near
white is drawn in the theme's base ink, so black handwriting reads as white on dark
paper. Every other colour is drawn exactly as you chose it. Nothing is rewritten; the
theme only changes how the page is drawn.

Pages of a PDF stay as the PDF has them, white as a rule, so ink on them always uses the
light mapping, even in a dark tab. On dark paper the highlighter brightens what is under
it instead of darkening it, so it stays visible.

All six colours can be changed under **Page themes** in settings, each with its own
reset. A warning appears if base ink has too little contrast against its paper.
Changes show in open tabs at once.

## Moving around

The bar along the top carries the same controls as Obsidian's own PDF viewer, in the
same order — page navigation, a page number you can type into, zoom, and fit width or
fit height. The ink tools live in a separate floating palette so the two never compete
for room on a tablet.

The leftmost button opens a panel with **page thumbnails** and the PDF's **outline**.
Thumbnails include pages you have added, drawn with their ruling, so the panel shows
the document as it will export rather than the source file. Outline entries jump to
the right page even when you have inserted pages above it.

### Finding text and following links

**Find in PDF** (the magnifier in the top bar, `Mod+F`, or the command) searches the
PDF's own text. Every match is highlighted, the first one at or after the page you are
on is shown straight away, and `Enter` / `Shift+Enter` or the arrows step through the
rest. Matching ignores case, accents and ligatures, and finds phrases broken across
lines. Highlights are never saved and never exported.

The PDF's own **links** work too: tap one with a finger (once a pen has been used, so
fingers are not drawing), or `Ctrl`/`Cmd`+click it with a mouse. A link within the
document jumps there and offers **Back to page N** to return; a web or mail link
opens outside Obsidian. The pen always draws, over links or not.

### Linking to other files

Type a wikilink into a text box (`[[Note]]`, `[[Worksheet 3.pdf]]`,
`[[Worksheet 3.pdf#page=2]]`, `[[Note#Heading|alias]]`) and it links this PDF or
notebook to that file, as a link in a note would:

- The box shows the alias, or the file's name, underlined in the link colour. Editing
  the box shows the brackets again.
- Tap it with a finger, `Ctrl`/`Cmd`+click it, or click it in reading mode to open the
  target. Hold `Ctrl`/`Cmd` over it for a page preview.
- The **graph view** draws a line from the PDF or notebook to the target (turn on
  **Attachments** in the graph's filters to see PDFs). A link to a file that does not
  exist yet shows as an unresolved link.
- Renaming the target updates the text in the box, when Obsidian's **Automatically
  update internal links** is on.
- In an exported PDF the link is drawn without brackets, with a link annotation that
  opens the target in this vault through an `obsidian://` URI. That URI includes
  the vault's name and the target's path.

The **Backlinks** pane does not list a PDF or notebook as linking to a note.
Obsidian's Backlinks pane only searches markdown files and file types with their own
built-in link support (such as Canvas), so the graph is where these links show.

## Tools

| Tool | What it does |
|---|---|
| **Pen** | Freehand ink at a constant width. |
| **Highlighter** | Flat, translucent ink that multiplies with the page, so text reads through it. |
| **Shapes** | Line, arrow, rectangle, ellipse, equilateral triangle, 2D and 3D axes, in solid, dashed or dotted line. |
| **Text** | A resizable text box with wrapping. |
| **Eraser** | Whole-stroke, or a sized rubber that cuts strokes into fragments: the two buttons under the tools switch between them. |
| **Select** | Lasso or click, then move (onto another page too), scale, rotate, recolour, duplicate or reorder. |
| **Insert image** | Choose a picture, or paste or drop one onto the page. It is saved in an `images` folder beside the file and lands selected. |

The tool palette is a vertical column in the top corner of the page, so tools are under
the hand that is not holding the pen, and stay put when a group of buttons changes
height. Put it on the **left** or the **right** in
settings.

Colours sit on the palette: four to hand, twelve more behind the chevron, and a native
colour picker for anything else. A colour applies to the active tool, and each tool
remembers its own. With something selected, picking a colour recolours the selection
in one undoable step. Stroke size is behind the button showing the current value.

### Drawing

Ink stays on the page. A stroke that runs off the edge is cut there, and one that
leaves and comes back is kept as separate pieces. Shapes and text boxes stop at the
edge, and a selection cannot be scaled or rotated off it. Dragged onto another page,
a selection moves to that page; held near the top or bottom of the view, the
document scrolls so a page further away can be reached.

**Reading mode** (the book button, or the *Toggle reading mode* command) shows the
ink without the palette. Nothing draws: the pen and fingers scroll, and a tap follows
a link.

Ink is drawn at a constant width with every input — stylus, mouse or finger. Pressure
is ignored, so a line drawn as lightly as the pen can register is as solid as a firm
one. Strokes made with earlier versions are drawn and exported the same way.

**Palm rejection** is on by default: once a stylus has been seen, touches scroll the
document instead of drawing, so a hand resting on the page does no harm. Whether a
stylus has been used is remembered, so rejection is armed from the first touch in a new
tab rather than only after the pen lands. Turn it off in settings if you have no stylus
and want every touch to draw.

On iPad, the Apple Pencil draws and never scrolls, while fingers scroll and never
draw. A hand resting on the page no longer interrupts a stroke, and if iPadOS hands
the pencil's touch to the scroller mid-stroke, the stroke carries on rather than
disappearing.

### Switching tools without putting the pen down

**Tap two fingers** anywhere on the document to switch to the eraser, and tap again
to go back to whatever you were using. The gesture is told apart from a pinch by the
fingers' spread changing, and from a pan by their centre moving, so neither is
affected — and finger taps are ignored while the pen is on the page, just after it
lifts, and when a contact is as wide as a palm. The tool it switched to is named
briefly on screen.

A tap has 800 ms to land and lift by default. If yours are missed, raise **Two-finger
tap window** in settings (300 to 2000 ms).

Picking any other tool drops the current selection.

> **The Apple Pencil's own double-tap cannot be used.** Squeezing or double-tapping
> the barrel is delivered to native code through `UIPencilInteraction`. It never
> reaches the web view Obsidian renders in, so there is no event for a plugin to
> listen to — this plugin's own input log records nothing at all while the barrel is
> tapped. Nothing a plugin can do will change that; it would have to come from
> Obsidian itself.

## Adding pages

Three ways in:

- **Hover between two pages** and a **+** appears in the gap. Click it to slip a new
  sheet in there.
- **Right-click a page** for **Insert page above**, **Insert page below**, the ruling
  and **Delete page**.
- **Use the toolbar** — the buttons at the right-hand end of the top bar insert a page
  above or below the one in view, open **Page options** (the same menu as a
  right-click), and export. This is the easy way in on a tablet, where there is no
  hover and no reliable long-press menu.

A new page takes the size of the page above it, and its ruling too when that page is one
you added — so extending a PDF into a notebook is one click per sheet. Right-click a page
you added to re-rule it or delete it.

| Ruling | |
|---|---|
| **Blank** | Nothing. |
| **Lined** | Horizontal rules at 8 mm, 7.5 mm or 10 mm. |
| **Grid** | 5 mm squares. |
| **Dot grid** | 5 mm dots. |

Deleting a page takes its annotations with it, and a single undo brings back both.

Pages of the source PDF cannot be deleted, reordered or re-ruled — the original file is
never touched. Pages you add live entirely in the sidecar until you export.

## Keyboard

| Shortcut | Action |
|---|---|
| `Mod+Z` | Undo |
| `Mod+Shift+Z` | Redo |
| `Escape` | Deselect, or commit an open text box |
| `Delete` / `Backspace` | Delete the selection |
| `Mod+F` | Find in PDF |

These are scoped to the ink view, so they never shadow Obsidian's own shortcuts
elsewhere. There is deliberately no eraser key.

Zoom with `Ctrl`/`Cmd` and the scroll wheel, a two-finger pinch, or the toolbar.

The **lock** beside the zoom buttons holds the zoom where it is: pinches, scroll-wheel
zoom and the zoom buttons all leave it alone, and two fingers pan instead. It is
remembered across tabs. A fit mode still
re-fits when the pane is resized.

The **scroll lock** beside the fit buttons holds scrolling to one direction. **Lock
left and right** scrolls only up and down, however crooked the swipe, which suits
reading down a PDF; **Lock up and down** scrolls only left and right, for panning
along a board. It applies to fingers, the trackpad and the scroll wheel, and is
remembered across tabs.

## Exporting

Press the export button at the end of the top bar, or run **PDF ink: Export
annotated PDF**. You are asked whether to export light or dark pages, with your last
choice preselected. Turn off **Ask for theme on export** to always use the last choice.
The theme applies exactly as on screen: added and notebook pages get its paper, grid and
base ink, and pages of the original PDF keep their light mapping.

Anything you have just drawn is saved first, so it is included. The
result goes into an **`annotated`** folder beside the original, created the first time,
with a configurable suffix on the name. You are asked before an earlier export is
replaced. The source
PDF is only ever read.

Two modes, in settings:

- **Flatten into the page** — annotations become page content. Identical in every
  viewer, and not editable afterwards.
- **Keep strokes editable** — strokes are written as real PDF `/Ink` annotations, so
  they stay selectable and editable in Acrobat and Preview. Each carries an appearance
  stream, so it still renders in viewers that do not synthesise one. Shapes and text are
  flattened in both modes.

Pages you added are spliced into the exported file exactly where they sit on screen,
ruling and all. Every original page keeps its own size and its place relative to the
others.

Text is exported with a bundled subset of **Noto Sans**, measured with the embedded font
so the line breaks match what you saw. Greek letters, `µ` and `±` survive intact.

## Where annotations live

Beside the PDF, as `<name>.pdf.ink.json`:

```json
{
  "version": 4,
  "pages": { "pdf:0": [ { "type": "stroke", "...": "..." } ] },
  "insertedPages": []
}
```

- Coordinates are in **PDF user space**, not pixels, so they are independent of zoom,
  device pixel ratio and page rotation.
- Annotations are filed under a page's **identity** — `pdf:0` for the first page of the
  document, `ins:<uuid>` for a page you added — never its position, so inserting a page
  cannot move anyone else's ink. Older sidecars are upgraded on load.
- A page you added is a record in `insertedPages` holding its position, size and ruling.
  Its position is "after this original page" plus a fractional sort key rather than a
  number, so two devices adding a page at the same spot both keep theirs.
- The sidecar follows the PDF when it is renamed or moved, and goes to the trash with it
  when it is deleted.
- The file is compact JSON, with stroke points kept to a hundredth of a point. Sidecars
  written by earlier versions are rewritten in this form the next time they are opened.
- Saves wait for a two-second pause in writing, and are flushed when the view closes,
  so nothing is lost on a tab switch.
- Writes go through a temp file and a rename. One `.bak` holds the sidecar as it was
  when the PDF was opened. If a save is interrupted, the next load recovers from the
  `.tmp`, or from the `.bak` if the temp file is incomplete.

### Syncing

Two devices editing the same PDF are merged item by item and page by page: the newer
edit wins, and deletions are tombstones so a stale copy cannot resurrect them.
Sync conflict files are merged in and moved to the trash when the PDF is opened —
including the numbered copies iCloud Drive makes, such as `paper.pdf.ink 2.json` or
`paper.pdf.ink.json 3.bak`. Tombstones are dropped after 90 days.

Notebooks merge the same way. Conflict copies that say so, such as
`Notes (conflict).inknote`, are merged in and moved to the trash. iCloud's numbered
copies, such as `Notes 2.inknote`, are never merged without asking. Every notebook
carries an identity of its own, and when a numbered copy turns up with the same
identity as the notebook you have open, you are asked whether to **Merge** it (it is
merged, then moved to the trash) or **Keep separate** (it is given an identity of its
own and you are not asked about it again). A notebook you simply named `Notes 2` has
a different identity, so it is never asked about.

A notebook is written in place rather than renamed, since it is the file you have open.
It keeps the same `.tmp` and `.bak` beside it, and is recovered from them if it is ever
left unreadable.

A sidecar written by a newer version of the plugin is never overwritten — the view says
it cannot read it and refuses to save over it.

## Settings

- Whether the ink view is the **default PDF viewer**.
- Whether the **zoom is locked**.
- Default **zoom**, and how many pages to keep rendered either side of the view.
- **Palm rejection** on or off.
- Default **colour** and **width** per tool, and the default text size.
- Default eraser **mode**, whole-stroke reach and sized radius.
- Export **mode** and filename **suffix**, and whether to **ask for a theme** on export.
- **Page themes**: paper, grid and base ink for light and dark pages.
- Page size and ruling for **new PDFs**.
- **Tool palette side**, left or right.
- **Input diagnostics**, for reporting a problem with a pen or tablet.
- **Show ink links in graph and backlinks**: whether text box links go into Obsidian's
  link index. Off removes every entry the plugin added.

### Input diagnostics

Turning this on overlays a live log of what the touchscreen and stylus are actually
reporting — pointer types, pressure, how many fingers landed, and why a tap was or
was not recognised — with a **Copy** button.

Input behaviour differs between devices in ways that cannot be reproduced at a desk,
so if a pen or a gesture misbehaves, switching this on, reproducing it and pasting
the log into an issue is by far the most useful thing you can send.

## Limitations

- There is no text selection or copying: the viewer draws pages rather than laying
  out a selectable text layer over them. Search reads the text without one.
- A scanned PDF with no text layer has nothing to find.
- Undo history does not survive switching tabs, because Obsidian unloads backgrounded
  views. Your annotations do survive — only the ability to undo them is lost.
- Sized-erasing a shape converts it to pen strokes. Dash patterns and fills do not
  survive that conversion.
- Pages of the source PDF cannot be deleted, reordered or rotated.
- `main.js` is around 1.5 MB, because `pdf-lib` and `@pdf-lib/fontkit` are bundled for
  export.

## Development

```bash
npm install
npm run dev     # watch build
npm test        # vitest
npm run lint
npm run build   # typecheck + production bundle
```

Pure geometry, serialisation, merging and layout live in `src/core/` and are unit
tested. `src/ui/` holds the view and its overlays, `src/pdf/` the pdf.js and pdf-lib
layers, and `src/commands/` the palette entries.

To develop against a vault, symlink the repo into it:

```bash
ln -s /path/to/pdf-ink /path/to/vault/.obsidian/plugins/pdf-ink
```

Then enable **PDF ink** in **Settings → Community plugins**. With the
[Hot Reload](https://github.com/pjeby/hot-reload) plugin installed, `npm run dev`
reloads it on every build.

Releases are cut by pushing a tag matching `manifest.json`'s version, with no leading
`v`. The workflow builds the plugin and attaches `main.js`, `manifest.json` and
`styles.css` to the release.

## Licence

Code: [0-BSD](LICENSE). The bundled Noto Sans subset is used under the SIL Open Font
License — see [src/assets/NotoSans-LICENSE.txt](src/assets/NotoSans-LICENSE.txt).
