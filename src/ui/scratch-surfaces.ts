/**
 * Where scratch ink sits on a Markdown note, and how it finds its place again.
 *
 * Each surface is one of the note's scrolling containers: the reading view's
 * preview, or the editor's CodeMirror scroller. Ink is drawn in that container's
 * content coordinates (CSS px from the top-left of what scrolls), so it scrolls
 * with the text for free. What it cannot get for free is the text moving under
 * it: a LaTeX block rendering above, an image loading, an edit, the reading
 * view swapping sections in and out. So each stroke hangs off an anchor in the
 * layout, and the layer asks the surface where that anchor is now.
 */

import type { EditorView, ViewUpdate } from '@codemirror/view';
import type { Vec2 } from 'perfect-freehand';

export interface ScratchSurface<A> {
	/** The scrolling container the ink layer lives in. Positioned. */
	readonly hostEl: HTMLElement;
	/** The anchor for ink drawn at this content point. */
	anchorAt(point: Vec2): A | null;
	/** Where an anchor is now, in content coordinates; null when not laid out. */
	originOf(anchor: A): Vec2 | null;
	/** How far down the laid-out content reaches, in content coordinates. */
	contentBottom(): number;
	/** Call `changed` whenever the layout may have moved; returns the undo. */
	watch(changed: () => void): () => void;
	destroy(): void;
}

/** A client point in a scroller's content coordinates. */
export function contentPoint(hostEl: HTMLElement, clientX: number, clientY: number): Vec2 {
	const rect = hostEl.getBoundingClientRect();
	return [
		clientX - rect.left - hostEl.clientLeft + hostEl.scrollLeft,
		clientY - rect.top - hostEl.clientTop + hostEl.scrollTop,
	];
}

/** Resize and child-list changes of these elements, as one callback. */
function observeLayout(
	resized: readonly HTMLElement[],
	children: readonly HTMLElement[],
	changed: () => void,
): () => void {
	const resize = new ResizeObserver(changed);
	for (const el of resized) resize.observe(el);
	const mutation = new MutationObserver(changed);
	for (const el of children) mutation.observe(el, { childList: true });
	return () => {
		resize.disconnect();
		mutation.disconnect();
	};
}

/**
 * Reading view. Ink anchors to the rendered section under it: Obsidian keeps
 * each section's element while the note is open, putting it back when it
 * scrolls in again, so the element itself is the most faithful handle there is.
 * A section out of the DOM hides its ink until it returns.
 */
export class ReadingSurface implements ScratchSurface<HTMLElement> {
	constructor(
		readonly hostEl: HTMLElement,
		private readonly sizerEl: HTMLElement,
	) {}

	anchorAt([, y]: Vec2): HTMLElement | null {
		let above: HTMLElement | null = null;
		let aboveTop = -Infinity;
		let first: HTMLElement | null = null;
		for (const child of Array.from(this.sizerEl.children)) {
			if (!child.instanceOf(HTMLElement)) continue;
			// The spacer standing in for sections swapped out; its height changes.
			if (child.hasClass('markdown-preview-pusher')) continue;
			const origin = this.originOf(child);
			if (!origin) continue;
			const top = origin[1];
			if (y >= top && y < top + child.offsetHeight) return child;
			if (top <= y && top > aboveTop) {
				above = child;
				aboveTop = top;
			}
			first ??= child;
		}
		return above ?? first;
	}

	originOf(el: HTMLElement): Vec2 | null {
		if (el.parentElement !== this.sizerEl) return null;
		const rect = el.getBoundingClientRect();
		return contentPoint(this.hostEl, rect.left, rect.top);
	}

	contentBottom(): number {
		return this.sizerEl.offsetTop + this.sizerEl.offsetHeight;
	}

	watch(changed: () => void): () => void {
		return observeLayout([this.hostEl, this.sizerEl], [this.sizerEl], changed);
	}

	destroy(): void {}
}

/** A position in the editor's document, kept current through every edit. */
export interface PosAnchor {
	pos: number;
}

const editingSurfaces = new WeakMap<EditorView, EditingSurface>();

/** Feed an editor update to the surface on that editor, if there is one. */
export function dispatchEditorUpdate(update: ViewUpdate): void {
	editingSurfaces.get(update.view)?.update(update);
}

/**
 * Live preview and source mode. Ink anchors to the start of the line block
 * under it, a document position mapped through every edit, and is placed from
 * CodeMirror's height map, which knows where a line is even when it has been
 * scrolled out of the DOM.
 */
export class EditingSurface implements ScratchSurface<PosAnchor> {
	readonly hostEl: HTMLElement;
	/** Every anchor handed out, so undone strokes come back in the right place. */
	private readonly anchors = new Set<PosAnchor>();
	private readonly listeners = new Set<() => void>();

	constructor(private readonly cm: EditorView) {
		this.hostEl = cm.scrollDOM;
		editingSurfaces.set(cm, this);
	}

	anchorAt([, y]: Vec2): PosAnchor {
		const block = this.cm.lineBlockAtHeight(y - this.documentTop());
		const anchor = { pos: block.from };
		this.anchors.add(anchor);
		return anchor;
	}

	originOf(anchor: PosAnchor): Vec2 {
		const pos = Math.min(Math.max(anchor.pos, 0), this.cm.state.doc.length);
		const block = this.cm.lineBlockAt(pos);
		const rect = this.cm.contentDOM.getBoundingClientRect();
		return [contentPoint(this.hostEl, rect.left, 0)[0], this.documentTop() + block.top];
	}

	contentBottom(): number {
		const sizerEl = this.hostEl.querySelector<HTMLElement>(':scope > .cm-sizer');
		if (sizerEl) return sizerEl.offsetTop + sizerEl.offsetHeight;
		return this.documentTop() + this.cm.contentHeight;
	}

	watch(changed: () => void): () => void {
		this.listeners.add(changed);
		const stop = observeLayout([this.hostEl], [], changed);
		return () => {
			this.listeners.delete(changed);
			stop();
		};
	}

	update(update: ViewUpdate): void {
		if (update.docChanged) {
			for (const anchor of this.anchors) {
				anchor.pos = update.changes.mapPos(anchor.pos, -1);
			}
		}
		if (
			update.docChanged ||
			update.geometryChanged ||
			update.heightChanged ||
			update.viewportChanged
		) {
			for (const changed of this.listeners) changed();
		}
	}

	destroy(): void {
		if (editingSurfaces.get(this.cm) === this) editingSurfaces.delete(this.cm);
		this.listeners.clear();
		this.anchors.clear();
	}

	/** The top of the document's first line, in content coordinates. */
	private documentTop(): number {
		return contentPoint(this.hostEl, 0, this.cm.documentTop)[1];
	}
}
