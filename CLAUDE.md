# pdf-ink: Obsidian plugin for pen annotation on PDFs

## Invariants (never violate)
- Never modify the source PDF. Annotations live in `<file>.ink.json` beside it.
- All stroke points are stored in PDF user space (points, y up), obtained via
  pdf.js `viewport.convertToPdfPoint`. Never store screen or canvas pixels.
- No Node or Electron APIs (fs, path, require). Use `app.vault` only. Must run on mobile.
- Use Obsidian's `loadPdfJs()`; do not bundle a second pdf.js.
- Export uses pdf-lib on the original bytes. Every original page keeps its size and
  its relative order; the only pages the output adds are inserted pages, spliced in
  at the positions their records describe.

## Stack
TypeScript, esbuild (sample plugin config), pdf-lib, perfect-freehand.

## Identity
- Author and GitHub owner: specialseeds (github.com/specialseeds). Use that handle
  everywhere — manifest, package.json, README, LICENSE, workflows. Never write any
  other account name or email into the repo, including one picked up from the git
  config or the environment.
- Export quality (src/core/export-quality.ts, super low to ultra high) stays vector
  at every level: it simplifies ink outlines, rounds coordinates and resamples
  pictures, never rasterises a page. Ultra is the exact geometry. The dialog's size
  is the real file, built in memory, and exporting that choice reuses those bytes.
## Data schema (version 7)
{ version: 7, pages: { [pageKey]: Item[] }, insertedPages: InsertedPage[],
  docId?, layout?: "board", base?: { hash }, header?: { createdAt, dateFormat? } }
PageKey = "pdf:<0-based index>" for a page of the source PDF
        | "ins:<uuid>"          for an inserted page
Item = Stroke | Shape | TextBox | Path | Image, all coordinates in PDF user space
Base  = { id, type, color, opacity, rotation, z, updatedAt, deletedAt? }
Stroke  = Base & { type: "stroke", tool: "pen"|"highlighter", width, points: [x,y,p][],
                   dynamic?: true }
Shape   = Base & { type: "shape", kind: ShapeKind, box: {x,y,w,h}, width, fill: null|color,
                   dash?: "dashed"|"dotted" }
ShapeKind = "line" | "arrow" | "rect" | "ellipse" | "triangle"
          | "axes2d_q" | "axes2d_c" | "axes3d_c" | "graph"
TextBox = Base & { type: "text", box: {x,y,w,h}, text, fontSize }
Path    = Base & { type: "path", d, strokeWidth?, highlight? }
  d = SVG-style path data, absolute M, L, C, Z only, in PDF user space
Image   = Base & { type: "image", box: {x,y,w,h}, src }
  src = vault path of a PNG or JPEG file; the picture is never stored in the JSON
InsertedPage = { id, afterPdfPage, sortKey, template, size: {width,height},
                 origin?: {x,y}, updatedAt, deletedAt? }
  origin = the page's bottom-left corner in PDF space, (0, 0) when absent
PageTemplate = "blank" | "lined" | "lined7.5" | "lined10" | "grid5" | "dot"
- Items are keyed by page identity, never by position. An index cannot survive an
  insertion: putting a page before page 3 would re-home every annotation after it.
  Migrate v1, v2 and v3 sidecars by rewriting the numeric key as "pdf:<n>".
- Page order is derived, never stored: inserted pages sit after `afterPdfPage`
  (-1 means before the first page), ordered by `sortKey` and then by `id`.
  src/core/pages.ts owns this; the viewer and the exporter both go through it, so
  they cannot disagree about what page 4 is.
- `sortKey` is a fractional index (src/core/fracindex.ts), not a position. Two
  devices inserting into the same gap compute the *same* key from the same
  neighbours, so both pages survive a merge and the `id` tiebreak orders them
  identically on both. Inserting between two pages that already share a key is not
  possible, so the new page goes after the tied run instead.
- Merge page records by id with the same rule as items: newest `updatedAt` wins, a
  tombstone wins an exact tie, and tombstones are pruned on the same 90-day window.
- Deleting a page tombstones the page and every item on it as ONE history
  operation, so a single undo restores both. A page that came back empty would be
  worse than no undo at all.
- Only inserted pages can be deleted, re-ruled, turned or moved. The source PDF is never
  modified and there is no record that could represent a missing original page.
  Moving a page (`movedPage` in src/core/pages.ts) changes only its `afterPdfPage`
  and `sortKey`, as one undoable page edit; original pages keep their order.
- Portrait/landscape (`reorientedPage` in src/core/pages.ts) swaps the page's sides
  as one undoable page edit, keeping its top-left corner (the origin takes up the
  height change). No item moves; ink past the new edge is kept and shows again
  when turned back.
- Every template has ONE geometry function in src/core/templates.ts returning lines
  and dots in PDF space. Canvas rendering and pdf-lib export both consume it.
- Grid level of detail is screen only: below 8 px spacing only every 5th grid line
  or dot (counted from the left and top, which a growing board moves only by whole
  multiples of five cells) is
  drawn, and minor lines fade in by 16 px. Export always draws the full grid.
- An inserted page has no pdf.js page, so it gets a synthetic PageViewport
  (src/core/page-viewport.ts) that behaves exactly like pdf.js's for an unrotated
  page. Everything downstream converts coordinates through a viewport as usual.
- Every shape kind has ONE geometry function in src/core/shapes.ts returning
  path commands in PDF space. Canvas rendering and pdf-lib export both consume it.
- Path geometry has ONE function, `pathGeometry` in src/core/path.ts, which the
  canvas renderer and the pdf-lib exporter both draw. A path is filled unless it
  has `strokeWidth`; `highlight` puts it on the highlighter layer and blend. Lasso
  transforms bake into its points (rotation stays 0), recolour changes `color`,
  the stroke eraser hits it, and the sized eraser removes it WHOLE, never cuts it.
- A v4 file reads as v5 unchanged; only its version is bumped on the next save.
  Likewise a v5 file reads as v6, and a v6 file as v7, unchanged. v6 exists so an
  older build, which would drop an image it cannot parse and save without it,
  refuses the file; v7 does the same for the graph shape.
- A graph shape is 5 mm squares (`GRAPH_CELL`) counted from its box's top-left
  corner. The squares never change size: drawing and every lasso resize snap the
  box to whole squares (`snapGraphBox`), so enlarging one adds squares.
- An arrowhead is added on to the end of its line: the line stops at the head's
  base (`headedLine`), so the point is the last thing drawn and no round cap
  shows past it. The tip stays at the box edge.
- A shape's line style is applied by `shapeGeometry` (absent `dash` is solid), so
  screen and export agree. It breaks every stroked part except those dashed by
  construction (the into-page 3D axis); filled arrowheads are never broken.
- An image is saved in an `images` folder beside its PDF or notebook (as exports
  go in `annotated`; `imagePathFor` numbers a taken name, never replaces), converted
  to PNG unless it is PNG or JPEG, since those are what a PDF embeds. A moved
  picture is found again by file name. It keeps its own colours under every theme,
  has no colour palette, no eraser touches it (only Delete from a selection), and
  transcription ignores it (`segmentPage` and the raster skip it).
- A lasso selection dragged onto another page is moved as ONE `replace`: the
  originals are tombstoned and copies with NEW ids are added there, because items
  merge page by page and one id on two pages would be ambiguous.
- Reading mode (per tab, in the workspace state) hides the ink palette and makes
  every pointer scroll and tap links; nothing writes, erases or undoes.
- Migrate v1 (strokes only) and v2 (no timestamps) sidecars on load. Items from an
  older file are stamped updatedAt = 0, so any genuine remote edit beats them.
- Deletion is a tombstone (deletedAt), never a splice: a removal that left no
  trace would be resurrected by another device's stale copy.
- On load, and before every write, merge the file on disk item by item: newest
  updatedAt wins, and a tombstone wins an exact tie. Sync conflict copies beside
  the sidecar are merged in and trashed.
- Write sidecars through a temp file and a rename, keeping one .bak. On load,
  recover a missing sidecar from .tmp, then .bak, accepting only one that parses.
- Ignore vault modify events whose content hash matches our last write.
- Prune tombstones older than 90 days on save.
- 3D axes are right-handed: y right, z up, x out of the page (drawn down-left,
  solid and arrow-tipped; the into-page half is dashed). The out-of-page axis is
  drawn at 45 degrees and 75% of the in-plane axis length.
- There is only one 3D axes kind. A sidecar naming the removed "axes3d_q" is
  migrated to "axes3d_c" on load.
- Stroke gains optional `taper: { start: boolean, end: boolean }` (default both
  true). Eraser fragments set taper false on any end created by a cut.
- Width is constant unless a stroke has `dynamic: true`, which only pencil pen
  strokes written with "Dynamic pen thickness" on carry. Its pressure is smoothed
  at capture and curved when drawn (`dynamicPressure`, so ordinary pencil pressure
  of about 0.1 draws near the nib), and screen, hit testing and export all thin
  it through the same `strokeOutline`. The setting never changes ink already written; eraser
  fragments keep the flag.

## Notebooks (.inknote)
- A `.inknote` file IS the v4 document (same schema, no sidecar). It has no PDF, so
  every page is an inserted page in gap -1 (`afterPdfPage: -1`).
- Never rename or delete an open notebook to save it: write `.tmp`, copy the notebook
  as opened to `.bak` once per session, then `vault.modify` it in place and drop the
  `.tmp`. Recovery is by content, never by rename. An empty file is an empty
  notebook, not a corrupt one.
- Ink near the bottom of the last page appends a page in the SAME undo step as the
  ink (`InkHistory.pushJoined`), so one undo removes both.
- A notebook has `docId` (uuid), set at creation and assigned on load if missing.
  Merges keep ours; reconcile adopts a docId reassigned on disk. Any path that
  creates a notebook from another must give it a new docId (`withNewDocId`).
- `Notes 2.inknote` beside `Notes.inknote` with the SAME docId is offered for
  merging in a modal (Merge: merge then trash; Keep separate: new docId on the
  copy). Never merge a numbered copy silently; a different or missing docId is
  never asked about.

## Title header
- A notebook header (src/core/header.ts) stores only `createdAt` and an optional
  `dateFormat`. The title is ALWAYS the file's base name, never stored, so a rename
  and the header cannot disagree; renaming anywhere re-syncs page 1.
- Drawn on the first page only, screen and export alike, from ONE layout
  (`headerLayout`, OneNote's own positions): title 20 pt in base ink, date 10 pt in
  the theme's `headerMuted`, a rule in the grid colour. Ruling stays out of its band
  (`reserveHeaderBand`); a paginated import starts page 1 below it.
- The header is not an item: nothing draws on, erases, lassoes or moves it. A double
  tap on the title renames the file through the file manager; a taken or unusable
  name is refused with a notice and the title shows the old name again.
- Imported titles become headers only when the topmost text matches the file name
  AND a date line follows (`detectTitleHeader`); the migration command applies the
  same rule to existing notebooks, hiding base text with tombstones.

## Base layer (imported notebooks)
- Imported ink lives in `<name>.inknote.gz` (src/core/base-layer.ts): gzip, written
  ONCE by the importer and never rewritten by the plugin. The `.inknote` names it by
  the SHA-256 of its bytes and holds only the user's records; merge and conflict
  handling never touch the base.
- Layering is by id: a `.inknote` record with a base item's id replaces it, whatever
  the timestamps. Editing a base item is copy on write (`replaceById`/`removeById`
  in InkStore put the edit or a tombstone in the user layer). Render, hit testing
  and export all go through the combined layers.
- A tombstone over a base path is written with stub geometry, and is never pruned:
  it is all that hides the base item. With the base not read in, no tombstone is
  pruned at all.
- A base is found by hash: beside the notebook, then in its folder, then anywhere in
  the vault, and one found in another folder is offered a move back beside the
  notebook. Not found, the user layer opens alone with a notice, and the base is
  read in when it arrives. A renamed notebook's base moves with it; a deleted
  notebook's base is trashed.

## Boards
- A board never takes another page: no insert, move, delete or orientation, by
  any path (toolbar, command, gap "+", page menu); only its ruling can change.
- "New board" makes a TEMPORARY board (src/core/canvas.ts, src/ui/board-view.ts,
  src/ui/board-lifecycle.ts): an infinite canvas with no vault file. Its ink and
  pictures live in `.pdf-ink-boards/<id>/`, written only through the adapter. Its
  tab (view type `pdf-ink-board`, state `{ board: id }`) is pinned so a file never
  replaces it. Closing the tab removes the folder after a 10 s "Reopen" notice;
  the `quit` event removes every board, first stopping each one's saves so none
  lands after; a restored tab whose folder is gone closes itself; folders no tab
  shows are swept on layout ready. Plugin unload never removes one.
- "Clear the board" (toolbar and command, temporary boards only) tombstones every
  live item, pictures included, as ONE `remove`, so one undo restores it all.
- A temporary board grows on any side that ink or the settled view comes within a
  screen of, by two screens at least, always in whole multiples of five grid
  cells (`canvasStep`), so the grid and its major lines never shift. Growing left
  or up moves the page's origin and the scroll with it, never an item. Growth is
  quiet (`replacePageQuietly`, no undo step) and capped at `MAX_CANVAS_SIDE`. It
  opens at 100% in the middle of the canvas, never fit-to-page.
- What is kept from a temporary board is SENT to a notebook (new, named on the
  spot, or existing), never saved in place: `withSentPage` copies the selection
  (or everything) with NEW ids onto a new page at the notebook's end, at its
  last page's size and ruling, enlarged to fit, below the header band on a first
  page. Pictures are copied out of the hidden folder beside the notebook.
- A persistent board (existing files, and OneNote imports of wide canvases) is a
  notebook with `layout: "board"` and ONE inserted page, as wide as
  it needs to be. It never appends a page. Ink committed within 10% of the right
  or bottom edge grows that page (src/core/board.ts) in the SAME undo step as the
  ink (`resizePageJoined`, a joined `page-transform`).
- Growing down lowers the page's `origin`; it never moves items. Moving every item
  would rewrite thousands of imported paths and misplace another device's ink on
  merge. Everything that maps a page (the synthetic viewport, ruling, export
  MediaBox) honours the origin.
- Growth comes in whole multiples of the template's spacing, so the ruling under
  existing ink never shifts.
- A persistent board opens at fit-height and pans both ways. Two fingers pan while pinching.
- Export: a persistent board is one PDF page at its size. A side over 14,400 pt (PDF's limit)
  is scaled uniformly to fit, and the export notice says so.

## OneNote importer (tools/onenote-pdf-import)
- A Node command-line tool, never bundled into the plugin. It may use fs and
  pdfjs-dist (a devDependency used only by the tool and tests); the plugin still
  uses Obsidian's `loadPdfJs()` only.
- OneNote exports draw in CSS px (a 20 pt title is 26.67 units); the importer
  converts to points. The Mac export also scales the canvas down to fit the page,
  and only its text's transform says by how much; that scale is undone, per axis.
- Mac exports repeat nearly all ink on every sliced page. Each page's shift is
  found by matching repeated paths, never assumed from the clip window (the slices
  are 688.007 apart but the windows are 686 tall).
- Imported ink is `path` items in its exact exported colours, simplified to
  0.1 pt by default (`--simplify`) to keep files a sensible size.

## Transcription
- Transcripts are a hidden INDEX, never a destination: search results, opened
  transcripts (setting on) and [[X.inknote#page=N&block=BX]] links all land on the
  handwriting in the ink view. Notebooks, PDFs, sidecars and bases are never
  modified by any of it.
- Blocks (src/core/blocks.ts) are deterministic: the same items in any order give
  the same ids. Every caller uses `segmentPage`, whose 5-20 target scales with page
  area, so the render, a transcript's boxes and a live lookup agree on what B7 is.
- Transcript paths mirror the vault under the transcript folder; a notebook drops
  `.inknote`, a PDF keeps `.pdf` (src/core/transcripts.ts). Renames and moves follow,
  deletes trash; the transcript's `source` frontmatter is repointed.
- The render folder is a dot folder, so it is reached only through the vault
  adapter. When a transcript is written, its source's block boxes are copied into
  its `blocks` frontmatter, so lookups never need the renders.

## Text box links
- A `[[...]]` in a TextBox's text is a link (src/core/ink-links.ts). Nothing about
  a link is stored but the text: no schema change. Screen, hit testing and export
  all lay out the DISPLAY text (alias, or the name without brackets) through
  `layoutLinkedText`, so a box wraps as it reads. Links draw in the theme's `link`
  colour, underlined; the editor shows the raw text.
- The vault index (src/links/ink-link-index.ts) writes each source's links into
  `metadataCache.resolvedLinks`/`unresolvedLinks`, keyed by the PDF or the notebook,
  NEVER the sidecar. Those keys are ours alone (Obsidian keeps none for them). It is
  private API: guarded, try/caught, and the `inkLinksInGraph` setting turns it all
  off, removing every entry.
- Links are cached by store mtime and size in the plugin folder's `link-index.json`,
  so startup re-reads only changed files. A notebook's base beside it is read too;
  one not found is not searched for, and the entry is re-read next start.
- `resolved` is triggered once per batch, never per file. Obsidian's own `resolved`
  re-applies the entries, and nothing is triggered when they are already in place,
  which is what stops the loop.
- A target renamed with Obsidian's "Automatically update internal links" on
  rewrites the matching links (`rewriteLinks`): through the open view as one
  undoable edit, or by loading an AnnotationStore, editing and flushing, so a
  closed notebook is still written in place, never by rename.
- The Backlinks pane only scans `.md` files and extensions with a registered
  `metadataCache.linkUpdaters` entry (checked in Obsidian 1.15.1), so it never lists
  a PDF or notebook. Not patched.

## Page themes
- Theme is render-time only: never rewrite a stored colour. Only base ink (near
  black or near white, per channel) maps to the theme's base ink; every other colour
  renders exactly as stored.
- Original PDF pages always use the light mapping, whatever the view's theme.
- Default colours live in ONE place, `DEFAULT_PAGE_THEMES` in src/core/theme.ts.
  Settings store only overrides; `effectiveThemes` lays them over the defaults. The
  screen and the exporter both use the effective themes.
- Highlighter blend comes from the paper's luminance (multiply on light, screen on
  dark), never from the theme's name.

## Scratch ink on Markdown notes
- Memory only: never written to the vault, the plugin folder or the adapter. A
  note's ink is dropped when its tab shows another file or closes, and on unload.
- One layer per scrolling container (src/ui/scratch-layer.ts): the reading view's
  `.markdown-preview-view`, or the editor's `cm.scrollDOM`. Reading and editing
  each keep their own ink, since their layouts differ.
- Strokes are CSS px relative to an anchor, never absolute: in reading view the
  rendered section element under the stroke's centre (hidden while it is out of
  the DOM); in editing, the start of its line block, mapped through every change
  and placed from CodeMirror's height map (src/ui/scratch-surfaces.ts).
- The layer root has no z-index, transform or opacity: any of them would isolate
  the highlighter's blend (multiply, or screen under `.theme-dark`).
- While drawing, the pencil and the mouse draw and fingers scroll; stylus touches
  are refused to the scroller, and every touch is while a stroke is in flight.
- Every change is one undo step: a stroke, one eraser sweep, or a whole clear.

## Workflow
- Small commits per feature. Run `npm run build` and fix all type errors before finishing.
- Pure geometry and serialization logic goes in `src/core/` with unit tests (vitest).