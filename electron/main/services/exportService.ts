import { dialog } from 'electron';
import { writeFile } from 'fs/promises';
import type { FileSaveResult } from '../../../shared/types';

export async function saveTextFile(
  defaultName: string,
  filters: Electron.FileFilter[],
  content: string,
): Promise<FileSaveResult> {
  const result = await dialog.showSaveDialog({
    defaultPath: defaultName,
    filters,
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  await writeFile(result.filePath, content, 'utf-8');
  return { canceled: false, filePath: result.filePath };
}

export async function saveBinaryFile(
  defaultName: string,
  filters: Electron.FileFilter[],
  data: Buffer,
): Promise<FileSaveResult> {
  const result = await dialog.showSaveDialog({
    defaultPath: defaultName,
    filters,
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  await writeFile(result.filePath, data);
  return { canceled: false, filePath: result.filePath };
}
