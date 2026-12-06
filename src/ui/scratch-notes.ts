/**
 * Scratch ink on Markdown notes: temporary highlights over a note, drawn with
 * a pencil or the mouse, kept only in memory.
 *
 * A button in every note's header (and a command) turns drawing on. The ink
 * stays while that tab shows that file, through reading and editing alike (each
 * mode keeps its own, since their layouts differ), and is dropped the moment
 * the tab shows another file or closes. Nothing is written to the vault.
 */

import { EditorView } from '@codemirror/view';
import { MarkdownView, type Plugin, type TFile } from 'obsidian';
import { SCRATCH_HIGHLIGHT_COLORS } from '../core/scratch';
import { ScratchLayer, type ScratchToolState } from './scratch-layer';
import {
	EditingSurface,
	type PosAnchor,
	ReadingSurface,
	dispatchEditorUpdate,
} from './scratch-surfaces';
import { ScratchToolbar } from './scratch-toolbar';

export const SCRATCH_ICON = 'highlighter';

/** The CodeMirror view behind a Markdown view's editor. */
function editorViewOf(view: MarkdownView): EditorView | null {
	const cm = (view.editor as unknown as { cm?: unknown }).cm;
	return cm instanceof EditorView ? cm : null;
}

class ScratchSession {
	readonly file: TFile | null;
	private reading: ScratchLayer<HTMLElement> | null = null;
	private editing: ScratchLayer<PosAnchor> | null = null;
	private toolbar: ScratchToolbar | null = null;
	private drawingOn = false;

	constructor(
		readonly view: MarkdownView,
		private readonly notes: ScratchNotes,
	) {
		this.file = view.file;
	}

	get drawing(): boolean {
		return this.drawingOn;
	}

	get isEmpty(): boolean {
		return (this.reading?.isEmpty ?? true) && (this.editing?.isEmpty ?? true);
	}

	setDrawing(on: boolean): void {
		this.drawingOn = on;
		if (on && !this.toolbar) {
			this.view.contentEl.addClass('pdf-ink-scratch-view');
			this.toolbar = new ScratchToolbar(this.view.contentEl, {
				select: (state) => {
					this.notes.select(state);
				},
				undo: () => {
					this.layer()?.undo();
				},
				clear: () => {
					this.layer()?.clear();
				},
				done: () => {
					this.setDrawing(false);
				},
			});
		}
		if (!on) {
			this.toolbar?.destroy();
			this.toolbar = null;
		}
		this.sync();
	}

	/** Follow the view into reading or editing mode. */
	sync(): void {
		const reading = this.view.getMode() === 'preview';
		if (this.drawingOn) this.layer(true);
		this.reading?.setDrawing(this.drawingOn && reading);
		this.editing?.setDrawing(this.drawingOn && !reading);
		this.refresh();
	}

	/** The toolbar and header button, brought up to date. */
	refresh(): void {
		const layer = this.layer();
		this.toolbar?.update(this.notes.tool, layer?.canUndo ?? false, !(layer?.isEmpty ?? true));
		this.notes.markButton(this.view, this.drawingOn);
	}

	destroy(): void {
		this.toolbar?.destroy();
		this.toolbar = null;
		this.reading?.destroy();
		this.editing?.destroy();
		this.reading = null;
		this.editing = null;
		this.view.contentEl.removeClass('pdf-ink-scratch-view');
		this.notes.markButton(this.view, false);
	}

	/** The layer for the mode the view is in, made on first use when asked. */
	private layer(create = false): ScratchLayer<HTMLElement> | ScratchLayer<PosAnchor> | null {
		const tools = (): ScratchToolState => this.notes.tool;
		const changed = (): void => {
			this.refresh();
		};
		if (this.view.getMode() === 'preview') {
			if (!this.reading && create) {
				const hostEl = this.view.previewMode.containerEl.querySelector<HTMLElement>(
					'.markdown-preview-view',
				);
				const sizerEl = hostEl?.querySelector<HTMLElement>('.markdown-preview-sizer');
				if (hostEl && sizerEl) {
					this.reading = new ScratchLayer(new ReadingSurface(hostEl, sizerEl), tools, changed);
				}
			}
			return this.reading;
		}
		if (!this.editing && create) {
			const cm = editorViewOf(this.view);
			if (cm) this.editing = new ScratchLayer(new EditingSurface(cm), tools, changed);
		}
		return this.editing;
	}
}

export class ScratchNotes {
	/** Shared by every note this session, so a chosen colour carries over. */
	tool: ScratchToolState = { tool: 'highlighter', color: SCRATCH_HIGHLIGHT_COLORS[0]?.value ?? '#f5c400' };
	private readonly sessions = new Map<MarkdownView, ScratchSession>();
	private readonly buttons = new Map<MarkdownView, HTMLElement>();

	constructor(private readonly plugin: Plugin) {}

	register(): void {
		const { plugin } = this;
		const workspace = plugin.app.workspace;
		plugin.registerEditorExtension(EditorView.updateListener.of(dispatchEditorUpdate));
		const sync = (): void => {
			this.sync();
		};
		plugin.registerEvent(workspace.on('layout-change', sync));
		plugin.registerEvent(workspace.on('file-open', sync));
		plugin.registerEvent(workspace.on('active-leaf-change', sync));
		workspace.onLayoutReady(sync);
		plugin.register(() => {
			this.unload();
		});

		plugin.addCommand({
			id: 'toggle-scratch-ink',
			name: 'Scratch highlighter on this note',
			icon: SCRATCH_ICON,
			checkCallback: (checking) => {
				const view = workspace.getActiveViewOfType(MarkdownView);
				if (!view?.file) return false;
				if (!checking) this.toggle(view);
				return true;
			},
		});
		plugin.addCommand({
			id: 'clear-scratch-ink',
			name: 'Clear scratch ink on this note',
			icon: 'trash-2',
			checkCallback: (checking) => {
				const view = workspace.getActiveViewOfType(MarkdownView);
				const session = view ? this.sessions.get(view) : undefined;
				if (!session || session.isEmpty) return false;
				if (!checking) this.drop(session);
				return true;
			},
		});
	}

	toggle(view: MarkdownView): void {
		let session = this.sessions.get(view);
		if (!session) {
			session = new ScratchSession(view, this);
			this.sessions.set(view, session);
		}
		session.setDrawing(!session.drawing);
	}

	select(state: ScratchToolState): void {
		// The eraser keeps the colour, so picking the highlighter again is one tap.
		this.tool = state.tool === 'eraser' ? { tool: 'eraser', color: this.tool.color } : state;
		for (const session of this.sessions.values()) session.refresh();
	}

	markButton(view: MarkdownView, on: boolean): void {
		this.buttons.get(view)?.toggleClass('is-active', on);
	}

	/**
	 * Give every open note its button, and drop ink whose tab has closed or
	 * moved on to another file.
	 */
	private sync(): void {
		const views = new Set<MarkdownView>();
		for (const leaf of this.plugin.app.workspace.getLeavesOfType('markdown')) {
			if (leaf.view instanceof MarkdownView) views.add(leaf.view);
		}
		for (const view of views) {
			if (this.buttons.has(view)) continue;
			const buttonEl = view.addAction(SCRATCH_ICON, 'Scratch highlighter', () => {
				this.toggle(view);
			});
			buttonEl.addClass('pdf-ink-scratch-button');
			this.buttons.set(view, buttonEl);
		}
		for (const [view, buttonEl] of this.buttons) {
			if (views.has(view)) continue;
			buttonEl.remove();
			this.buttons.delete(view);
		}
		for (const [view, session] of this.sessions) {
			if (!views.has(view) || view.file !== session.file) this.drop(session);
			else session.sync();
		}
	}

	private drop(session: ScratchSession): void {
		session.destroy();
		this.sessions.delete(session.view);
	}

	private unload(): void {
		for (const session of this.sessions.values()) session.destroy();
		this.sessions.clear();
		for (const buttonEl of this.buttons.values()) buttonEl.remove();
		this.buttons.clear();
	}
}
