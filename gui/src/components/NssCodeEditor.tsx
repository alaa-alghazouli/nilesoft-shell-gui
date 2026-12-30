import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, basicSetup } from 'codemirror';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { StreamLanguage } from '@codemirror/language';
import { commandsCatalog, functionsCatalog, idsCatalog, imagesCatalog } from '../lib/catalogs';

interface NssCodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  height?: string;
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

const COMPLETIONS = [
  ...['settings', 'theme', 'modify', 'menu', 'item', 'separator', 'import', 'lang', 'for', 'foreach', 'if', 'else'].map((k) => ({
    label: k,
    type: 'keyword',
  })),
  ...functionsCatalog.flatMap((ns) =>
    ns.entries.slice(0, 30).map((e) => ({
      label: e.name,
      type: 'function',
      detail: e.description.slice(0, 48),
    })),
  ),
  ...idsCatalog.slice(0, 80).map((id) => ({ label: id, type: 'constant' })),
  ...commandsCatalog.map((c) => ({ label: c.name, type: 'function', detail: c.description.slice(0, 48) })),
  ...imagesCatalog.slice(0, 50).map((img) => ({ label: `icon.${img.name}`, type: 'variable' })),
];

function nssCompletions(context: CompletionContext) {
  const word = context.matchBefore(/[\w.$@]+/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  return {
    from: word.from,
    options: COMPLETIONS,
  };
}

export function NssCodeEditor({ value, onChange, readOnly = false, height = '360px' }: NssCodeEditorProps) {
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
        autocompletion({ override: [nssCompletions] }),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChangeRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          '&': {
            height,
            fontSize: '12.5px',
            backgroundColor: 'var(--surface-panel)',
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
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Only recreate editor on readOnly/height change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, height]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  return <div ref={hostRef} className="w-full overflow-hidden rounded-lg" />;
}
