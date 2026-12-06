import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../../shared/constants';
import type {
  AiGenerateRequest,
  AiGenerateResult,
  ElectronAPI,
  ExportPngOptions,
  FileOpenResult,
  FileSaveResult,
  LogoProject,
} from '../../shared/types';

const api: ElectronAPI = {
  generateSvg(request: AiGenerateRequest): Promise<AiGenerateResult> {
    return ipcRenderer.invoke(IPC.AI_GENERATE_SVG, request);
  },
  exportSvg(svgCode: string): Promise<FileSaveResult> {
    return ipcRenderer.invoke(IPC.FILE_EXPORT_SVG, svgCode);
  },
  exportPng(options: ExportPngOptions): Promise<FileSaveResult> {
    return ipcRenderer.invoke(IPC.FILE_EXPORT_PNG, options);
  },
  saveProject(project: LogoProject): Promise<FileSaveResult> {
    return ipcRenderer.invoke(IPC.FILE_SAVE_PROJECT, project);
  },
  openProject(): Promise<FileOpenResult> {
    return ipcRenderer.invoke(IPC.FILE_OPEN_PROJECT);
  },
  getVersion(): Promise<string> {
    return ipcRenderer.invoke(IPC.APP_GET_VERSION);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
