use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Diagnostic {
    pub severity: String, // "error" | "warning"
    pub line: usize,
    pub column: usize,
    pub code: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ValidationResult {
    pub valid: bool,
    pub diagnostics: Vec<Diagnostic>,
}

const VALID_TOP_LEVEL: &[&str] = &[
    "settings",
    "theme",
    "modify",
    "set",
    "update",
    "change",
    "remove",
    "menu",
    "item",
    "sep",
    "separator",
    "import",
    "lang",
    "loc",
    "for",
    "foreach",
    "while",
    "if",
    "else",
];

/// Lightweight NSS lexer & structural validator mirroring `Lexer.cpp` + `Parser.cpp`.
pub fn validate_nss(source: &str) -> ValidationResult {
    let mut diagnostics = Vec::new();
    let chars: Vec<char> = source.chars().collect();
    let len = chars.len();
    let mut i = 0usize;
    let mut line = 1usize;
    let mut col = 1usize;

    // Bracket stack: (char, line, col)
    let mut stack: Vec<(char, usize, usize)> = Vec::new();
    let mut at_statement_start = true;

    while i < len {
        let ch = chars[i];
        let peek = if i + 1 < len { chars[i + 1] } else { '\0' };

        if ch == '\n' {
            i += 1;
            line += 1;
            col = 1;
            if stack.is_empty() {
                at_statement_start = true;
            }
            continue;
        }
        if ch == ';' {
            i += 1;
            col += 1;
            if stack.is_empty() {
                at_statement_start = true;
            }
            continue;
        }
        if ch.is_whitespace() {
            i += 1;
            col += 1;
            continue;
        }

        // Single-line comment //
        if ch == '/' && peek == '/' {
            while i < len && chars[i] != '\n' {
                i += 1;
                col += 1;
            }
            continue;
        }

        // Multi-line comment /* ... */
        if ch == '/' && peek == '*' {
            let (sl, sc) = (line, col);
            i += 2;
            col += 2;
            let mut closed = false;
            while i < len {
                if chars[i] == '*' && i + 1 < len && chars[i + 1] == '/' {
                    i += 2;
                    col += 2;
                    closed = true;
                    break;
                }
                if chars[i] == '\n' {
                    line += 1;
                    col = 1;
                } else {
                    col += 1;
                }
                i += 1;
            }
            if !closed {
                diagnostics.push(Diagnostic {
                    severity: "error".into(),
                    line: sl,
                    column: sc,
                    code: "CloseCommentExpected".into(),
                    message: "Unterminated multi-line comment (expected '*/').".into(),
                });
            }
            continue;
        }

        // String literals: '...', "...", `...`
        if ch == '\'' || ch == '"' || ch == '`' {
            let quote = ch;
            let (sl, sc) = (line, col);
            i += 1;
            col += 1;
            let mut closed = false;
            while i < len {
                let c = chars[i];
                // Per Lexer.cpp: only double-quoted strings interpret backslash escapes.
                if c == '\\' && quote == '"' && i + 1 < len {
                    let next = chars[i + 1];
                    if next == 'u' {
                        let hex_ok = i + 5 < len
                            && chars[i + 2..i + 6].iter().all(|h| h.is_ascii_hexdigit());
                        if !hex_ok {
                            diagnostics.push(Diagnostic {
                                severity: "warning".into(),
                                line,
                                column: col,
                                code: "CharacterHexaDecimalExpected".into(),
                                message: "Invalid \\uXXXX Unicode escape sequence.".into(),
                            });
                        }
                    }
                    if next == '\n' {
                        line += 1;
                        col = 1;
                    } else {
                        col += 2;
                    }
                    i += 2;
                    continue;
                }
                if c == quote {
                    i += 1;
                    col += 1;
                    closed = true;
                    break;
                }
                if c == '\n' {
                    line += 1;
                    col = 1;
                } else {
                    col += 1;
                }
                i += 1;
            }
            if !closed {
                diagnostics.push(Diagnostic {
                    severity: "error".into(),
                    line: sl,
                    column: sc,
                    code: "StringUnterminated".into(),
                    message: format!("Unterminated string literal (expected closing '{quote}')."),
                });
            }
            at_statement_start = false;
            continue;
        }

        // Color literals #rgb / #rrggbb / #aarrggbb
        if ch == '#' {
            let (sl, sc) = (line, col);
            i += 1;
            col += 1;
            let mut hex_len = 0usize;
            while i < len && chars[i].is_ascii_alphanumeric() {
                if !chars[i].is_ascii_hexdigit() {
                    diagnostics.push(Diagnostic {
                        severity: "error".into(),
                        line: sl,
                        column: sc,
                        code: "ColorInvalid".into(),
                        message: format!("Invalid hex character '{}' in color literal.", chars[i]),
                    });
                }
                hex_len += 1;
                i += 1;
                col += 1;
            }
            if !matches!(hex_len, 3 | 4 | 6 | 8) {
                diagnostics.push(Diagnostic {
                    severity: "warning".into(),
                    line: sl,
                    column: sc,
                    code: "ColorInvalid".into(),
                    message: format!("Color literal length {hex_len} is unusual (expected 3, 4, 6, or 8 hex digits)."),
                });
            }
            at_statement_start = false;
            continue;
        }

        // Delimiters
        if matches!(ch, '(' | '{' | '[') {
            stack.push((ch, line, col));
            i += 1;
            col += 1;
            at_statement_start = ch == '{';
            continue;
        }
        if matches!(ch, ')' | '}' | ']') {
            let expected_open = match ch {
                ')' => '(',
                '}' => '{',
                ']' => '[',
                _ => unreachable!(),
            };
            if let Some((top, _, _)) = stack.last().copied() {
                if top == expected_open {
                    stack.pop();
                } else {
                    diagnostics.push(Diagnostic {
                        severity: "error".into(),
                        line,
                        column: col,
                        code: format!("Unexpected_{ch}"),
                        message: format!("Mismatched closing '{ch}', expected closing match for '{top}'."),
                    });
                }
            } else {
                diagnostics.push(Diagnostic {
                    severity: "error".into(),
                    line,
                    column: col,
                    code: format!("Unexpected_{ch}"),
                    message: format!("Unexpected closing '{ch}' with no matching opening delimiter."),
                });
            }
            i += 1;
            col += 1;
            if ch == '}' {
                at_statement_start = true;
            }
            continue;
        }

        // Variable $name or icon alias @name
        if ch == '$' || ch == '@' {
            i += 1;
            col += 1;
            while i < len && (chars[i].is_ascii_alphanumeric() || chars[i] == '_' || chars[i] == '.' || chars[i] == '-') {
                i += 1;
                col += 1;
            }
            at_statement_start = false;
            continue;
        }

        // Identifier
        if ch.is_ascii_alphabetic() || ch == '_' {
            let (sl, sc) = (line, col);
            let mut ident = String::new();
            while i < len && (chars[i].is_ascii_alphanumeric() || chars[i] == '_') {
                ident.push(chars[i]);
                i += 1;
                col += 1;
            }
            if stack.is_empty() && at_statement_start {
                let lower = ident.to_ascii_lowercase();
                if !VALID_TOP_LEVEL.contains(&lower.as_str()) {
                    diagnostics.push(Diagnostic {
                        severity: "warning".into(),
                        line: sl,
                        column: sc,
                        code: "IdentifierConfigUnexpected".into(),
                        message: format!("Unexpected top-level identifier '{ident}'. Expected settings, theme, modify, menu, item, separator, import, or variable."),
                    });
                }
            }
            at_statement_start = false;
            continue;
        }

        i += 1;
        col += 1;
    }

    for (open, ol, oc) in stack {
        let close = match open {
            '(' => ')',
            '{' => '}',
            '[' => ']',
            _ => open,
        };
        diagnostics.push(Diagnostic {
            severity: "error".into(),
            line: ol,
            column: oc,
            code: "EOFUnexpected".into(),
            message: format!("Unclosed '{open}' (expected '{close}')."),
        });
    }

    let valid = !diagnostics.iter().any(|d| d.severity == "error");
    ValidationResult { valid, diagnostics }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_valid_nss() {
        let src = "settings { priority = 1 }\nmenu(title=\"Tools\" image=\\uE10A) { item(title='Cmd' cmd='cmd.exe') }";
        let res = validate_nss(src);
        assert!(res.valid);
    }

    #[test]
    fn test_detects_unclosed_quote_and_brace() {
        let src = "menu(title=\"Broken) { item(title='ok') ";
        let res = validate_nss(src);
        assert!(!res.valid);
        assert!(res.diagnostics.iter().any(|d| d.code == "StringUnterminated"));
    }

    #[test]
    fn test_detects_unclosed_comment() {
        let res = validate_nss("/* unclosed comment");
        assert!(!res.valid);
        assert_eq!(res.diagnostics[0].code, "CloseCommentExpected");
    }
}
