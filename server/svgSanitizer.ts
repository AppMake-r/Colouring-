const ALLOWED_TAGS = new Set([
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'polygon',
  'polyline',
  'line',
  'defs',
  'use',
]);

const ALLOWED_ATTRS = new Set([
  'id',
  'd',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'width',
  'height',
  'points',
  'x1',
  'y1',
  'x2',
  'y2',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-miterlimit',
  'transform',
  'href',
  'xlink:href',
  'opacity',
]);

function normalizeColorAttr(name: string, value: string): string | null {
  const clean = value.trim().toLowerCase();
  if (name === 'stroke') {
    if (clean === 'none' || clean === 'transparent') return 'none';
    return '#000000';
  }
  if (name === 'fill') {
    if (clean === 'none' || clean === 'transparent') return 'none';
    if (clean === '#000' || clean === '#000000' || clean === 'black') {
      // Preserve tiny solid black dots (e.g. pupils/details), otherwise keep white for colouring
      return '#000000';
    }
    return '#FFFFFF';
  }
  return value;
}

function sanitizeAttributeValue(name: string, rawValue: string): string | null {
  const value = rawValue.trim();
  const lower = value.toLowerCase();

  if (
    lower.includes('javascript:') ||
    lower.includes('data:') ||
    lower.includes('expression(') ||
    lower.includes('url(')
  ) {
    return null;
  }

  if (name === 'href' || name === 'xlink:href') {
    // Only allow internal fragment references like #petal
    if (!/^#[a-zA-Z0-9_-]{1,64}$/.test(value)) {
      return null;
    }
    return value;
  }

  if (name === 'id') {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(value)) {
      return null;
    }
    return value;
  }

  if (name === 'fill' || name === 'stroke') {
    return normalizeColorAttr(name, value);
  }

  if (name === 'opacity') {
    const num = Number(value);
    if (!Number.isFinite(num)) return null;
    return String(Math.max(0, Math.min(1, num)));
  }

  return value;
}

function sanitizeTagAttributes(tagName: string, rawAttrs: string): string {
  const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  const kept: string[] = [];
  let hasStroke = false;
  let hasFill = false;

  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const attrName = match[1].toLowerCase();
    const rawVal = match[2] ?? match[3] ?? '';

    if (attrName.startsWith('on') || !ALLOWED_ATTRS.has(attrName)) {
      continue;
    }

    const sanitized = sanitizeAttributeValue(attrName, rawVal);
    if (sanitized === null) {
      continue;
    }

    if (attrName === 'stroke') hasStroke = true;
    if (attrName === 'fill') hasFill = true;

    const escaped = sanitized.replace(/"/g, '&quot;');
    const finalAttrName = attrName === 'xlink:href' ? 'href' : attrName;
    kept.push(`${finalAttrName}="${escaped}"`);
  }

  // Ensure drawable primitives default to black stroke if omitted
  if (
    tagName !== 'g' &&
    tagName !== 'defs' &&
    tagName !== 'use'
  ) {
    if (!hasStroke) {
      kept.push('stroke="#000000"');
    }
    if (!hasFill) {
      kept.push('fill="none"');
    }
  }

  return kept.length > 0 ? ' ' + kept.join(' ') : '';
}

export interface SanitizedSvgResult {
  svg: string;
  shapeCount: number;
}

export function sanitizeColoringSvg(rawInput: string): SanitizedSvgResult {
  let content = rawInput.trim();

  // Strip markdown code fences if any leaked through
  content = content
    .replace(/^```(?:svg|xml|html)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  // If wrapped in an <svg> tag, extract its inner contents
  const svgWrapperMatch = content.match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/i);
  if (svgWrapperMatch) {
    content = svgWrapperMatch[1].trim();
  }

  // Remove dangerous container tags and their inner content completely
  content = content
    .replace(/<(script|style|foreignObject|iframe|object|embed|image|text|tspan)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|foreignObject|iframe|object|embed|image|text|tspan)\b[^>]*\/?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Tokenize and rebuild only allowlisted tags
  const tokenRegex = /<(\/?)([a-zA-Z0-9:-]+)([^>]*?)(\/?)>/g;
  const outputParts: string[] = [];
  const openStack: string[] = [];
  let shapeCount = 0;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(content)) !== null) {
    const isClosing = match[1] === '/';
    const tagName = match[2].toLowerCase();
    const rawAttrs = match[3] || '';
    const isSelfClosing = match[4] === '/';

    if (!ALLOWED_TAGS.has(tagName)) {
      continue;
    }

    if (isClosing) {
      const idx = openStack.lastIndexOf(tagName);
      if (idx !== -1) {
        while (openStack.length > idx) {
          const popped = openStack.pop()!;
          outputParts.push(`</${popped}>`);
        }
      }
      continue;
    }

    const attrs = sanitizeTagAttributes(tagName, rawAttrs);
    if (
      tagName === 'path' ||
      tagName === 'circle' ||
      tagName === 'ellipse' ||
      tagName === 'rect' ||
      tagName === 'polygon' ||
      tagName === 'polyline' ||
      tagName === 'line' ||
      tagName === 'use'
    ) {
      shapeCount += 1;
    }

    if (isSelfClosing) {
      outputParts.push(`<${tagName}${attrs} />`);
    } else {
      openStack.push(tagName);
      outputParts.push(`<${tagName}${attrs}>`);
    }
  }

  while (openStack.length > 0) {
    const popped = openStack.pop()!;
    outputParts.push(`</${popped}>`);
  }

  const sanitizedInner = outputParts.join('\n');
  const fullSvg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">',
    '  <rect x="0" y="0" width="800" height="1000" fill="#FFFFFF" stroke="none" />',
    '  <g stroke="#000000" stroke-linecap="round" stroke-linejoin="round">',
    sanitizedInner,
    '  </g>',
    '</svg>',
  ].join('\n');

  return {
    svg: fullSvg,
    shapeCount,
  };
}
