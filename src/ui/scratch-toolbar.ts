/**
 * The floating bar shown while scratch ink is being drawn on a note.
 */

import { setIcon } from 'obsidian';
import {
	SCRATCH_HIGHLIGHT_COLORS,
	SCRATCH_PEN_COLOR,
	type ScratchTool,
} from '../core/scratch';
import type { ScratchToolState } from './scratch-layer';

export interface ScratchToolbarCallbacks {
	select(state: ScratchToolState): void;
	undo(): void;
	clear(): void;
	done(): void;
}

interface Choice {
	readonly el: HTMLElement;
	readonly tool: ScratchTool;
	readonly color: string | null;
}

export class ScratchToolbar {
	readonly el: HTMLElement;
	private readonly choices: Choice[] = [];
	private readonly undoEl: HTMLButtonElement;
	private readonly clearEl: HTMLButtonElement;

	constructor(
		parentEl: HTMLElement,
		private readonly callbacks: ScratchToolbarCallbacks,
	) {
		this.el = parentEl.createDiv({ cls: 'pdf-ink-scratch-toolbar' });
		// Taps on the bar are the bar's own, never the note's below it.
		this.el.addEventListener('pointerdown', (evt) => {
			evt.stopPropagation();
		});

		const washes = this.el.createDiv({ cls: 'pdf-ink-scratch-toolbar-group' });
		for (const color of SCRATCH_HIGHLIGHT_COLORS) {
			this.addSwatch(washes, 'highlighter', color.value, `${color.name} highlighter`);
		}
		const marks = this.el.createDiv({ cls: 'pdf-ink-scratch-toolbar-group' });
		this.addSwatch(marks, 'pen', SCRATCH_PEN_COLOR.value, `${SCRATCH_PEN_COLOR.name} pen`);
		const eraserEl = this.addButton(marks, 'eraser', 'Eraser', () => {
			this.callbacks.select({ tool: 'eraser', color: '' });
		});
		this.choices.push({ el: eraserEl, tool: 'eraser', color: null });

		const edits = this.el.createDiv({ cls: 'pdf-ink-scratch-toolbar-group' });
		this.undoEl = this.addButton(edits, 'undo-2', 'Undo', () => {
			this.callbacks.undo();
		});
		this.clearEl = this.addButton(edits, 'trash-2', 'Clear scratch ink', () => {
			this.callbacks.clear();
		});
		const doneEl = this.addButton(edits, 'check', 'Done drawing', () => {
			this.callbacks.done();
		});
		doneEl.addClass('pdf-ink-scratch-done');
	}

	/** Show the chosen tool, and whether there is anything to undo or clear. */
	update(state: ScratchToolState, canUndo: boolean, hasInk: boolean): void {
		for (const choice of this.choices) {
			const active =
				choice.tool === state.tool && (choice.color === null || choice.color === state.color);
			choice.el.toggleClass('is-active', active);
		}
		this.undoEl.disabled = !canUndo;
		this.clearEl.disabled = !hasInk;
	}

	destroy(): void {
		this.el.remove();
	}

	private addSwatch(parentEl: HTMLElement, tool: ScratchTool, color: string, label: string): void {
		// A div, as in the ink toolbar: no theme's button rule can stretch it.
		const swatchEl = parentEl.createDiv({
			cls: `pdf-ink-swatch pdf-ink-scratch-swatch is-${tool}`,
			attr: { role: 'button', tabindex: '0', 'aria-label': label, title: label },
		});
		swatchEl.createSpan({ cls: 'pdf-ink-swatch-fill' }).setCssProps({ '--pdf-ink-swatch': color });
		const choose = (): void => {
			this.callbacks.select({ tool, color });
		};
		swatchEl.addEventListener('click', choose);
		swatchEl.addEventListener('keydown', (evt) => {
			if (evt.key !== 'Enter' && evt.key !== ' ') return;
			evt.preventDefault();
			choose();
		});
		this.choices.push({ el: swatchEl, tool, color });
	}

	private addButton(
		parentEl: HTMLElement,
		icon: string,
		label: string,
		onClick: () => void,
	): HTMLButtonElement {
		const buttonEl = parentEl.createEl('button', {
			cls: 'clickable-icon pdf-ink-floating-button',
			attr: { 'aria-label': label, type: 'button' },
		});
		setIcon(buttonEl, icon);
		buttonEl.addEventListener('click', onClick);
		return buttonEl;
	}
}
