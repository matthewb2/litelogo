import type { SvgElementNode } from '../../shared/types';
import { parseSvgElement, sanitizeSvg } from './SvgSanitizer';

export interface CanvasEngineOptions {
  viewport: HTMLElement;
  artboard: HTMLElement;
  onSelect: (id: string | null) => void;
  onSvgChange: (svgCode: string, label?: string) => void;
}

const SELECTABLE_TAGS = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'polygon',
  'polyline',
  'line',
  'text',
  'g',
  'image',
  'use',
]);

export class CanvasEngine {
  private viewport: HTMLElement;
  private artboard: HTMLElement;
  private onSelect: (id: string | null) => void;
  private onSvgChange: (svgCode: string, label?: string) => void;

  private zoom = 1;
  private panX = 0;
  private panY = 0;
  private isPanning = false;
  private panStart: { x: number; y: number; panX: number; panY: number } | null = null;
  private spaceDown = false;
  private selectedId: string | null = null;

  constructor(options: CanvasEngineOptions) {
    this.viewport = options.viewport;
    this.artboard = options.artboard;
    this.onSelect = options.onSelect;
    this.onSvgChange = options.onSvgChange;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.viewport.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
    this.viewport.addEventListener('mousedown', (e) => this.handleMouseDown(e));
    window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    window.addEventListener('mouseup', () => this.handleMouseUp());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') this.spaceDown = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.spaceDown = false;
    });

    this.artboard.addEventListener('click', (e) => this.handleClick(e));
  }

  private handleWheel(e: WheelEvent): void {
    if (!e.ctrlKey && !e.metaKey) {
      // Pan with wheel for natural feel.
      this.panX -= e.deltaX;
      this.panY -= e.deltaY;
      this.applyTransform();
      e.preventDefault();
      return;
    }

    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    this.setZoom(this.zoom + delta);
  }

  private handleMouseDown(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const isMiddle = e.button === 1;
    const onBackground = target === this.viewport || target.classList.contains('canvas-viewport-inner');
    if (isMiddle || this.spaceDown || (e.button === 0 && onBackground)) {
      this.isPanning = true;
      this.panStart = { x: e.clientX, y: e.clientY, panX: this.panX, panY: this.panY };
      this.viewport.classList.add('panning');
      e.preventDefault();
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.isPanning || !this.panStart) return;
    this.panX = this.panStart.panX + (e.clientX - this.panStart.x);
    this.panY = this.panStart.panY + (e.clientY - this.panStart.y);
    this.applyTransform();
  }

  private handleMouseUp(): void {
    this.isPanning = false;
    this.panStart = null;
    this.viewport.classList.remove('panning');
  }

  private handleClick(e: MouseEvent): void {
    const target = e.target as Element | null;
    if (!target) return;

    const selectable = target.closest('[data-ll-id]') as HTMLElement | null;
    if (selectable && this.artboard.contains(selectable)) {
      const id = selectable.getAttribute('data-ll-id');
      this.select(id);
    } else {
      this.select(null);
    }
  }

  setZoom(next: number): void {
    this.zoom = Math.min(4, Math.max(0.2, Number(next.toFixed(2))));
    this.applyTransform();
  }

  getZoom(): number {
    return this.zoom;
  }

  zoomIn(): void {
    this.setZoom(this.zoom + 0.1);
  }

  zoomOut(): void {
    this.setZoom(this.zoom - 0.1);
  }

  resetView(): void {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.applyTransform();
  }

  private applyTransform(): void {
    this.artboard.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
  }

  loadSvg(svgCode: string): void {
    const svg = parseSvgElement(svgCode);
    this.ensureIds(svg);

    this.artboard.innerHTML = '';
    this.artboard.appendChild(svg);
    this.applyTransform();
    this.refreshSelectionOutline();
  }

  private ensureIds(svg: SVGSVGElement): void {
    let counter = 1;
    const all = Array.from(svg.querySelectorAll('*'));
    for (const el of all) {
      if (!el.getAttribute('data-ll-id')) {
        el.setAttribute('data-ll-id', `el-${counter++}`);
      }
    }
  }

  getSvgCode(): string {
    const svg = this.artboard.querySelector('svg');
    if (!svg) return '';
    const clone = svg.cloneNode(true) as SVGSVGElement;
    // Keep data-ll-id? It's harmless, but we can strip to keep output clean.
    clone.querySelectorAll('[data-ll-id]').forEach((el) => el.removeAttribute('data-ll-id'));
    return sanitizeSvg(clone.outerHTML);
  }

  getElements(): SvgElementNode[] {
    const svg = this.artboard.querySelector('svg');
    if (!svg) return [];
    const nodes: SvgElementNode[] = [];
    const all = Array.from(svg.querySelectorAll('*'));
    for (const el of all) {
      const tag = el.tagName.toLowerCase();
      if (!SELECTABLE_TAGS.has(tag)) continue;
      const id = el.getAttribute('data-ll-id');
      if (!id) continue;
      const attrs: Record<string, string> = {};
      for (const attr of Array.from(el.attributes)) {
        if (attr.name === 'data-ll-id') continue;
        attrs[attr.name] = attr.value;
      }
      const label = this.buildLabel(tag, el);
      nodes.push({ id, tag, label, attributes: attrs });
    }
    return nodes;
  }

  private buildLabel(tag: string, el: Element): string {
    const id = el.getAttribute('id');
    const fill = el.getAttribute('fill');
    const parts = [tag];
    if (id) parts.push(`#${id}`);
    else if (fill && fill !== 'none') parts.push(fill);
    return parts.join(' ');
  }

  select(id: string | null): void {
    this.selectedId = id;
    this.refreshSelectionOutline();
    this.onSelect(id);
  }

  getSelectedId(): string | null {
    return this.selectedId;
  }

  getSelectedElement(): Element | null {
    if (!this.selectedId) return null;
    return this.artboard.querySelector(`[data-ll-id="${CSS.escape(this.selectedId)}"]`);
  }

  private refreshSelectionOutline(): void {
    this.artboard.querySelectorAll('.ll-selected').forEach((el) => el.classList.remove('ll-selected'));
    const selected = this.getSelectedElement();
    if (selected) {
      selected.classList.add('ll-selected');
    }
  }

  updateSelectedAttributes(attrs: Record<string, string>): void {
    const el = this.getSelectedElement();
    if (!el) return;
    for (const [key, value] of Object.entries(attrs)) {
      if (value === '' || value === null || value === undefined) {
        el.removeAttribute(key);
      } else {
        el.setAttribute(key, value);
      }
    }
    this.refreshSelectionOutline();
    this.onSvgChange(this.getSvgCode(), 'Edit attributes');
  }

  deleteSelected(): void {
    const el = this.getSelectedElement();
    if (!el) return;
    const parent = el.parentElement;
    if (!parent || parent === this.artboard) return; // don't delete root svg
    el.remove();
    this.selectedId = null;
    this.refreshSelectionOutline();
    this.onSelect(null);
    this.onSvgChange(this.getSvgCode(), 'Delete element');
  }

  async exportPng(size: number, transparent: boolean): Promise<string> {
    const svgCode = this.getSvgCode();
    const svgBlob = new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
      const img = await this.loadImage(url);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context not available.');

      if (!transparent) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
      }

      ctx.drawImage(img, 0, 0, size, size);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to rasterize SVG.'));
      img.src = url;
    });
  }
}
