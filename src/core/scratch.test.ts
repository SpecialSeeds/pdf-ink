import { describe, expect, it } from 'vitest';
import {
	ScratchInk,
	type ScratchStroke,
	distanceToPolyline,
	eraserHits,
	scratchPathData,
	straightenedHighlight,
} from './scratch';

function stroke(ink: ScratchInk<string>, points: [number, number][] = [[0, 0]]): ScratchStroke<string> {
	return { id: ink.takeId(), tool: 'highlighter', color: '#f5c400', width: 18, points, anchor: 'a' };
}

describe('straightenedHighlight', () => {
	it('turns a wobbly sweep along a line into one level bar', () => {
		const wobbly: [number, number][] = [
			[10, 100],
			[40, 104],
			[70, 97],
			[100, 103],
		];
		expect(straightenedHighlight(wobbly, 18)).toEqual([
			[10, 101],
			[100, 101],
		]);
	});

	it('keeps the direction it was drawn in', () => {
		const leftward: [number, number][] = [
			[100, 50],
			[60, 52],
			[20, 50],
		];
		const bar = straightenedHighlight(leftward, 18);
		expect(bar?.[0]?.[0]).toBe(100);
		expect(bar?.[1]?.[0]).toBe(20);
	});

	it('leaves a circle, a short dab and a downward swipe alone', () => {
		const circle: [number, number][] = [
			[0, 0],
			[30, -30],
			[60, 0],
			[30, 30],
			[0, 0],
		];
		expect(straightenedHighlight(circle, 18)).toBeNull();
		expect(
			straightenedHighlight(
				[
					[0, 0],
					[20, 2],
				],
				18,
			),
		).toBeNull();
		expect(
			straightenedHighlight(
				[
					[0, 0],
					[5, 80],
				],
				18,
			),
		).toBeNull();
		expect(straightenedHighlight([[0, 0]], 18)).toBeNull();
	});
});

describe('eraser hit testing', () => {
	it('measures to the nearest segment, through the origin', () => {
		const line: [number, number][] = [
			[0, 0],
			[100, 0],
		];
		expect(distanceToPolyline([50, 10], line)).toBeCloseTo(10);
		expect(distanceToPolyline([150, 0], line)).toBeCloseTo(50);
		expect(distanceToPolyline([550, 210], line, [500, 200])).toBeCloseTo(10);
	});

	it('reaches the stroke edge plus the eraser radius', () => {
		const s = { points: [[0, 0], [100, 0]] as [number, number][], width: 18 };
		expect(eraserHits(s, [0, 0], [50, 14], 6)).toBe(true);
		expect(eraserHits(s, [0, 0], [50, 16], 6)).toBe(false);
		expect(eraserHits({ points: [], width: 18 }, [0, 0], [0, 0])).toBe(false);
	});
});

describe('scratchPathData', () => {
	it('draws a closed outline, a tap included', () => {
		expect(scratchPathData([[5, 5]], 18, 'highlighter', true)).toMatch(/^M .* Z$/);
		expect(
			scratchPathData(
				[
					[0, 0],
					[80, 0],
				],
				18,
				'highlighter',
				true,
			),
		).toMatch(/^M .* Z$/);
		expect(scratchPathData([], 18, 'pen', true)).toBe('');
	});
});

describe('ScratchInk', () => {
	it('undoes a stroke, an erase and a clear one step each', () => {
		const ink = new ScratchInk<string>();
		const a = stroke(ink);
		const b = stroke(ink);
		const c = stroke(ink);
		ink.add(a);
		ink.add(b);
		ink.add(c);
		ink.remove([b]);
		expect(ink.strokes).toEqual([a, c]);
		ink.clear();
		expect(ink.strokes).toEqual([]);
		ink.undo();
		expect(ink.strokes).toEqual([a, c]);
		// An undone erase puts the stroke back in its place in the stack.
		ink.undo();
		expect(ink.strokes).toEqual([a, b, c]);
		ink.undo();
		expect(ink.strokes).toEqual([a, b]);
		ink.undo();
		ink.undo();
		expect(ink.strokes).toEqual([]);
		expect(ink.canUndo).toBe(false);
		expect(ink.undo()).toBe(false);
	});

	it('adds no undo step for removing nothing', () => {
		const ink = new ScratchInk<string>();
		ink.clear();
		ink.remove([stroke(ink)]);
		expect(ink.canUndo).toBe(false);
	});
});
