/**
 * Corpus Splitter Utility
 * Handles splitting text and music corpora into manageable prompts
 */

/**
 * Split text corpus into sentences/prompts
 * - Split by sentence
 * - Max length: 10-15 words
 * - Remove empty lines and duplicates
 */
export function splitTextCorpus(content, options = {}) {
  const maxWords = options.maxWords || 15;
  const minWords = options.minWords || 2;

  // Split by sentence-ending punctuation while preserving the punctuation
  const sentences = content
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 0);

  const prompts = [];
  const seen = new Set();

  for (const sentence of sentences) {
    // Clean the sentence
    const cleaned = sentence
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) continue;

    // Skip duplicates
    const normalized = cleaned.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);

    const words = cleaned.split(/\s+/);

    if (words.length <= maxWords) {
      // Sentence fits within limit
      if (words.length >= minWords) {
        prompts.push(cleaned);
      }
    } else {
      // Need to split into smaller chunks
      let chunk = [];
      for (const word of words) {
        chunk.push(word);
        // Try to split at natural breaks (commas, semicolons) or at max length
        if (chunk.length >= maxWords ||
            (chunk.length >= minWords && /[,;:]$/.test(word))) {
          prompts.push(chunk.join(' '));
          chunk = [];
        }
      }
      // Don't forget remaining words
      if (chunk.length >= minWords) {
        prompts.push(chunk.join(' '));
      }
    }
  }

  return prompts;
}

/**
 * Split a single ABC tune into stanzas when it contains multiple verses.
 * Supports:
 * 1. Multiple aligned `w:` lyric lines per music line (e.g. verse 1, verse 2)
 * 2. Multiple `W:` unaligned lyric blocks (separated by empty `W:` lines, blank lines, or numbered `W:1.` / `W:2.`)
 * 3. Multiple `P:` part sections in the tune body (after `K:`)
 * Returns `[tune]` unchanged if only one stanza (or none) is detected.
 */
export function splitAbcTuneByStanzas(tune) {
  const lines = tune.replace(/\r\n/g, '\n').split('\n');
  const keyIndex = lines.findIndex(line => /^\s*K:/.test(line));
  if (keyIndex === -1) {
    return [tune];
  }

  const headerLines = lines.slice(0, keyIndex + 1);
  const bodyLines = lines.slice(keyIndex + 1);

  // 1. Check for multiple aligned `w:` lines per music line
  const wGroups = [];
  let currentGroup = [];
  for (let i = 0; i < bodyLines.length; i++) {
    if (/^\s*w:/.test(bodyLines[i])) {
      currentGroup.push(i);
    } else if (currentGroup.length > 0) {
      wGroups.push(currentGroup);
      currentGroup = [];
    }
  }
  if (currentGroup.length > 0) {
    wGroups.push(currentGroup);
  }

  const maxWCount = wGroups.reduce((max, g) => Math.max(max, g.length), 0);
  if (maxWCount > 1) {
    const stanzas = [];
    for (let s = 0; s < maxWCount; s++) {
      const keepIndices = new Set();
      for (const group of wGroups) {
        if (s < group.length) {
          keepIndices.add(group[s]);
        }
      }
      const stanzaBody = bodyLines.filter((line, idx) => !/^\s*w:/.test(line) || keepIndices.has(idx));
      stanzas.push([...headerLines, ...stanzaBody].join('\n').trim());
    }
    return stanzas;
  }

  // 2. Check for multiple `P:` part sections in the tune body
  const partIndices = [];
  for (let i = 0; i < bodyLines.length; i++) {
    if (/^\s*P:/.test(bodyLines[i])) {
      partIndices.push(i);
    }
  }
  if (partIndices.length > 1) {
    const stanzas = [];
    for (let p = 0; p < partIndices.length; p++) {
      const start = partIndices[p];
      const end = p + 1 < partIndices.length ? partIndices[p + 1] : bodyLines.length;
      const partLines = bodyLines.slice(start, end);
      stanzas.push([...headerLines, ...partLines].join('\n').trim());
    }
    return stanzas;
  }

  // 3. Check for multiple `W:` unaligned lyric stanzas
  const hasWLines = bodyLines.some(line => /^\s*W:/.test(line));
  if (hasWLines) {
    const nonWBody = [];
    const wBlocks = [];
    let currentWBlock = [];

    for (const line of bodyLines) {
      if (/^\s*W:/.test(line)) {
        const text = line.replace(/^\s*W:\s*/, '').trim();
        if (text === '') {
          if (currentWBlock.length > 0) {
            wBlocks.push(currentWBlock);
            currentWBlock = [];
          }
        } else if (/^\d+\.\s/.test(text) && currentWBlock.length > 0) {
          wBlocks.push(currentWBlock);
          currentWBlock = [line];
        } else {
          currentWBlock.push(line);
        }
      } else {
        if (currentWBlock.length > 0 && line.trim() === '') {
          wBlocks.push(currentWBlock);
          currentWBlock = [];
        }
        nonWBody.push(line);
      }
    }
    if (currentWBlock.length > 0) {
      wBlocks.push(currentWBlock);
    }

    if (wBlocks.length > 1) {
      const trimmedBody = nonWBody.join('\n').trimEnd();
      return wBlocks.map(block => {
        const parts = [...headerLines];
        if (trimmedBody) parts.push(trimmedBody);
        parts.push(...block);
        return parts.join('\n').trim();
      });
    }
  }

  return [tune];
}

/**
 * Split music corpus (ABC notation) into individual tunes / stanzas
 * - Split by tune (X: header indicates new tune)
 * - Split multi-verse tunes by stanza
 */
export function splitMusicCorpus(content) {
  const prompts = [];
  const seen = new Set();

  // Split by X: header (tune number in ABC notation)
  const tunes = content
    .replace(/\r\n/g, '\n')
    .split(/(?=^X:\s*\d+)/m)
    .map(t => t.trim())
    .filter(t => t.length > 0);

  for (const tune of tunes) {
    // Skip if it doesn't look like a valid ABC tune
    if (!tune.startsWith('X:') && !tune.includes('K:')) {
      // Not ABC: treat each line as a simple one-line melody
      for (const line of tune.split('\n')) {
        const melody = line.trim();
        if (!melody || !melody.match(/[A-Ga-g]/)) continue;
        const normalized = melody.toLowerCase().replace(/\s+/g, '');
        if (seen.has(normalized)) continue;
        seen.add(normalized);
        prompts.push(melody);
      }
      continue;
    }

    const stanzas = splitAbcTuneByStanzas(tune);
    for (const stanza of stanzas) {
      // Normalize (ignoring the X: tune number) and check for duplicates
      const normalized = stanza
        .replace(/^X:\s*\d+\s*\n?/, '')
        .toLowerCase()
        .replace(/\s+/g, '');
      if (seen.has(normalized)) continue;
      seen.add(normalized);

      prompts.push(stanza);
    }
  }

  return prompts;
}

/**
 * Parse JSON corpus file
 */
export function parseJsonCorpus(content, type) {
  const data = JSON.parse(content);

  // Handle array of strings or objects with text/content/prompt field
  if (Array.isArray(data)) {
    return data
      .map(item => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          return item.text || item.content || item.prompt || '';
        }
        return '';
      })
      .filter(s => typeof s === 'string' && s.trim());
  }

  // Handle object with items/prompts/data array
  const items = data.items || data.prompts || data.data || [];
  if (Array.isArray(items)) {
    return items
      .map(item => typeof item === 'string' ? item : (item.text || item.content || ''))
      .filter(s => s.trim());
  }

  return [];
}

/**
 * Parse CSV corpus file
 */
export function parseCsvCorpus(content) {
  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);

  // Skip header if it looks like one
  const startIndex = lines[0].toLowerCase().includes('text') ||
                     lines[0].toLowerCase().includes('prompt') ||
                     lines[0].toLowerCase().includes('content') ? 1 : 0;

  return lines.slice(startIndex).map(line => {
    // Handle quoted CSV values
    const match = line.match(/^"(.+)"$|^'(.+)'$|^(.+)$/);
    return (match[1] || match[2] || match[3] || '').trim();
  }).filter(s => s.length > 0);
}

/**
 * Main corpus splitting function
 */
export function splitCorpus(content, type, format) {
  switch (format) {
    case 'json':
      const jsonItems = parseJsonCorpus(content, type);
      return type === 'text'
        ? jsonItems.flatMap(item => splitTextCorpus(item))
        : jsonItems;

    case 'csv':
      const csvItems = parseCsvCorpus(content);
      return type === 'text'
        ? csvItems.flatMap(item => splitTextCorpus(item))
        : csvItems;

    case 'abc':
      return splitMusicCorpus(content);

    case 'txt':
    default:
      return type === 'text'
        ? splitTextCorpus(content)
        : splitMusicCorpus(content);
  }
}

/**
 * Detect file format from extension or content
 */
export function detectFormat(filename, content) {
  const ext = filename.split('.').pop()?.toLowerCase();

  if (ext === 'json') return 'json';
  if (ext === 'csv') return 'csv';
  if (ext === 'abc') return 'abc';

  // Try to detect from content
  try {
    JSON.parse(content);
    return 'json';
  } catch {}

  if (content.includes(',') && content.split('\n')[0].includes(',')) {
    return 'csv';
  }

  if (content.includes('X:') && content.includes('K:')) {
    return 'abc';
  }

  return 'txt';
}
