import type { AppState } from '../core/StateStore';

export interface TopToolbarHandlers {
  onProjectNameChange: (name: string) => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onToggleGrid: () => void;
  onToggleTransparentBg: () => void;
}

export interface TopToolbar {
  update(state: AppState, canUndo: boolean, canRedo: boolean): void;
}

export function mountTopToolbar(container: HTMLElement, handlers: TopToolbarHandlers): TopToolbar {
  container.innerHTML = `
    <div class="toolbar-left">
      <div class="brand">
        <div class="brand-mark">L</div>
        <div class="brand-name">Lite<span>Logo</span></div>
      </div>
      <input id="project-name" class="project-name" value="제목 없음" title="프로젝트 이름" spellcheck="false" />
    </div>
    <div class="toolbar-center">
      <button id="btn-new" class="btn ghost" title="새 프로젝트">새로 만들기</button>
      <button id="btn-open" class="btn ghost" title=".llogo 프로젝트 열기">열기</button>
      <button id="btn-save" class="btn ghost" title="프로젝트 저장 (.llogo)">저장</button>
      <div class="divider"></div>
      <button id="btn-undo" class="btn icon" title="실행 취소 (Ctrl+Z)">↶</button>
      <button id="btn-redo" class="btn icon" title="다시 실행 (Ctrl+Y)">↷</button>
      <div class="divider"></div>
      <button id="btn-zoom-out" class="btn icon" title="축소">−</button>
      <div id="zoom-label" class="zoom-label">100%</div>
      <button id="btn-zoom-in" class="btn icon" title="확대">+</button>
      <button id="btn-zoom-reset" class="btn ghost" title="보기 초기화">초기화</button>
    </div>
    <div class="toolbar-right">
      <button id="btn-toggle-grid" class="btn ghost" title="격자 표시/숨기기">격자</button>
      <button id="btn-toggle-bg" class="btn ghost" title="투명 배경 표시/숨기기">투명 배경</button>
      <div class="divider"></div>
      <button id="btn-export-svg" class="btn" title="SVG로 내보내기">SVG 내보내기</button>
      <button id="btn-export-png" class="btn primary" title="PNG로 내보내기">PNG 내보내기</button>
    </div>
  `;

  const byId = <T extends HTMLElement>(id: string) => container.querySelector<T>(`#${id}`)!;

  const nameInput = byId<HTMLInputElement>('project-name');
  const undoBtn = byId<HTMLButtonElement>('btn-undo');
  const redoBtn = byId<HTMLButtonElement>('btn-redo');
  const zoomLabel = byId<HTMLDivElement>('zoom-label');
  const gridBtn = byId<HTMLButtonElement>('btn-toggle-grid');
  const bgBtn = byId<HTMLButtonElement>('btn-toggle-bg');

  nameInput.addEventListener('input', () => handlers.onProjectNameChange(nameInput.value));
  byId<HTMLButtonElement>('btn-new').addEventListener('click', handlers.onNew);
  byId<HTMLButtonElement>('btn-open').addEventListener('click', handlers.onOpen);
  byId<HTMLButtonElement>('btn-save').addEventListener('click', handlers.onSave);
  byId<HTMLButtonElement>('btn-export-svg').addEventListener('click', handlers.onExportSvg);
  byId<HTMLButtonElement>('btn-export-png').addEventListener('click', handlers.onExportPng);
  undoBtn.addEventListener('click', handlers.onUndo);
  redoBtn.addEventListener('click', handlers.onRedo);
  byId<HTMLButtonElement>('btn-zoom-in').addEventListener('click', handlers.onZoomIn);
  byId<HTMLButtonElement>('btn-zoom-out').addEventListener('click', handlers.onZoomOut);
  byId<HTMLButtonElement>('btn-zoom-reset').addEventListener('click', handlers.onZoomReset);
  gridBtn.addEventListener('click', handlers.onToggleGrid);
  bgBtn.addEventListener('click', handlers.onToggleTransparentBg);

  return {
    update(state: AppState, canUndo: boolean, canRedo: boolean) {
      if (document.activeElement !== nameInput) {
        nameInput.value = state.projectName;
      }
      undoBtn.disabled = !canUndo;
      redoBtn.disabled = !canRedo;
      zoomLabel.textContent = `${Math.round(state.canvas.zoom * 100)}%`;
      gridBtn.style.color = state.canvas.showGrid ? 'var(--text)' : '';
      bgBtn.style.color = state.canvas.showTransparentBg ? 'var(--text)' : '';
    },
  };
}
