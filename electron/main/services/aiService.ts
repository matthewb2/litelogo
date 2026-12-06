import type { AiGenerateRequest, AiGenerateResult } from '../../../shared/types';

const SYSTEM_PROMPT = `You are LiteLogo, an expert SVG logo designer.
Return ONLY a valid SVG markup. No markdown, no code fences, no explanation.

Rules:
- Output a single <svg> root element.
- Always include viewBox="0 0 512 512" and width="512" height="512".
- Use clean, well-structured shapes (paths, circles, rects, etc.).
- Prefer vector shapes over raster images. Do not use external links, scripts, or foreignObject.
- Keep the design scalable and centered with comfortable padding.
- Use professional color choices; gradients/defs are allowed when appropriate.
- If the user asks to refine an existing logo, preserve its identity while applying the requested changes.
- When a specific element is selected, focus changes on that element when relevant.`;

function buildUserPrompt(req: AiGenerateRequest): string {
  const parts: string[] = [];
  parts.push(`Design request: ${req.prompt}`);

  if (req.selectedElementId) {
    parts.push(`Selected element id: ${req.selectedElementId}`);
  }

  if (req.currentSvg) {
    parts.push('Current SVG to refine (apply the request to this SVG):');
    parts.push(req.currentSvg);
  } else {
    parts.push('There is no existing SVG yet. Create a new logo from scratch.');
  }

  return parts.join('\n\n');
}

function extractSvg(text: string): string {
  const fenced = text.match(/```(?:svg|xml)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : text).trim();
  const start = candidate.indexOf('<svg');
  const end = candidate.lastIndexOf('</svg>');
  if (start === -1 || end === -1) {
    throw new Error('The AI response did not contain a valid <svg> element.');
  }
  return candidate.slice(start, end + '</svg>'.length).trim();
}

async function callOpenAI(req: AiGenerateRequest): Promise<string> {
  const baseUrl = (req.settings.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = req.settings.model || 'gpt-4o-mini';
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${req.settings.apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        ...req.history.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: buildUserPrompt(req) },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`OpenAI request failed (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('OpenAI returned an empty response.');
  return content;
}

async function callAnthropic(req: AiGenerateRequest): Promise<string> {
  const baseUrl = (req.settings.baseUrl || 'https://api.anthropic.com').replace(/\/$/, '');
  const model = req.settings.model || 'claude-sonnet-4-20250514';
  const response = await fetch(`${baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': req.settings.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [
        ...req.history
          .filter((m) => m.role !== 'system')
          .map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: buildUserPrompt(req) },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Anthropic request failed (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = data.content?.find((c) => c.type === 'text')?.text;
  if (!text) throw new Error('Anthropic returned an empty response.');
  return text;
}

async function callGemini(req: AiGenerateRequest): Promise<string> {
  const baseUrl = (req.settings.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const model = req.settings.model || 'gemini-2.0-flash';
  const url = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(req.settings.apiKey)}`;

  const contents = [
    ...req.history
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
    { role: 'user', parts: [{ text: buildUserPrompt(req) }] },
  ];

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: { temperature: 0.7 },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini request failed (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
  if (!text) throw new Error('Gemini returned an empty response.');
  return text;
}

export async function generateSvg(req: AiGenerateRequest): Promise<AiGenerateResult> {
  if (!req.prompt.trim()) {
    throw new Error('Prompt is empty.');
  }
  if (!req.settings.apiKey.trim()) {
    throw new Error('API key is missing. Open Settings and enter your API key.');
  }

  let raw: string;
  switch (req.settings.provider) {
    case 'openai':
      raw = await callOpenAI(req);
      break;
    case 'anthropic':
      raw = await callAnthropic(req);
      break;
    case 'gemini':
      raw = await callGemini(req);
      break;
    default:
      throw new Error(`Unsupported provider: ${String(req.settings.provider)}`);
  }

  const svg = extractSvg(raw);
  return { svg, raw };
}
