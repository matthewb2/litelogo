import { ipcMain } from 'electron';
import { IPC } from '../../../shared/constants';
import type { AiGenerateRequest, AiGenerateResult } from '../../../shared/types';
import { generateSvg } from '../services/aiService';

export function registerAiHandlers(): void {
  ipcMain.handle(IPC.AI_GENERATE_SVG, async (_event, request: AiGenerateRequest): Promise<AiGenerateResult> => {
    return generateSvg(request);
  });
}
