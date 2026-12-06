import type { AppState } from '../core/StateStore';
import type { AiProvider, AiSettings, ChatMessage } from '../../shared/types';

export interface LeftSidebarHandlers {
  onGenerate: (prompt: string) => void;
  onSettingsChange: (patch: Partial<AiSettings>) => void;
  onClearChat: () => void;
}

export interface LeftSidebar {
  update(state: AppState): void;
  getPrompt(): string;
  setPrompt(value: string): void;
}

const PRESETS = [
  '미니멀한 기하학 여우 로고, 주황색 그라데이션',
  '문자 "L" 모노그램, 깔끔한 산세리프',
  '추상적인 잎 로고, 친환경 그린 스타일',
  '로켓 아이콘, 볼드한 플랫 스타트업 로고',
  '커피 컵 배지, 따뜻한 라운드 스타일',
];

const PROVIDER_MODELS: Record<AiProvider, string> = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-4-20250514',
  gemini: 'gemini-2.0-flash',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderChat(messages: ChatMessage[]): string {
  if (messages.length === 0) {
    return `
      <div class="chat-empty">
        <div class="icon">✦</div>
        <div>원하는 로고를 설명해 주세요.<br/>AI가 편집 가능한 SVG를 생성합니다.</div>
      </div>
    `;
  }

  return messages
    .filter((m) => m.role !== 'system')
    .map((m) => {
      const role = m.role === 'user' ? '나' : 'LiteLogo AI';
      const cls = m.role === 'user' ? 'user' : 'assistant';
      return `
        <div class="msg ${cls}">
          <div class="msg-meta">${role}</div>
          <div>${escapeHtml(m.content)}</div>
        </div>
      `;
    })
    .join('');
}

export function mountLeftSidebar(container: HTMLElement, handlers: LeftSidebarHandlers): LeftSidebar {
  container.innerHTML = `
    <div class="panel ai-header">
      <div class="panel-title" style="margin-bottom:0;">
        <span class="ai-header-title">AI 어시스턴트</span>
        <div class="row" style="gap:6px; flex:0 0 auto;">
          <button id="settings-toggle" class="settings-toggle ai-settings-btn">설정</button>
          <button id="ai-collapse-btn" class="btn icon ai-collapse-btn" title="AI 패널 접기/펼치기">⟩</button>
        </div>
      </div>
    </div>

    <div class="ai-body" style="display:flex; flex-direction:column; min-height:0; flex:1;">
      <div class="panel">
        <div id="settings-body" class="settings-body">
          <div class="field">
            <label for="ai-provider">제공자</label>
            <select id="ai-provider" class="input">
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="gemini">Gemini</option>
            </select>
          </div>
          <div class="field">
            <label for="ai-model">모델</label>
            <input id="ai-model" class="input" placeholder="모델 이름" spellcheck="false" />
          </div>
          <div class="field">
            <label for="ai-key">API 키</label>
            <input id="ai-key" class="input" type="password" placeholder="API 키 입력" spellcheck="false" />
          </div>
          <div class="field">
            <label for="ai-base-url">기본 URL (선택)</label>
            <input id="ai-base-url" class="input" placeholder="사용자 지정 엔드포인트" spellcheck="false" />
          </div>
          <div class="hint">API 키는 이 기기에 저장되며 선택한 제공자에만 전송됩니다.</div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title"><span>프롬프트</span><span class="subtle">SVG 생성</span></div>
        <div class="field">
          <textarea id="prompt-input" class="input" placeholder="예: 미니멀한 기하학 스타일의 여우 로고, 주황색 그라데이션"></textarea>
        </div>
        <div class="row">
          <button id="btn-generate" class="btn primary" style="flex:1;">SVG 생성</button>
        </div>
        <div class="hint">팁: 캔버스에서 도형을 선택한 뒤, 해당 요소만 수정하도록 요청할 수 있습니다.</div>
      </div>

      <div class="panel">
        <div class="panel-title"><span>스타일 프리셋</span></div>
        <div id="preset-list" class="preset-list"></div>
      </div>

      <div class="panel grow" style="border-bottom:none; min-height:0;">
        <div class="panel-title">
          <span>기록</span>
          <button id="btn-clear-chat" class="settings-toggle">지우기</button>
        </div>
        <div id="chat-list" class="chat-list"></div>
      </div>
    </div>
  `;

  const byId = <T extends HTMLElement>(id: string) => container.querySelector<T>(`#${id}`)!;

  const settingsToggle = byId<HTMLButtonElement>('settings-toggle');
  const settingsBody = byId<HTMLDivElement>('settings-body');
  const providerInput = byId<HTMLSelectElement>('ai-provider');
  const modelInput = byId<HTMLInputElement>('ai-model');
  const keyInput = byId<HTMLInputElement>('ai-key');
  const baseUrlInput = byId<HTMLInputElement>('ai-base-url');
  const promptInput = byId<HTMLTextAreaElement>('prompt-input');
  const generateBtn = byId<HTMLButtonElement>('btn-generate');
  const presetList = byId<HTMLDivElement>('preset-list');
  const chatList = byId<HTMLDivElement>('chat-list');
  const clearChatBtn = byId<HTMLButtonElement>('btn-clear-chat');
  const collapseBtn = byId<HTMLButtonElement>('ai-collapse-btn');
  const workspace = document.getElementById('workspace');

  const applyCollapsedState = (collapsed: boolean) => {
    container.classList.toggle('collapsed', collapsed);
    workspace?.classList.toggle('ai-collapsed', collapsed);
    collapseBtn.textContent = collapsed ? '⟨' : '⟩';
    collapseBtn.title = collapsed ? 'AI 패널 펼치기' : 'AI 패널 접기';
  };

  collapseBtn.addEventListener('click', () => {
    applyCollapsedState(!container.classList.contains('collapsed'));
  });

  settingsToggle.addEventListener('click', () => {
    settingsBody.classList.toggle('hidden');
    settingsToggle.textContent = settingsBody.classList.contains('hidden') ? '설정 보기' : '설정';
  });

  providerInput.addEventListener('change', () => {
    const provider = providerInput.value as AiProvider;
    handlers.onSettingsChange({
      provider,
      model: PROVIDER_MODELS[provider],
    });
    modelInput.value = PROVIDER_MODELS[provider];
  });

  modelInput.addEventListener('input', () => handlers.onSettingsChange({ model: modelInput.value }));
  keyInput.addEventListener('input', () => handlers.onSettingsChange({ apiKey: keyInput.value }));
  baseUrlInput.addEventListener('input', () => handlers.onSettingsChange({ baseUrl: baseUrlInput.value }));

  generateBtn.addEventListener('click', () => {
    const prompt = promptInput.value.trim();
    if (prompt) handlers.onGenerate(prompt);
  });

  promptInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const prompt = promptInput.value.trim();
      if (prompt) handlers.onGenerate(prompt);
    }
  });

  presetList.innerHTML = PRESETS.map((p) => `<button class="preset" type="button">${escapeHtml(p)}</button>`).join('');
  presetList.querySelectorAll<HTMLButtonElement>('.preset').forEach((btn, i) => {
    btn.addEventListener('click', () => {
      promptInput.value = PRESETS[i];
      promptInput.focus();
    });
  });

  clearChatBtn.addEventListener('click', handlers.onClearChat);

  let lastChatLen = -1;

  return {
    update(state: AppState) {
      if (document.activeElement !== providerInput) providerInput.value = state.aiSettings.provider;
      if (document.activeElement !== modelInput) modelInput.value = state.aiSettings.model;
      if (document.activeElement !== keyInput) keyInput.value = state.aiSettings.apiKey;
      if (document.activeElement !== baseUrlInput) baseUrlInput.value = state.aiSettings.baseUrl || '';

      generateBtn.disabled = state.isGenerating;
      generateBtn.textContent = state.isGenerating ? '생성 중...' : 'SVG 생성';
      promptInput.disabled = state.isGenerating;

      if (state.chatHistory.length !== lastChatLen) {
        chatList.innerHTML = renderChat(state.chatHistory);
        chatList.scrollTop = chatList.scrollHeight;
        lastChatLen = state.chatHistory.length;
      }
    },
    getPrompt() {
      return promptInput.value;
    },
    setPrompt(value: string) {
      promptInput.value = value;
    },
  };
}
