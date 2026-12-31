import type { Diagnostic, ValidationResult } from '../types/schema';

const VALID_TOP_LEVEL = new Set([
  'settings',
  'theme',
  'modify',
  'set',
  'update',
  'change',
  'remove',
  'menu',
  'item',
  'sep',
  'separator',
  'import',
  'lang',
  'loc',
  'for',
  'foreach',
  'while',
  'if',
  'else',
]);

/** Lightweight TypeScript mirror of `gui/src-tauri/src/parser/mod.rs`. */
export function validateNssTs(source: string): ValidationResult {
  const diagnostics: Diagnostic[] = [];
  const len = source.length;
  let i = 0;
  let line = 1;
  let col = 1;
  const stack: Array<{ ch: string; line: number; col: number }> = [];
  let atStatementStart = true;

  while (i < len) {
    const ch = source[i];
    const peek = i + 1 < len ? source[i + 1] : '\0';

    if (ch === '\n') {
      i++;
      line++;
      col = 1;
      if (stack.length === 0) atStatementStart = true;
      continue;
    }
    if (ch === ';') {
      i++;
      col++;
      if (stack.length === 0) atStatementStart = true;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      col++;
      continue;
    }

    // Single-line comment
    if (ch === '/' && peek === '/') {
      while (i < len && source[i] !== '\n') {
        i++;
        col++;
      }
      continue;
    }

    // Multi-line comment
    if (ch === '/' && peek === '*') {
      const sl = line;
      const sc = col;
      i += 2;
      col += 2;
      let closed = false;
      while (i < len) {
        if (source[i] === '*' && i + 1 < len && source[i + 1] === '/') {
          i += 2;
          col += 2;
          closed = true;
          break;
        }
        if (source[i] === '\n') {
          line++;
          col = 1;
        } else {
          col++;
        }
        i++;
      }
      if (!closed) {
        diagnostics.push({
          severity: 'error',
          line: sl,
          column: sc,
          code: 'CloseCommentExpected',
          message: "Unterminated multi-line comment (expected '*/').",
        });
      }
      continue;
    }

    // String literals
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      const sl = line;
      const sc = col;
      i++;
      col++;
      let closed = false;
      while (i < len) {
        const c = source[i];
        // Per Lexer.cpp: only double-quoted strings interpret backslash escapes.
        if (c === '\\' && quote === '"' && i + 1 < len) {
          const next = source[i + 1];
          if (next === 'u') {
            const hexSlice = source.slice(i + 2, i + 6);
            if (!/^[0-9a-fA-F]{4}$/.test(hexSlice)) {
              diagnostics.push({
                severity: 'warning',
                line,
                column: col,
                code: 'CharacterHexaDecimalExpected',
                message: 'Invalid \\uXXXX Unicode escape sequence.',
              });
            }
          }
          if (next === '\n') {
            line++;
            col = 1;
          } else {
            col += 2;
          }
          i += 2;
          continue;
        }
        if (c === quote) {
          i++;
          col++;
          closed = true;
          break;
        }
        if (c === '\n') {
          line++;
          col = 1;
        } else {
          col++;
        }
        i++;
      }
      if (!closed) {
        diagnostics.push({
          severity: 'error',
          line: sl,
          column: sc,
          code: 'StringUnterminated',
          message: `Unterminated string literal (expected closing '${quote}').`,
        });
      }
      atStatementStart = false;
      continue;
    }

    // Color literals
    if (ch === '#') {
      const sl = line;
      const sc = col;
      i++;
      col++;
      let hexLen = 0;
      while (i < len && /[0-9a-zA-Z]/.test(source[i])) {
        if (!/[0-9a-fA-F]/.test(source[i])) {
          diagnostics.push({
            severity: 'error',
            line: sl,
            column: sc,
            code: 'ColorInvalid',
            message: `Invalid hex character '${source[i]}' in color literal.`,
          });
        }
        hexLen++;
        i++;
        col++;
      }
      if (![3, 4, 6, 8].includes(hexLen)) {
        diagnostics.push({
          severity: 'warning',
          line: sl,
          column: sc,
          code: 'ColorInvalid',
          message: `Color literal length ${hexLen} is unusual (expected 3, 4, 6, or 8 hex digits).`,
        });
      }
      atStatementStart = false;
      continue;
    }

    // Delimiters
    if (ch === '(' || ch === '{' || ch === '[') {
      stack.push({ ch, line, col });
      i++;
      col++;
      atStatementStart = ch === '{';
      continue;
    }
    if (ch === ')' || ch === '}' || ch === ']') {
      const expected = ch === ')' ? '(' : ch === '}' ? '{' : '[';
      const top = stack[stack.length - 1];
      if (top && top.ch === expected) {
        stack.pop();
      } else if (top) {
        diagnostics.push({
          severity: 'error',
          line,
          column: col,
          code: `Unexpected_${ch}`,
          message: `Mismatched closing '${ch}', expected closing match for '${top.ch}'.`,
        });
      } else {
        diagnostics.push({
          severity: 'error',
          line,
          column: col,
          code: `Unexpected_${ch}`,
          message: `Unexpected closing '${ch}' with no matching opening delimiter.`,
        });
      }
      i++;
      col++;
      if (ch === '}') atStatementStart = true;
      continue;
    }

    // Variable or @alias
    if (ch === '$' || ch === '@') {
      i++;
      col++;
      while (i < len && /[0-9a-zA-Z_.-]/.test(source[i])) {
        i++;
        col++;
      }
      atStatementStart = false;
      continue;
    }

    // Identifier
    if (/[a-zA-Z_]/.test(ch)) {
      const sl = line;
      const sc = col;
      let ident = '';
      while (i < len && /[0-9a-zA-Z_]/.test(source[i])) {
        ident += source[i];
        i++;
        col++;
      }
      if (stack.length === 0 && atStatementStart && !VALID_TOP_LEVEL.has(ident.toLowerCase())) {
        diagnostics.push({
          severity: 'warning',
          line: sl,
          column: sc,
          code: 'IdentifierConfigUnexpected',
          message: `Unexpected top-level identifier '${ident}'. Expected settings, theme, modify, menu, item, separator, import, or variable.`,
        });
      }
      atStatementStart = false;
      continue;
    }

    i++;
    col++;
  }

  for (const open of stack) {
    const close = open.ch === '(' ? ')' : open.ch === '{' ? '}' : ']';
    diagnostics.push({
      severity: 'error',
      line: open.line,
      column: open.col,
      code: 'EOFUnexpected',
      message: `Unclosed '${open.ch}' (expected '${close}').`,
    });
  }

  return {
    valid: !diagnostics.some((d) => d.severity === 'error'),
    diagnostics,
  };
}
