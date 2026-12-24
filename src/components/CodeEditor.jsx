import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { indentUnit } from "@codemirror/language";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";
import "../styles/editor.css";

// Extra clipboard type written when copying inside the editor, so a paste
// can be recognized as "came from this editor".
const INTERNAL_CLIPBOARD_TYPE = "application/x-algopath-editor";

function CodeEditor({ value, onChange, onPasteBlocked }) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onPasteBlockedRef = useRef(onPasteBlocked);
  const initialValueRef = useRef(value);
  const syncingRef = useRef(false);
  const lastInternalCopyRef = useRef("");

  // Always call the latest callbacks (they change identity on every parent render)
  useEffect(() => {
    onChangeRef.current = onChange;
    onPasteBlockedRef.current = onPasteBlocked;
  }, [onChange, onPasteBlocked]);

  // Copies the selection (or the current line) and marks the clipboard as internal
  function writeToClipboard(event, view) {
    const clipboard = event.clipboardData;
    if (!clipboard) {
      return false;
    }

    const range = view.state.selection.main;
    let text = view.state.sliceDoc(range.from, range.to);

    if (text === "") {
      text = view.state.doc.lineAt(range.head).text;
    }

    if (text === "") {
      return false;
    }

    event.preventDefault();
    clipboard.clearData();
    clipboard.setData("text/plain", text);
    clipboard.setData(INTERNAL_CLIPBOARD_TYPE, "1");
    lastInternalCopyRef.current = text;
    return true;
  }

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
          EditorView.domEventHandlers({
            copy(event, editorView) {
              return writeToClipboard(event, editorView);
            },
            cut(event, editorView) {
              if (!writeToClipboard(event, editorView)) {
                return false;
              }
              const range = editorView.state.selection.main;
              editorView.dispatch({
                changes: { from: range.from, to: range.to, insert: "" },
                scrollIntoView: true,
                userEvent: "delete.cut",
              });
              return true;
            },
            paste(event) {
              const clipboard = event.clipboardData;
              if (!clipboard) {
                return false;
              }

              const text = clipboard.getData("text/plain");
              const internal =
                clipboard.getData(INTERNAL_CLIPBOARD_TYPE) !== "" ||
                (text !== "" && text === lastInternalCopyRef.current);

              if (internal) {
                return false; // let CodeMirror insert the pasted text normally
              }

              event.preventDefault();
              onPasteBlockedRef.current?.();
              return true;
            },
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
