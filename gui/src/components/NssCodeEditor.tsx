import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, basicSetup } from 'codemirror';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { StreamLanguage, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { commandsCatalog, functionsCatalog, idsCatalog, imagesCatalog } from '../lib/catalogs';

interface NssCodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  height?: string;
  ariaLabel?: string;
}

const nssStreamMode = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match('/*')) {
      while (!stream.eol()) {
        if (stream.match('*/')) break;
        stream.next();
      }
      return 'comment';
    }
    if (stream.match(/"(?:\\.|[^"\\])*"/) || stream.match(/'(?:\\.|[^'\\])*'/) || stream.match(/`[^`]*`/)) {
      return 'string';
    }
    if (stream.match(/#[0-9a-fA-F]{3,8}/)) return 'atom';
    if (stream.match(/\$[a-zA-Z_][\w.-]*/)) return 'variableName';
    if (stream.match(/@[a-zA-Z_][\w.-]*/)) return 'special';
    if (stream.match(/\\u[0-9a-fA-F]{4}/)) return 'escape';
    if (stream.match(/\b(settings|theme|modify|remove|set|update|change|menu|item|sep|separator|import|lang|loc|if|else|for|foreach|while|true|false|auto|null|inherit|cmd)\b/)) {
      return 'keyword';
    }
    if (stream.match(/\b\d+(?:\.\d+)?\b/)) return 'number';
    if (stream.match(/[a-zA-Z_][\w.]*/)) return 'propertyName';
    stream.next();
    return null;
  },
});

const nssHighlightStyle = HighlightStyle.define([
  { tag: tags.comment, color: 'var(--nss-tok-comment)' },
  { tag: tags.string, color: 'var(--nss-tok-string)' },
  { tag: tags.keyword, color: 'var(--nss-tok-keyword)', fontWeight: '600' },
  { tag: tags.propertyName, color: 'var(--nss-tok-prop)' },
  { tag: tags.variableName, color: 'var(--nss-tok-var)' },
  { tag: tags.special(tags.variableName), color: 'var(--nss-tok-alias)' },
  { tag: tags.number, color: 'var(--nss-tok-number)' },
  { tag: tags.atom, color: 'var(--nss-tok-atom)' },
  { tag: tags.escape, color: 'var(--nss-tok-escape)' },
]);

const COMPLETIONS = [
  ...['settings', 'theme', 'modify', 'menu', 'item', 'separator', 'import', 'lang', 'for', 'foreach', 'if', 'else'].map((k) => ({
    label: k,
    type: 'keyword',
  })),
  ...functionsCatalog.flatMap((ns) =>
    ns.entries.map((e) => ({
      label: e.name,
      type: 'function',
      detail: e.description.slice(0, 48),
    })),
  ),
  ...idsCatalog.map((id) => ({ label: id, type: 'constant' })),
  ...commandsCatalog.map((c) => ({ label: c.name, type: 'function', detail: c.description.slice(0, 48) })),
  ...imagesCatalog.map((img) => ({ label: `icon.${img.name}`, type: 'variable' })),
];

function nssCompletions(context: CompletionContext) {
  const word = context.matchBefore(/[\w.$@]+/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  return {
    from: word.from,
    options: COMPLETIONS,
  };
}

export function NssCodeEditor({
  value,
  onChange,
  readOnly = false,
  height = '360px',
  ariaLabel = 'Nilesoft Shell NSS code editor',
}: NssCodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!hostRef.current) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        nssStreamMode,
        syntaxHighlighting(nssHighlightStyle, { fallback: true }),
        autocompletion({ override: [nssCompletions] }),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChangeRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          '&': {
            height,
            fontSize: '12.5px',
            backgroundColor: 'var(--surface-input)',
            color: 'var(--text-primary)',
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
          },
          '.cm-scroller': {
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          },
          '.cm-gutters': {
            backgroundColor: 'var(--surface-elevated)',
            borderRight: '1px solid var(--border-color)',
            color: 'var(--text-muted)',
          },
          '.cm-cursor': {
            borderLeftColor: 'var(--accent)',
          },
          '.cm-activeLine': {
            backgroundColor: 'color-mix(in oklab, var(--accent) 8%, transparent)',
          },
          '.cm-activeLineGutter': {
            backgroundColor: 'color-mix(in oklab, var(--accent) 12%, transparent)',
          },
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate editor only when structural options change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, height, ariaLabel]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current === value) return;
    // Apply minimal prefix/suffix range diff to preserve cursor & scroll position
    let from = 0;
    const minLen = Math.min(current.length, value.length);
    while (from < minLen && current.charCodeAt(from) === value.charCodeAt(from)) from++;
    let curEnd = current.length;
    let nextEnd = value.length;
    while (curEnd > from && nextEnd > from && current.charCodeAt(curEnd - 1) === value.charCodeAt(nextEnd - 1)) {
      curEnd--;
      nextEnd--;
    }
    view.dispatch({ changes: { from, to: curEnd, insert: value.slice(from, nextEnd) } });
  }, [value]);

  return <div ref={hostRef} className="w-full overflow-hidden rounded-lg" />;
}
