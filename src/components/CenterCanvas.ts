import type { AppState } from '../core/StateStore';

export interface CenterCanvas {
  update(state: AppState): void;
  getViewport(): HTMLElement;
  getArtboard(): HTMLElement;
}

export function mountCenterCanvas(
  viewport: HTMLElement,
  artboard: HTMLElement,
  meta: HTMLElement,
): CenterCanvas {
  return {
    update(state: AppState) {
      meta.textContent = `Zoom ${Math.round(state.canvas.zoom * 100)}%`;
      artboard.classList.toggle('transparent-bg', state.canvas.showTransparentBg);
      viewport.style.backgroundImage = state.canvas.showGrid
        ? 'radial-gradient(circle at 1px 1px, #1d2230 1px, transparent 1px)'
        : 'none';
    },
    getViewport() {
      return viewport;
    },
    getArtboard() {
      return artboard;
    },
  };
}
