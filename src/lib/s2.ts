import { S2 } from '@s2-dev/streamstore';

let _s2: S2 | null = null;

export function getS2(): S2 {
  if (!_s2) {
    if (!process.env.S2_ACCESS_TOKEN) {
      throw new Error('S2_ACCESS_TOKEN environment variable is required');
    }
    _s2 = new S2({
      accessToken: process.env.S2_ACCESS_TOKEN,
    });
  }
  return _s2;
}

const decoder = new TextDecoder();

export const toText = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toString();
  if (value instanceof Uint8Array) return decoder.decode(value);

  if (ArrayBuffer.isView(value) && value.buffer) {
    return decoder.decode(
      new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    );
  }

  return null;
};

export const normalizeHeaders = (headers: unknown): Record<string, string> => {
  if (!headers) return {};

  if (Array.isArray(headers)) {
    const normalized: Record<string, string> = {};

    for (const entry of headers) {
      if (!Array.isArray(entry)) continue;
      const [rawName, rawValue] = entry;
      const name = toText(rawName);
      const value = toText(rawValue);
      if (name && value !== null) {
        normalized[name] = value;
      }
    }

    return normalized;
  }

  if (typeof headers === 'object') {
    const normalized: Record<string, string> = {};

    for (const [name, rawValue] of Object.entries(
      headers as Record<string, unknown>
    )) {
      const value = toText(rawValue);
      if (value !== null) {
        normalized[name] = value;
      }
    }

    return normalized;
  }

  return {};
};
