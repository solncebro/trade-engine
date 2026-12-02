const SECRET_FIELD_NAME_LIST = [
  'listenkey',
  'signature',
  'apikey',
  'api_key',
  'x-mbx-apikey',
  'secret',
  'secretkey',
  'apisecret',
  'api_secret',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'password',
  'passphrase',
  'privatekey',
];

const SECRET_FIELD_NAME_SET = new Set(SECRET_FIELD_NAME_LIST);

const MASK = '<masked>';

// A cycle is cut instead of returned as is: the original object behind it may hold unmasked secrets.
const CIRCULAR_MARK = '[Circular]';

const MAX_DEPTH = 6;

const SECRET_TEXT_PATTERN = new RegExp(
  `\\b(${SECRET_FIELD_NAME_LIST.map((name) => name.replace(/-/g, '\\-')).join('|')})\\b(["']?\\s*[:=]\\s*["']?)[^\\s"'&,;}]+`,
  'gi',
);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

// Returns the same reference when nothing below it was masked.
function redactNode(
  value: unknown,
  depth: number,
  ancestorSet: WeakSet<object>,
): unknown {
  if (depth > MAX_DEPTH) {
    return value;
  }

  if (Array.isArray(value)) {
    if (ancestorSet.has(value)) {
      return CIRCULAR_MARK;
    }

    ancestorSet.add(value);

    let copy: unknown[] | undefined;

    for (let index = 0; index < value.length; index++) {
      const item: unknown = value[index];
      const redactedItem = redactNode(item, depth + 1, ancestorSet);

      if (redactedItem !== item) {
        copy ??= value.slice();
        copy[index] = redactedItem;
      }
    }

    ancestorSet.delete(value);

    return copy ?? value;
  }

  if (isPlainObject(value)) {
    if (ancestorSet.has(value)) {
      return CIRCULAR_MARK;
    }

    ancestorSet.add(value);

    let copy: Record<string, unknown> | undefined;

    for (const key of Object.keys(value)) {
      const item = value[key];
      const redactedItem = SECRET_FIELD_NAME_SET.has(key.toLowerCase())
        ? MASK
        : redactNode(item, depth + 1, ancestorSet);

      if (redactedItem !== item) {
        copy ??= { ...value };
        copy[key] = redactedItem;
      }
    }

    ancestorSet.delete(value);

    return copy ?? value;
  }

  return value;
}

export function redactSecretFields<T>(value: T): T {
  return redactNode(value, 0, new WeakSet<object>()) as T;
}

export function redactSecretText(text: string): string {
  return text.replace(SECRET_TEXT_PATTERN, `$1$2${MASK}`);
}
