export const IPC = {
  AI_GENERATE_SVG: 'ai:generate-svg',
  AI_GENERATE_SVG_STREAM: 'ai:generate-svg-stream',
  FILE_EXPORT_SVG: 'file:export-svg',
  FILE_EXPORT_PNG: 'file:export-png',
  FILE_SAVE_PROJECT: 'file:save-project',
  FILE_OPEN_PROJECT: 'file:open-project',
  FILE_NEW_PROJECT: 'file:new-project',
  APP_GET_VERSION: 'app:get-version',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];

export const APP_NAME = 'LiteLogo';
export const PROJECT_EXTENSION = 'llogo';
export const DEFAULT_CANVAS_SIZE = 512;
