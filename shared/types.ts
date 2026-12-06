export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: number;
}

export type AiProvider = 'openai' | 'anthropic' | 'gemini';

export interface AiSettings {
  provider: AiProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface AiGenerateRequest {
  prompt: string;
  currentSvg?: string;
  selectedElementId?: string;
  history: Pick<ChatMessage, 'role' | 'content'>[];
  settings: AiSettings;
}

export interface AiGenerateResult {
  svg: string;
  raw: string;
}

export interface CanvasSettings {
  zoom: number;
  panX: number;
  panY: number;
  showGrid: boolean;
  showTransparentBg: boolean;
}

export interface LogoProject {
  version: '1.0';
  name: string;
  svgCode: string;
  chatHistory: ChatMessage[];
  canvasSettings: CanvasSettings;
  updatedAt: number;
}

export interface SvgElementNode {
  id: string;
  tag: string;
  label: string;
  attributes: Record<string, string>;
}

export interface ExportPngOptions {
  pngDataUrl: string;
  width: number;
  height: number;
  transparent: boolean;
}

export interface FileSaveResult {
  canceled: boolean;
  filePath?: string;
}

export interface FileOpenResult {
  canceled: boolean;
  filePath?: string;
  project?: LogoProject;
}

export interface ElectronAPI {
  generateSvg(request: AiGenerateRequest): Promise<AiGenerateResult>;
  exportSvg(svgCode: string): Promise<FileSaveResult>;
  exportPng(options: ExportPngOptions): Promise<FileSaveResult>;
  saveProject(project: LogoProject): Promise<FileSaveResult>;
  openProject(): Promise<FileOpenResult>;
  getVersion(): Promise<string>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
