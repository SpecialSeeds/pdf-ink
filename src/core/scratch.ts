/**
 * Scratch ink on Markdown notes. Pure.
 *
 * Temporary highlights and pen marks drawn over a note with a pencil or the
 * mouse. They are never written anywhere: they live in memory beside the open
 * note and are gone when its tab shows another file, closes, or the app quits.
 *
 * Coordinates here are CSS pixels. A committed stroke's points are relative to
 * its anchor, a piece of the note's layout that the UI can find again after the
 * text moves; the anchor itself is opaque to this module.
 */

import type { Vec2 } from 'perfect-freehand';
import type { InkTool, StrokeSample } from './items';
import { FLAT_PRESSURE, outlineToPathData, strokeOutline } from './stroke';

export type ScratchTool = 'highlighter' | 'pen' | 'eraser';

export interface ScratchColor {
	readonly name: string;
	readonly value: string;
}

/** Highlighter colours: washes that read through over text. */
export const SCRATCH_HIGHLIGHT_COLORS: readonly ScratchColor[] = [
	{ name: 'Yellow', value: '#f5c400' },
	{ name: 'Green', value: '#5fd35f' },
	{ name: 'Pink', value: '#ff5fa8' },
	{ name: 'Blue', value: '#4fb3ff' },
];

/** The pen's one colour: for circling and arrows, distinct from every wash. */
export const SCRATCH_PEN_COLOR: ScratchColor = { name: 'Red', value: '#d1242f' };

/** Highlighter nib, in CSS px: about one line of body text tall. */
export const SCRATCH_HIGHLIGHTER_WIDTH = 18;
export const SCRATCH_PEN_WIDTH = 2.5;

/** How far past a stroke's edge the eraser still takes it, in CSS px. */
export const SCRATCH_ERASER_RADIUS = 6;

export interface ScratchStroke<A> {
	/** Increasing in drawing order, which is also the stacking order. */
	readonly id: number;
	readonly tool: InkTool;
	readonly color: string;
	/** CSS px. */
	readonly width: number;
	/** Relative to the anchor's origin. */
	readonly points: readonly Vec2[];
	readonly anchor: A;
}

/**
 * A highlighter stroke run along a line of text, as one straight bar.
 *
 * A hand dragging a pencil across a sentence wobbles; the bar it meant does not.
 * A stroke is straightened only when it stays within its own width vertically
 * and runs at least one and a half widths across, so circling, ticking or
 * swiping down a column is left exactly as drawn. Returns null to keep it.
 */
export function straightenedHighlight(
	points: readonly Vec2[],
	width: number,
): Vec2[] | null {
	const first = points[0];
	const last = points[points.length - 1];
	if (points.length < 2 || first === undefined || last === undefined) return null;
	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;
	let sumY = 0;
	for (const [x, y] of points) {
		minX = Math.min(minX, x);
		maxX = Math.max(maxX, x);
		minY = Math.min(minY, y);
		maxY = Math.max(maxY, y);
		sumY += y;
	}
	if (maxX - minX < width * 1.5) return null;
	if (maxY - minY > width) return null;
	const y = sumY / points.length;
	// Kept in the direction it was drawn, so the round caps land where the pen did.
	return first[0] <= last[0]
		? [
				[minX, y],
				[maxX, y],
			]
		: [
				[maxX, y],
				[minX, y],
			];
}

/** Distance from `p` to the polyline through `points`, offset by `origin`. */
export function distanceToPolyline(
	p: Vec2,
	points: readonly Vec2[],
	origin: Vec2 = [0, 0],
): number {
	const [px, py] = [p[0] - origin[0], p[1] - origin[1]];
	const first = points[0];
	if (first === undefined) return Infinity;
	if (points.length === 1) return Math.hypot(px - first[0], py - first[1]);
	let best = Infinity;
	for (let i = 1; i < points.length; i++) {
		const a = points[i - 1];
		const b = points[i];
		if (a === undefined || b === undefined) continue;
		const dx = b[0] - a[0];
		const dy = b[1] - a[1];
		const len2 = dx * dx + dy * dy;
		const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len2));
		best = Math.min(best, Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy)));
	}
	return best;
}

/** Whether the eraser at `p` touches a stroke drawn at `origin`. */
export function eraserHits(
	stroke: Pick<ScratchStroke<unknown>, 'points' | 'width'>,
	origin: Vec2,
	p: Vec2,
	radius = SCRATCH_ERASER_RADIUS,
): boolean {
	return distanceToPolyline(p, stroke.points, origin) <= stroke.width / 2 + radius;
}

/** SVG path data for a stroke's filled outline, in the same space as `points`. */
export function scratchPathData(
	points: readonly Vec2[],
	width: number,
	tool: InkTool,
	complete: boolean,
): string {
	const samples = points.map(([x, y]): StrokeSample => [x, y, FLAT_PRESSURE]);
	return outlineToPathData(strokeOutline(samples, width, complete, tool), 1);
}

type ScratchOp<A> =
	| { readonly kind: 'add'; readonly strokes: readonly ScratchStroke<A>[] }
	| { readonly kind: 'remove'; readonly strokes: readonly ScratchStroke<A>[] };

/**
 * The strokes on one note, with undo. Every change is one undo step: a stroke,
 * one sweep of the eraser, or a whole clear.
 */
export class ScratchInk<A> {
	private list: ScratchStroke<A>[] = [];
	private readonly undoStack: ScratchOp<A>[] = [];
	private nextId = 1;

	/** In stacking order, bottom first. */
	get strokes(): readonly ScratchStroke<A>[] {
		return this.list;
	}

	get canUndo(): boolean {
		return this.undoStack.length > 0;
	}

	/** A new stroke's id, so it stacks above everything drawn before it. */
	takeId(): number {
		return this.nextId++;
	}

	add(stroke: ScratchStroke<A>): void {
		this.insert([stroke]);
		this.undoStack.push({ kind: 'add', strokes: [stroke] });
	}

	/** Remove these strokes as one undo step. Unknown ones are ignored. */
	remove(strokes: Iterable<ScratchStroke<A>>): void {
		const gone = new Set(strokes);
		const removed = this.list.filter((s) => gone.has(s));
		if (removed.length === 0) return;
		this.list = this.list.filter((s) => !gone.has(s));
		this.undoStack.push({ kind: 'remove', strokes: removed });
	}

	clear(): void {
		this.remove(this.list);
	}

	/** Undo the last change; returns false when there was nothing to undo. */
	undo(): boolean {
		const op = this.undoStack.pop();
		if (!op) return false;
		if (op.kind === 'add') {
			const gone = new Set(op.strokes);
			this.list = this.list.filter((s) => !gone.has(s));
		} else {
			this.insert(op.strokes);
		}
		return true;
	}

	private insert(strokes: readonly ScratchStroke<A>[]): void {
		this.list = [...this.list, ...strokes].sort((a, b) => a.id - b.id);
	}
}
