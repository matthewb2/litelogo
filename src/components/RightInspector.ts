import type { SvgElementNode } from '../../shared/types';
import type { AppState } from '../core/StateStore';

export interface RightInspectorHandlers {
  onSelectElement: (id: string | null) => void;
  onChangeAttributes: (attrs: Record<string, string>) => void;
  onDeleteSelected: () => void;
  onApplyCode: (svgCode: string) => void;
}

export interface RightInspector {
  update(state: AppState, elements: SvgElementNode[], selectedId: string | null): void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colorValue(value: string | undefined): string {
  if (!value) return '#000000';
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const r = value[1];
    const g = value[2];
    const b = value[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#000000';
}

export function mountRightInspector(container: HTMLElement, handlers: RightInspectorHandlers): RightInspector {
  container.innerHTML = `
    <div class="inspector-section">
      <div class="panel-title"><span>선택</span><span id="selection-label" class="subtle">없음</span></div>
      <div id="selection-body"></div>
    </div>

    <div class="inspector-section">
      <div class="panel-title"><span>레이어</span><span id="layer-count" class="subtle">0</span></div>
      <div id="layer-list" class="layer-list"></div>
    </div>

    <div class="inspector-section" style="border-bottom:none; flex:1; min-height:0; display:flex; flex-direction:column;">
      <div class="panel-title"><span>SVG 코드</span><span class="subtle">편집 가능</span></div>
      <textarea id="code-view" class="code-view" spellcheck="false"></textarea>
      <div class="row" style="margin-top:8px;">
        <button id="btn-apply-code" class="btn" style="flex:1;">코드 적용</button>
      </div>
      <div class="hint">여기서 수정한 내용은 현재 SVG를 대체합니다. 정밀한 수동 편집에 사용하세요.</div>
    </div>
  `;

  const byId = <T extends HTMLElement>(id: string) => container.querySelector<T>(`#${id}`)!;
  const selectionLabel = byId<HTMLSpanElement>('selection-label');
  const selectionBody = byId<HTMLDivElement>('selection-body');
  const layerList = byId<HTMLDivElement>('layer-list');
  const layerCount = byId<HTMLSpanElement>('layer-count');
  const codeView = byId<HTMLTextAreaElement>('code-view');
  const applyCodeBtn = byId<HTMLButtonElement>('btn-apply-code');

  let lastSelectedId: string | null = null;
  let lastSvgCode = '';

  applyCodeBtn.addEventListener('click', () => {
    handlers.onApplyCode(codeView.value);
  });

  function renderSelection(selected: SvgElementNode | null) {
    if (!selected) {
      selectionLabel.textContent = '없음';
      selectionBody.innerHTML = `<div class="inspector-empty">캔버스에서 도형을 클릭하면 속성을 확인하고 편집할 수 있습니다.</div>`;
      return;
    }

    selectionLabel.textContent = selected.tag;
    const a = selected.attributes;
    const fill = a['fill'] ?? '';
    const stroke = a['stroke'] ?? '';
    const strokeWidth = a['stroke-width'] ?? '';
    const opacity = a['opacity'] ?? '1';
    const transform = a['transform'] ?? '';
    const idAttr = a['id'] ?? '';

    selectionBody.innerHTML = `
      <div class="prop-grid">
        <div class="prop">
          <label>채우기</label>
          <div class="row" style="gap:6px;">
            <input id="prop-fill-color" type="color" value="${escapeHtml(colorValue(fill))}" style="width:42px; flex:0 0 42px; padding:3px;" />
            <input id="prop-fill" class="mono" value="${escapeHtml(fill)}" placeholder="none / #hex" />
          </div>
        </div>
        <div class="prop">
          <label>선</label>
          <div class="row" style="gap:6px;">
            <input id="prop-stroke-color" type="color" value="${escapeHtml(colorValue(stroke))}" style="width:42px; flex:0 0 42px; padding:3px;" />
            <input id="prop-stroke" class="mono" value="${escapeHtml(stroke)}" placeholder="none / #hex" />
          </div>
        </div>
        <div class="prop">
          <label>선 두께</label>
          <input id="prop-stroke-width" value="${escapeHtml(strokeWidth)}" placeholder="예: 2" />
        </div>
        <div class="prop">
          <label>불투명도</label>
          <input id="prop-opacity" value="${escapeHtml(opacity)}" placeholder="0 - 1" />
        </div>
        <div class="prop full">
          <label>변형</label>
          <input id="prop-transform" class="mono" value="${escapeHtml(transform)}" placeholder="rotate(...) translate(...)" />
        </div>
        <div class="prop full">
          <label>요소 ID</label>
          <input id="prop-id" class="mono" value="${escapeHtml(idAttr)}" placeholder="선택 ID" />
        </div>
      </div>
      <div class="row" style="margin-top:10px;">
        <button id="btn-delete-el" class="btn danger" style="flex:1;">요소 삭제</button>
      </div>
    `;

    const bind = (id: string, attr: string) => {
      const input = selectionBody.querySelector<HTMLInputElement>(`#${id}`);
      if (!input) return;
      input.addEventListener('change', () => {
        handlers.onChangeAttributes({ [attr]: input.value });
      });
    };

    bind('prop-fill', 'fill');
    bind('prop-stroke', 'stroke');
    bind('prop-stroke-width', 'stroke-width');
    bind('prop-opacity', 'opacity');
    bind('prop-transform', 'transform');
    bind('prop-id', 'id');

    const fillColor = selectionBody.querySelector<HTMLInputElement>('#prop-fill-color');
    const fillText = selectionBody.querySelector<HTMLInputElement>('#prop-fill');
    fillColor?.addEventListener('input', () => {
      if (fillText) fillText.value = fillColor.value;
      handlers.onChangeAttributes({ fill: fillColor.value });
    });

    const strokeColor = selectionBody.querySelector<HTMLInputElement>('#prop-stroke-color');
    const strokeText = selectionBody.querySelector<HTMLInputElement>('#prop-stroke');
    strokeColor?.addEventListener('input', () => {
      if (strokeText) strokeText.value = strokeColor.value;
      handlers.onChangeAttributes({ stroke: strokeColor.value });
    });

    selectionBody.querySelector<HTMLButtonElement>('#btn-delete-el')?.addEventListener('click', () => {
      handlers.onDeleteSelected();
    });
  }

  function renderLayers(elements: SvgElementNode[], selectedId: string | null) {
    layerCount.textContent = String(elements.length);
    if (elements.length === 0) {
      layerList.innerHTML = `<div class="inspector-empty">편집 가능한 요소가 없습니다.</div>`;
      return;
    }

    const items = [...elements].reverse();
    layerList.innerHTML = items
      .map((el) => {
        const active = el.id === selectedId ? 'active' : '';
        const fill = el.attributes['fill'];
        const dotColor = fill && fill !== 'none' ? fill : '#555d6e';
        return `
          <div class="layer-item ${active}" data-id="${escapeHtml(el.id)}" title="${escapeHtml(el.label)}">
            <span class="layer-tag">${escapeHtml(el.tag)}</span>
            <span class="layer-name">${escapeHtml(el.label)}</span>
            <span class="layer-dot" style="background:${escapeHtml(dotColor)}"></span>
          </div>
        `;
      })
      .join('');

    layerList.querySelectorAll<HTMLElement>('.layer-item').forEach((item) => {
      item.addEventListener('click', () => {
        const id = item.getAttribute('data-id');
        handlers.onSelectElement(id);
      });
    });
  }

  return {
    update(state: AppState, elements: SvgElementNode[], selectedId: string | null) {
      if (state.svgCode !== lastSvgCode && document.activeElement !== codeView) {
        codeView.value = state.svgCode;
        lastSvgCode = state.svgCode;
      }

      const selected = elements.find((el) => el.id === selectedId) || null;
      const selectionIdentity = selected ? selected.id : 'none';
      const prevIdentity = selectionBody.dataset.identity || '';
      if (selectionIdentity !== prevIdentity) {
        renderSelection(selected);
        selectionBody.dataset.identity = selectionIdentity;
        lastSelectedId = selectedId;
      } else if (selected) {
        const sync = (id: string, value: string) => {
          const el = selectionBody.querySelector<HTMLInputElement>(`#${id}`);
          if (el && document.activeElement !== el) el.value = value;
        };
        sync('prop-fill', selected.attributes['fill'] ?? '');
        sync('prop-stroke', selected.attributes['stroke'] ?? '');
        sync('prop-stroke-width', selected.attributes['stroke-width'] ?? '');
        sync('prop-opacity', selected.attributes['opacity'] ?? '1');
        sync('prop-transform', selected.attributes['transform'] ?? '');
        sync('prop-id', selected.attributes['id'] ?? '');
        const fillColor = selectionBody.querySelector<HTMLInputElement>('#prop-fill-color');
        if (fillColor && document.activeElement !== fillColor) fillColor.value = colorValue(selected.attributes['fill']);
        const strokeColor = selectionBody.querySelector<HTMLInputElement>('#prop-stroke-color');
        if (strokeColor && document.activeElement !== strokeColor) strokeColor.value = colorValue(selected.attributes['stroke']);
      }

      const layerKey = JSON.stringify({ ids: elements.map((e) => e.id + ':' + (e.attributes['fill'] || '')), selectedId });
      if (layerList.dataset.key !== layerKey) {
        renderLayers(elements, selectedId);
        layerList.dataset.key = layerKey;
      }

      void lastSelectedId;
    },
  };
}
