const FORBIDDEN_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
]);

const URL_ATTRS = new Set(['href', 'xlink:href', 'src', 'action', 'formaction']);

function isSafeUrl(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith('javascript:')) return false;
  if (normalized.startsWith('vbscript:')) return false;
  if (normalized.startsWith('data:text/html')) return false;
  return true;
}

function sanitizeElement(el: Element): void {
  const children = Array.from(el.children);
  for (const child of children) {
    const tag = child.tagName.toLowerCase();
    if (FORBIDDEN_TAGS.has(tag)) {
      child.remove();
      continue;
    }
    sanitizeElement(child);
  }

  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    const value = attr.value;

    if (name.startsWith('on')) {
      el.removeAttribute(attr.name);
      continue;
    }

    if (URL_ATTRS.has(name) && !isSafeUrl(value)) {
      el.removeAttribute(attr.name);
      continue;
    }

    if ((name === 'style' || name === 'filter') && /url\(\s*['"]?\s*javascript:/i.test(value)) {
      el.removeAttribute(attr.name);
    }
  }
}

export function sanitizeSvg(svgCode: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgCode, 'image/svg+xml');

  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('SVG parsing failed. The generated markup is not valid XML/SVG.');
  }

  const svg = doc.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') {
    throw new Error('Root element must be <svg>.');
  }

  sanitizeElement(svg);

  if (!svg.getAttribute('viewBox')) {
    svg.setAttribute('viewBox', '0 0 512 512');
  }
  if (!svg.getAttribute('width')) {
    svg.setAttribute('width', '512');
  }
  if (!svg.getAttribute('height')) {
    svg.setAttribute('height', '512');
  }
  if (!svg.getAttribute('xmlns')) {
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }

  return svg.outerHTML;
}

export function parseSvgElement(svgCode: string): SVGSVGElement {
  const clean = sanitizeSvg(svgCode);
  const parser = new DOMParser();
  const doc = parser.parseFromString(clean, 'image/svg+xml');
  return doc.documentElement as unknown as SVGSVGElement;
}
