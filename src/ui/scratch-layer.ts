/**
 * The scratch ink layer over one of a note's scrolling containers.
 *
 * Two SVGs inside the scroller, at its content origin: highlighter washes,
 * blended so the words under them stay crisp, and pen ink above them. While
 * drawing, the layer covers the content and takes the pencil and the mouse;
 * fingers still scroll, because only a stylus touch is refused to the scroller.
 * Nothing here is ever saved.
 */

import type { Vec2 } from 'perfect-freehand';
import type { InkTool } from '../core/items';
import {
	SCRATCH_HIGHLIGHTER_WIDTH,
	SCRATCH_PEN_WIDTH,
	ScratchInk,
	type ScratchStroke,
	type ScratchTool,
	eraserHits,
	scratchPathData,
	straightenedHighlight,
} from '../core/scratch';
import { type ScratchSurface, contentPoint } from './scratch-surfaces';

/** Bit 5 of `PointerEvent.buttons`: the stylus eraser end or button. */
const ERASER_BUTTON = 32;

export interface ScratchToolState {
	readonly tool: ScratchTool;
	readonly color: string;
}

interface LiveStroke {
	readonly pointerId: number;
	readonly tool: InkTool;
	readonly color: string;
	readonly width: number;
	readonly points: Vec2[];
	readonly pathEl: SVGPathElement;
}

interface LiveErase<A> {
	readonly pointerId: number;
	readonly hit: Set<ScratchStroke<A>>;
}

export class ScratchLayer<A> {
	readonly rootEl: HTMLElement;
	private readonly highlightSvg: SVGSVGElement;
	private readonly penSvg: SVGSVGElement;
	private readonly ink = new ScratchInk<A>();
	private readonly paths = new Map<ScratchStroke<A>, SVGPathElement>();
	private drawing = false;
	private live: LiveStroke | null = null;
	private erasing: LiveErase<A> | null = null;
	/** The queued layout or live repaint; 0 for none. */
	private frame = 0;
	private readonly disposers: (() => void)[] = [];

	constructor(
		private readonly surface: ScratchSurface<A>,
		private readonly tools: () => ScratchToolState,
		/** Ink came or went, so undo and clear may have changed. */
		private readonly changed: () => void,
	) {
		this.rootEl = surface.hostEl.createDiv({ cls: 'pdf-ink-scratch' });
		this.highlightSvg = this.rootEl.createSvg('svg', { cls: 'pdf-ink-scratch-highlights' });
		this.penSvg = this.rootEl.createSvg('svg', { cls: 'pdf-ink-scratch-pen' });

		this.listen('pointerdown', (evt) => {
			this.onPointerDown(evt);
		});
		this.listen('pointermove', (evt) => {
			this.onPointerMove(evt);
		});
		this.listen('pointerup', (evt) => {
			this.onPointerUp(evt);
		});
		this.listen('pointercancel', (evt) => {
			this.onPointerUp(evt);
		});
		/*
		 * The pencil must not scroll the note. `touch-action` cannot tell a stylus
		 * from a finger and WebKit decides scrolling from the touch event, so the
		 * stylus's touches are refused here; a finger's are left to scroll. While
		 * a stroke is in flight every touch is refused: it is the writing hand.
		 */
		for (const type of ['touchstart', 'touchmove'] as const) {
			this.listen(type, (evt) => {
				if (!this.drawing || !evt.cancelable) return;
				const stylus = Array.from(evt.changedTouches).some((t) => t.touchType === 'stylus');
				if (stylus || this.live || this.erasing) evt.preventDefault();
			});
		}
		this.disposers.push(surface.watch(() => this.schedule()));
		this.layout();
	}

	get isEmpty(): boolean {
		return this.ink.strokes.length === 0;
	}

	get canUndo(): boolean {
		return this.ink.canUndo;
	}

	setDrawing(on: boolean): void {
		if (this.drawing === on) return;
		if (!on) this.finishGesture();
		this.drawing = on;
		this.rootEl.toggleClass('is-drawing', on);
		this.layout();
	}

	undo(): void {
		this.finishGesture();
		if (this.ink.undo()) this.render();
	}

	clear(): void {
		this.finishGesture();
		this.ink.clear();
		this.render();
	}

	destroy(): void {
		if (this.frame !== 0) this.rootEl.win.cancelAnimationFrame(this.frame);
		this.frame = 0;
		for (const dispose of this.disposers) dispose();
		this.disposers.length = 0;
		this.surface.destroy();
		this.rootEl.remove();
	}

	private listen<K extends 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel' | 'touchstart' | 'touchmove'>(
		type: K,
		handler: (evt: HTMLElementEventMap[K]) => void,
	): void {
		const el = this.rootEl;
		// passive: false, so preventDefault can refuse a scroll or a text selection.
		el.addEventListener(type, handler, { passive: false });
		this.disposers.push(() => {
			el.removeEventListener(type, handler);
		});
	}

	private onPointerDown(evt: PointerEvent): void {
		if (!this.drawing) return;
		// Fingers scroll and nothing else; the pencil and the mouse draw.
		if (evt.pointerType === 'touch') return;
		if (evt.pointerType === 'mouse' && evt.button !== 0) return;
		evt.preventDefault();
		// A pen has one tip: a new contact means the last one is over.
		this.finishGesture();
		try {
			this.rootEl.setPointerCapture(evt.pointerId);
		} catch {
			// Capture is a nicety; a stroke still draws without it.
		}
		const point = contentPoint(this.surface.hostEl, evt.clientX, evt.clientY);
		const state = this.tools();
		const tool = (evt.buttons & ERASER_BUTTON) !== 0 ? 'eraser' : state.tool;
		if (tool === 'eraser') {
			this.erasing = { pointerId: evt.pointerId, hit: new Set() };
			this.eraseAt(point);
			return;
		}
		const svg = tool === 'highlighter' ? this.highlightSvg : this.penSvg;
		this.live = {
			pointerId: evt.pointerId,
			tool,
			color: state.color,
			width: tool === 'highlighter' ? SCRATCH_HIGHLIGHTER_WIDTH : SCRATCH_PEN_WIDTH,
			points: [point],
			pathEl: svg.createSvg('path', { attr: { fill: state.color } }),
		};
		this.paintLive();
	}

	private onPointerMove(evt: PointerEvent): void {
		const live = this.live;
		const erasing = this.erasing;
		if (live?.pointerId !== evt.pointerId && erasing?.pointerId !== evt.pointerId) return;
		evt.preventDefault();
		// A pencil reports more often than frames are drawn; keep every sample.
		const samples = evt.getCoalescedEvents?.() ?? [];
		for (const sample of samples.length > 0 ? samples : [evt]) {
			const point = contentPoint(this.surface.hostEl, sample.clientX, sample.clientY);
			if (live) live.points.push(point);
			else this.eraseAt(point);
		}
		if (live) this.schedule();
	}

	private onPointerUp(evt: PointerEvent): void {
		if (this.live?.pointerId === evt.pointerId || this.erasing?.pointerId === evt.pointerId) {
			evt.preventDefault();
			this.finishGesture();
		}
	}

	/** Commit whatever is in flight: a stroke is kept, an erase applied. */
	private finishGesture(): void {
		const live = this.live;
		const erasing = this.erasing;
		this.live = null;
		this.erasing = null;
		if (live) {
			this.release(live.pointerId);
			this.commit(live);
		}
		if (erasing) {
			this.release(erasing.pointerId);
			this.ink.remove(erasing.hit);
			this.render();
		}
	}

	private release(pointerId: number): void {
		try {
			if (this.rootEl.hasPointerCapture(pointerId)) this.rootEl.releasePointerCapture(pointerId);
		} catch {
			// Already released by the browser.
		}
	}

	private commit(live: LiveStroke): void {
		const points =
			live.tool === 'highlighter'
				? (straightenedHighlight(live.points, live.width) ?? live.points)
				: live.points;
		// Anchored by its middle, so a circle round a word belongs to that word's
		// block rather than to whichever line the pen happened to start on.
		const anchor = this.surface.anchorAt(centre(points));
		const origin = anchor === null ? null : this.surface.originOf(anchor);
		if (anchor === null || origin === null) {
			live.pathEl.remove();
			return;
		}
		const local = points.map(([x, y]): Vec2 => [x - origin[0], y - origin[1]]);
		const stroke: ScratchStroke<A> = {
			id: this.ink.takeId(),
			tool: live.tool,
			color: live.color,
			width: live.width,
			points: local,
			anchor,
		};
		live.pathEl.setAttribute('d', scratchPathData(local, live.width, live.tool, true));
		this.paths.set(stroke, live.pathEl);
		this.ink.add(stroke);
		this.render();
	}

	private eraseAt(point: Vec2): void {
		const erasing = this.erasing;
		if (!erasing) return;
		const origins = new Map<A, Vec2 | null>();
		for (const stroke of this.ink.strokes) {
			if (erasing.hit.has(stroke)) continue;
			const origin = this.originOf(stroke.anchor, origins);
			if (origin && eraserHits(stroke, origin, point)) {
				erasing.hit.add(stroke);
				this.paths.get(stroke)?.setAttribute('visibility', 'hidden');
			}
		}
	}

	/** Bring the SVGs in line with the ink: one path per stroke, in stacking order. */
	private render(): void {
		const alive = new Set(this.ink.strokes);
		for (const [stroke, pathEl] of this.paths) {
			if (alive.has(stroke)) continue;
			pathEl.remove();
			this.paths.delete(stroke);
		}
		for (const stroke of this.ink.strokes) {
			let pathEl = this.paths.get(stroke);
			if (!pathEl) {
				pathEl = createSvg('path', {
					attr: {
						fill: stroke.color,
						d: scratchPathData(stroke.points, stroke.width, stroke.tool, true),
					},
				});
				this.paths.set(stroke, pathEl);
			}
			pathEl.removeAttribute('visibility');
			// Appending an element already in place moves it, which keeps the order.
			(stroke.tool === 'highlighter' ? this.highlightSvg : this.penSvg).appendChild(pathEl);
		}
		this.layout();
		this.changed();
	}

	private schedule(): void {
		if (this.frame !== 0) return;
		this.frame = this.rootEl.win.requestAnimationFrame(() => {
			this.frame = 0;
			this.layout();
			this.paintLive();
		});
	}

	/** Put every stroke where its anchor is now, and size the layer to the content. */
	private layout(): void {
		const hostEl = this.surface.hostEl;
		// A view that rebuilt its container would have taken the layer with it.
		if (this.rootEl.parentElement !== hostEl) hostEl.appendChild(this.rootEl);
		// Never taller than the content, so the layer cannot keep a scroller long.
		const height = Math.max(this.surface.contentBottom(), hostEl.clientHeight);
		this.rootEl.setCssProps({ '--pdf-ink-scratch-height': `${String(Math.ceil(height))}px` });
		const origins = new Map<A, Vec2 | null>();
		for (const stroke of this.ink.strokes) {
			const pathEl = this.paths.get(stroke);
			if (!pathEl) continue;
			const origin = this.originOf(stroke.anchor, origins);
			if (!origin) {
				pathEl.setAttribute('display', 'none');
				continue;
			}
			pathEl.removeAttribute('display');
			pathEl.setAttribute('transform', `translate(${String(origin[0])} ${String(origin[1])})`);
		}
	}

	private paintLive(): void {
		const live = this.live;
		if (!live) return;
		live.pathEl.setAttribute('d', scratchPathData(live.points, live.width, live.tool, false));
	}

	private originOf(anchor: A, cache: Map<A, Vec2 | null>): Vec2 | null {
		let origin = cache.get(anchor);
		if (origin === undefined) {
			origin = this.surface.originOf(anchor);
			cache.set(anchor, origin);
		}
		return origin;
	}
}

/** The middle of a stroke's bounding box. */
function centre(points: readonly Vec2[]): Vec2 {
	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;
	for (const [x, y] of points) {
		minX = Math.min(minX, x);
		maxX = Math.max(maxX, x);
		minY = Math.min(minY, y);
		maxY = Math.max(maxY, y);
	}
	return [(minX + maxX) / 2, (minY + maxY) / 2];
}
