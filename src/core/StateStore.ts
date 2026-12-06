import type { AiSettings, CanvasSettings, ChatMessage, LogoProject } from '../../shared/types';
import { DEFAULT_CANVAS_SIZE } from '../../shared/constants';

export interface AppState {
  projectName: string;
  svgCode: string;
  selectedElementId: string | null;
  chatHistory: ChatMessage[];
  canvas: CanvasSettings;
  aiSettings: AiSettings;
  isGenerating: boolean;
  status: string;
}

type Listener = (state: AppState, changed: Partial<AppState>) => void;

const STORAGE_KEY = 'litelogo.aiSettings.v1';

function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings>;
      return {
        provider: parsed.provider ?? 'openai',
        apiKey: parsed.apiKey ?? '',
        model: parsed.model ?? 'gpt-4o-mini',
        baseUrl: parsed.baseUrl ?? '',
      };
    }
  } catch {
    // ignore
  }
  return {
    provider: 'openai',
    apiKey: '',
    model: 'gpt-4o-mini',
    baseUrl: '',
  };
}

function defaultSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DEFAULT_CANVAS_SIZE} ${DEFAULT_CANVAS_SIZE}" width="${DEFAULT_CANVAS_SIZE}" height="${DEFAULT_CANVAS_SIZE}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4F8CFF" />
      <stop offset="100%" stop-color="#7C4DFF" />
    </linearGradient>
  </defs>
  <rect x="96" y="96" width="320" height="320" rx="96" fill="url(#bgGrad)" />
  <path d="M196 332 L256 172 L316 332 M220 284 L292 284" fill="none" stroke="#FFFFFF" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="256" cy="236" r="18" fill="#FFFFFF" opacity="0.9" />
</svg>`;
}

export class StateStore {
  private listeners = new Set<Listener>();
  private state: AppState;

  constructor() {
    this.state = {
      projectName: '제목 없음',
      svgCode: defaultSvg(),
      selectedElementId: null,
      chatHistory: [],
      canvas: {
        zoom: 1,
        panX: 0,
        panY: 0,
        showGrid: true,
        showTransparentBg: true,
      },
      aiSettings: loadAiSettings(),
      isGenerating: false,
      status: '준비됨',
    };
  }

  get(): AppState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  set(patch: Partial<AppState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state, patch);
  }

  updateCanvas(patch: Partial<CanvasSettings>): void {
    this.set({ canvas: { ...this.state.canvas, ...patch } });
  }

  updateAiSettings(patch: Partial<AiSettings>): void {
    const next = { ...this.state.aiSettings, ...patch };
    this.set({ aiSettings: next });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  addChatMessage(message: ChatMessage): void {
    this.set({ chatHistory: [...this.state.chatHistory, message] });
  }

  toProject(): LogoProject {
    return {
      version: '1.0',
      name: this.state.projectName,
      svgCode: this.state.svgCode,
      chatHistory: this.state.chatHistory,
      canvasSettings: this.state.canvas,
      updatedAt: Date.now(),
    };
  }

  loadProject(project: LogoProject): void {
    this.set({
      projectName: project.name || '제목 없음',
      svgCode: project.svgCode,
      chatHistory: project.chatHistory || [],
      canvas: { ...this.state.canvas, ...project.canvasSettings },
      selectedElementId: null,
      status: '프로젝트를 불러왔습니다',
    });
  }
}
