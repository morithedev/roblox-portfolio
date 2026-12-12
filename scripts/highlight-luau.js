const keywords = new Set([
  'and', 'break', 'continue', 'do', 'else', 'elseif', 'end', 'export', 'false', 'for', 'function',
  'if', 'in', 'local', 'nil', 'not', 'or', 'repeat', 'return', 'then', 'true', 'type', 'until', 'while',
]);

const builtins = new Set([
  'Enum', 'Instance', 'Vector2', 'Vector3', 'CFrame', 'Color3', 'UDim2', 'TweenInfo', 'RaycastParams',
  'game', 'math', 'os', 'pairs', 'pcall', 'print', 'require', 'select', 'setmetatable', 'string', 'table',
  'task', 'tonumber', 'tostring', 'typeof', 'unpack', 'workspace', 'xpcall',
]);

function readQuoted(source, start) {
  const quote = source[start];
  let end = start + 1;
  while (end < source.length) {
    if (source[end] === '\\') end += 2;
    else if (source[end++] === quote) break;
  }
  return Math.min(end, source.length);
}

export function* tokenizeLuau(source) {
  const words = /[A-Za-z_][A-Za-z0-9_]*/y;
  const numbers = /0[xX][\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const longBrackets = /\[(=*)\[/y;
  let index = 0;
  let plainStart = 0;

  while (index < source.length) {
    const character = source[index];
    let end = index + 1;
    let kind;

    if (character === '"' || character === "'") {
      end = readQuoted(source, index);
      kind = 'string';
    } else if (character === '[') {
      longBrackets.lastIndex = index;
      const opening = longBrackets.exec(source);
      if (opening) {
        const closing = `]${opening[1]}]`;
        const close = source.indexOf(closing, longBrackets.lastIndex);
        end = close < 0 ? source.length : close + closing.length;
        kind = 'string';
      }
    } else if (/[A-Za-z_]/.test(character)) {
      words.lastIndex = index;
      const [word] = words.exec(source);
      end = words.lastIndex;
      if (keywords.has(word)) kind = 'keyword';
      else if (builtins.has(word)) kind = 'builtin';
    } else if (/\d/.test(character)) {
      numbers.lastIndex = index;
      numbers.exec(source);
      end = numbers.lastIndex;
      kind = 'number';
    }

    if (kind) {
      if (plainStart < index) yield [null, source.slice(plainStart, index)];
      yield [kind, source.slice(index, end)];
      plainStart = end;
    }
    index = end;
  }

  if (plainStart < source.length) yield [null, source.slice(plainStart)];
}

export function renderLuau(element, source) {
  const document = element.ownerDocument;
  const fragment = document.createDocumentFragment();

  for (const [kind, text] of tokenizeLuau(source)) {
    if (kind === null) {
      fragment.append(text);
    } else {
      const token = document.createElement('span');
      token.className = `token-${kind}`;
      token.textContent = text;
      fragment.append(token);
    }
  }

  element.replaceChildren(fragment);
}
