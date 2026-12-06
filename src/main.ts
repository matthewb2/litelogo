import './styles/main.css';
import { StateStore } from './core/StateStore';
import { HistoryManager } from './core/HistoryManager';
import { CanvasEngine } from './core/CanvasEngine';
import { sanitizeSvg } from './core/SvgSanitizer';
import { mountTopToolbar } from './components/TopToolbar';
import { mountLeftSidebar } from './components/LeftSidebar';
import { mountCenterCanvas } from './components/CenterCanvas';
import { mountRightInspector } from './components/RightInspector';
import type { ChatMessage } from '../shared/types';

function installWebFallback(): void {
  if (window.electronAPI) return;

  const downloadBlob = (name: string, blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  window.electronAPI = {
    async generateSvg() {
      throw new Error('AI generation is available in the Electron desktop app mode (npm run dev:electron).');
    },
    async exportSvg(svgCode: string) {
      downloadBlob('logo.svg', new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' }));
      return { canceled: false, filePath: 'logo.svg' };
    },
    async exportPng(options) {
      const a = document.createElement('a');
      a.href = options.pngDataUrl;
      a.download = `logo-${options.width}x${options.height}.png`;
      a.click();
      return { canceled: false, filePath: a.download };
    },
    async saveProject(project) {
      const name = project.name?.trim() || 'untitled';
      downloadBlob(`${name}.llogo`, new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }));
      return { canceled: false, filePath: `${name}.llogo` };
    },
    async openProject() {
      return await new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.llogo,application/json';
        input.onchange = async () => {
          const file = input.files?.[0];
          if (!file) return resolve({ canceled: true });
          try {
            const text = await file.text();
            const project = JSON.parse(text);
            resolve({ canceled: false, filePath: file.name, project });
          } catch (err) {
            alert('Invalid .llogo file');
            resolve({ canceled: true });
          }
        };
        input.click();
      });
    },
    async getVersion() {
      return 'web';
    },
  };
}

installWebFallback();

const store = new StateStore();
const history = new HistoryManager();

const toolbarEl = document.getElementById('top-toolbar') as HTMLElement;
const leftEl = document.getElementById('left-sidebar') as HTMLElement;
const rightEl = document.getElementById('right-inspector') as HTMLElement;
const viewportEl = document.getElementById('canvas-viewport') as HTMLElement;
const artboardEl = document.getElementById('artboard') as HTMLElement;
const canvasMetaEl = document.getElementById('canvas-meta') as HTMLElement;

let selectedId: string | null = null;

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function setStatus(message: string): void {
  store.set({ status: message });
}

function setSvgExternal(svgCode: string, label: string, pushHistory = true): void {
  const clean = sanitizeSvg(svgCode);
  store.set({ svgCode: clean, selectedElementId: null });
  engine.loadSvg(clean);
  selectedId = null;
  engine.select(null);
  if (pushHistory) {
    history.push({ svgCode: clean, label });
  }
  refreshAll();
}

function setSvgFromEngine(svgCode: string, label: string): void {
  store.set({ svgCode });
  history.push({ svgCode, label });
  refreshAll();
}

const engine = new CanvasEngine({
  viewport: viewportEl,
  artboard: artboardEl,
  onSelect: (id) => {
    selectedId = id;
    store.set({ selectedElementId: id });
    refreshAll();
  },
  onSvgChange: (svgCode, label) => {
    setSvgFromEngine(svgCode, label || 'Edit');
  },
});

const canvas = mountCenterCanvas(viewportEl, artboardEl, canvasMetaEl);

const toolbar = mountTopToolbar(toolbarEl, {
  onProjectNameChange: (name) => store.set({ projectName: name || '제목 없음' }),
  onNew: () => {
    if (!confirmIfDirty()) return;
    const fresh = new StateStore();
    const initial = fresh.get();
    store.set({
      projectName: initial.projectName,
      svgCode: initial.svgCode,
      chatHistory: [],
      selectedElementId: null,
      status: 'New project',
      canvas: initial.canvas,
    });
    history.reset({ svgCode: initial.svgCode, label: 'New' });
    engine.loadSvg(initial.svgCode);
    engine.resetView();
    selectedId = null;
    refreshAll();
  },
  onOpen: async () => {
    try {
      const result = await window.electronAPI.openProject();
      if (result.canceled || !result.project) return;
      store.loadProject(result.project);
      history.reset({ svgCode: result.project.svgCode, label: 'Open' });
      engine.loadSvg(result.project.svgCode);
      selectedId = null;
      engine.select(null);
      setStatus(`Opened ${result.filePath ?? 'project'}`);
      refreshAll();
    } catch (err) {
      reportError(err, 'Failed to open project');
    }
  },
  onSave: async () => {
    try {
      const currentSvg = engine.getSvgCode() || store.get().svgCode;
      store.set({ svgCode: currentSvg });
      const project = store.toProject();
      project.svgCode = currentSvg;
      const result = await window.electronAPI.saveProject(project);
      if (!result.canceled) {
        setStatus(`Saved to ${result.filePath}`);
      }
    } catch (err) {
      reportError(err, 'Failed to save project');
    }
  },
  onExportSvg: async () => {
    try {
      const svg = engine.getSvgCode() || store.get().svgCode;
      const result = await window.electronAPI.exportSvg(svg);
      if (!result.canceled) setStatus(`SVG exported: ${result.filePath}`);
    } catch (err) {
      reportError(err, 'Failed to export SVG');
    }
  },
  onExportPng: async () => {
    try {
      const pngDataUrl = await engine.exportPng(1024, true);
      const result = await window.electronAPI.exportPng({
        pngDataUrl,
        width: 1024,
        height: 1024,
        transparent: true,
      });
      if (!result.canceled) setStatus(`PNG exported: ${result.filePath}`);
    } catch (err) {
      reportError(err, 'Failed to export PNG');
    }
  },
  onUndo: () => {
    const snap = history.undo();
    if (!snap) return;
    store.set({ svgCode: snap.svgCode });
    engine.loadSvg(snap.svgCode);
    engine.select(null);
    selectedId = null;
    setStatus('Undo');
    refreshAll();
  },
  onRedo: () => {
    const snap = history.redo();
    if (!snap) return;
    store.set({ svgCode: snap.svgCode });
    engine.loadSvg(snap.svgCode);
    engine.select(null);
    selectedId = null;
    setStatus('Redo');
    refreshAll();
  },
  onZoomIn: () => {
    engine.zoomIn();
    store.updateCanvas({ zoom: engine.getZoom() });
    refreshAll();
  },
  onZoomOut: () => {
    engine.zoomOut();
    store.updateCanvas({ zoom: engine.getZoom() });
    refreshAll();
  },
  onZoomReset: () => {
    engine.resetView();
    store.updateCanvas({ zoom: 1, panX: 0, panY: 0 });
    refreshAll();
  },
  onToggleGrid: () => {
    store.updateCanvas({ showGrid: !store.get().canvas.showGrid });
    refreshAll();
  },
  onToggleTransparentBg: () => {
    store.updateCanvas({ showTransparentBg: !store.get().canvas.showTransparentBg });
    refreshAll();
  },
});

const left = mountLeftSidebar(leftEl, {
  onGenerate: async (prompt) => {
    const state = store.get();
    if (state.isGenerating) return;

    const userMsg: ChatMessage = {
      id: uid(),
      role: 'user',
      content: prompt,
      createdAt: Date.now(),
    };
    store.addChatMessage(userMsg);
    store.set({ isGenerating: true, status: 'Generating SVG with AI...' });
    refreshAll();

    try {
      const currentSvg = engine.getSvgCode() || state.svgCode;
      const result = await window.electronAPI.generateSvg({
        prompt,
        currentSvg,
        selectedElementId: selectedId || undefined,
        history: store
          .get()
          .chatHistory.filter((m) => m.role !== 'system')
          .slice(-8)
          .map((m) => ({ role: m.role, content: m.content })),
        settings: store.get().aiSettings,
      });

      const clean = sanitizeSvg(result.svg);
      setSvgExternal(clean, `AI: ${prompt.slice(0, 40)}`, true);

      const assistantMsg: ChatMessage = {
        id: uid(),
        role: 'assistant',
        content: `Generated SVG for: "${prompt}"`,
        createdAt: Date.now(),
      };
      store.addChatMessage(assistantMsg);
      store.set({ status: 'AI generation complete' });
      left.setPrompt('');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const assistantMsg: ChatMessage = {
        id: uid(),
        role: 'assistant',
        content: `Error: ${message}`,
        createdAt: Date.now(),
      };
      store.addChatMessage(assistantMsg);
      store.set({ status: 'AI generation failed' });
    } finally {
      store.set({ isGenerating: false });
      refreshAll();
    }
  },
  onSettingsChange: (patch) => {
    store.updateAiSettings(patch);
  },
  onClearChat: () => {
    store.set({ chatHistory: [] });
    refreshAll();
  },
});

const inspector = mountRightInspector(rightEl, {
  onSelectElement: (id) => {
    engine.select(id);
  },
  onChangeAttributes: (attrs) => {
    engine.updateSelectedAttributes(attrs);
  },
  onDeleteSelected: () => {
    engine.deleteSelected();
  },
  onApplyCode: (svgCode) => {
    try {
      setSvgExternal(svgCode, 'Manual code edit', true);
      setStatus('SVG code applied');
    } catch (err) {
      reportError(err, 'Invalid SVG code');
    }
  },
});

function confirmIfDirty(): boolean {
  return true;
}

function reportError(err: unknown, prefix: string): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(prefix, err);
  store.set({ status: `${prefix}: ${message}` });
  alert(`${prefix}\n\n${message}`);
  refreshAll();
}

function refreshAll(): void {
  const state = store.get();
  toolbar.update(state, history.canUndo, history.canRedo);
  left.update(state);
  canvas.update(state);
  const elements = engine.getElements();
  inspector.update(state, elements, selectedId);
  document.title = `${state.projectName} - LiteLogo`;
}

function init(): void {
  const initial = store.get();
  engine.loadSvg(initial.svgCode);
  history.reset({ svgCode: sanitizeSvg(initial.svgCode), label: 'Initial' });
  refreshAll();

  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    const isTyping = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
      e.preventDefault();
      if (e.shiftKey) toolbarEl.querySelector<HTMLButtonElement>('#btn-redo')?.click();
      else toolbarEl.querySelector<HTMLButtonElement>('#btn-undo')?.click();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTyping) {
      e.preventDefault();
      toolbarEl.querySelector<HTMLButtonElement>('#btn-redo')?.click();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !isTyping) {
      e.preventDefault();
      toolbarEl.querySelector<HTMLButtonElement>('#btn-save')?.click();
    }
    if (e.key === 'Delete' && !isTyping && selectedId) {
      e.preventDefault();
      engine.deleteSelected();
    }
  });
}

init();
