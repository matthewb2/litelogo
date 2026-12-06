import { dialog, ipcMain, app } from 'electron';
import { readFile } from 'fs/promises';
import { IPC, PROJECT_EXTENSION } from '../../../shared/constants';
import type {
  ExportPngOptions,
  FileOpenResult,
  FileSaveResult,
  LogoProject,
} from '../../../shared/types';
import { saveBinaryFile, saveTextFile } from '../services/exportService';

function isLogoProject(value: unknown): value is LogoProject {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    v.version === '1.0' &&
    typeof v.name === 'string' &&
    typeof v.svgCode === 'string' &&
    Array.isArray(v.chatHistory) &&
    typeof v.canvasSettings === 'object'
  );
}

export function registerFileHandlers(): void {
  ipcMain.handle(IPC.APP_GET_VERSION, async (): Promise<string> => {
    return app.getVersion();
  });

  ipcMain.handle(IPC.FILE_EXPORT_SVG, async (_event, svgCode: string): Promise<FileSaveResult> => {
    return saveTextFile(
      'logo.svg',
      [{ name: 'SVG Image', extensions: ['svg'] }],
      svgCode,
    );
  });

  ipcMain.handle(IPC.FILE_EXPORT_PNG, async (_event, options: ExportPngOptions): Promise<FileSaveResult> => {
    const base64 = options.pngDataUrl.replace(/^data:image\/png;base64,/, '');
    const buffer = Buffer.from(base64, 'base64');
    const sizeLabel = `${options.width}x${options.height}`;
    return saveBinaryFile(
      `logo-${sizeLabel}.png`,
      [{ name: 'PNG Image', extensions: ['png'] }],
      buffer,
    );
  });

  ipcMain.handle(IPC.FILE_SAVE_PROJECT, async (_event, project: LogoProject): Promise<FileSaveResult> => {
    const name = project.name?.trim() || 'untitled';
    return saveTextFile(
      `${name}.${PROJECT_EXTENSION}`,
      [{ name: 'LiteLogo Project', extensions: [PROJECT_EXTENSION] }],
      JSON.stringify(project, null, 2),
    );
  });

  ipcMain.handle(IPC.FILE_OPEN_PROJECT, async (): Promise<FileOpenResult> => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'LiteLogo Project', extensions: [PROJECT_EXTENSION] }],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const raw = await readFile(filePath, 'utf-8');
    const parsed: unknown = JSON.parse(raw);
    if (!isLogoProject(parsed)) {
      throw new Error('The selected file is not a valid LiteLogo project.');
    }

    return { canceled: false, filePath, project: parsed };
  });
}
