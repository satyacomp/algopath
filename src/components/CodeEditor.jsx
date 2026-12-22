import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { indentUnit } from "@codemirror/language";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";
import "../styles/editor.css";

function CodeEditor({ value, onChange }) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const initialValueRef = useRef(value);
  const syncingRef = useRef(false);

  // Always call the latest onChange (it changes identity on every parent render)
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Create the CodeMirror editor once, when the component mounts
  useEffect(() => {
    const view = new EditorView({
      state: EditorState.create({
        doc: initialValueRef.current,
        extensions: [
          basicSetup,
          python(),
          oneDark,
          indentUnit.of("    "),
          keymap.of([indentWithTab]),
          EditorView.contentAttributes.of({ "aria-label": "Python code editor" }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !syncingRef.current) {
              onChangeRef.current(update.state.doc.toString());
            }
          }),
        ],
      }),
      parent: containerRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // If the value changes from the outside (e.g. a restored draft), update the doc
  useEffect(() => {
    const view = viewRef.current;

    if (!view) {
      return;
    }

    const current = view.state.doc.toString();

    if (value !== current) {
      syncingRef.current = true;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
        selection: { anchor: value.length },
      });
      syncingRef.current = false;
    }
  }, [value]);

  return (
    <div className="code-editor">

      <div className="code-editor-header">
        <span className="code-editor-lang">Python</span>
      </div>

      <div ref={containerRef} className="code-editor-area" />

    </div>
  );
}

export default CodeEditor;
