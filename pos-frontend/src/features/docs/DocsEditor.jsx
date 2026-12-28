import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import PropTypes from "prop-types";
import { useEffect } from "react";
import {
  MdFormatBold,
  MdFormatItalic,
  MdFormatListBulleted,
  MdFormatListNumbered,
  MdLink,
  MdTitle,
} from "react-icons/md";

const ToolbarButton = ({ onClick, active, children, title }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`p-2 md:p-1.5 rounded transition-colors shrink-0 ${
      active
        ? "bg-brand-20 text-brand"
        : "text-content-muted hover:bg-surface-hover hover:text-content"
    }`}
  >
    {children}
  </button>
);

ToolbarButton.propTypes = {
  onClick: PropTypes.func.isRequired,
  active: PropTypes.bool,
  children: PropTypes.node.isRequired,
  title: PropTypes.string,
};

const DocsEditor = ({ content, onChange, editable = true }) => {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({
        placeholder: "Start writing your document...",
      }),
    ],
    content: content || "",
    editable,
    onUpdate: ({ editor: ed, transaction }) => {
      // Ignore programmatic setContent; only sync real user edits to parent state.
      if (!transaction.docChanged) return;
      onChange?.(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class:
          "prose prose-invert max-w-none min-h-[240px] lg:min-h-[320px] px-4 py-3 focus:outline-none text-content",
      },
    },
  });

  useEffect(() => {
    if (editor) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  useEffect(() => {
    if (!editor) return;
    const nextContent = content || "";
    const currentContent = editor.getHTML();
    if (nextContent !== currentContent) {
      editor.commands.setContent(nextContent, { emitUpdate: false });
      // Undo must not bring back what was there before a version from the server, so its history
      // starts again. The meta "addToHistory" is not enough: older steps would still be undone.
      const history = editor.state.plugins.find((plugin) => plugin.key.startsWith("history$"));
      editor.unregisterPlugin("history");
      editor.registerPlugin(history);
    }
  }, [editor, content]);

  const setLink = () => {
    if (!editor) return;
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("URL", previousUrl || "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  if (!editor) {
    return (
      <div className="border border-line rounded-xl overflow-hidden bg-surface">
        <div
          className="prose prose-invert max-w-none min-h-[240px] lg:min-h-[320px] px-4 py-3 text-content"
          dangerouslySetInnerHTML={{ __html: content || "" }}
        />
      </div>
    );
  }

  return (
    <div className="border border-line rounded-xl overflow-hidden bg-surface">
      {editable && (
        <div className="flex items-center gap-1 px-2 py-2 border-b border-line bg-surface-raised overflow-x-auto scrollbar-hide">
          <div className="flex items-center gap-1 flex-nowrap min-w-max">
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBold().run()}
              active={editor.isActive("bold")}
              title="Bold"
            >
              <MdFormatBold size={18} />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleItalic().run()}
              active={editor.isActive("italic")}
              title="Italic"
            >
              <MdFormatItalic size={18} />
            </ToolbarButton>
            <ToolbarButton
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
              active={editor.isActive("heading", { level: 2 })}
              title="Heading"
            >
              <MdTitle size={18} />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              active={editor.isActive("bulletList")}
              title="Bullet list"
            >
              <MdFormatListBulleted size={18} />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              active={editor.isActive("orderedList")}
              title="Numbered list"
            >
              <MdFormatListNumbered size={18} />
            </ToolbarButton>
            <ToolbarButton
              onClick={setLink}
              active={editor.isActive("link")}
              title="Link"
            >
              <MdLink size={18} />
            </ToolbarButton>
          </div>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
};

DocsEditor.propTypes = {
  content: PropTypes.string,
  onChange: PropTypes.func,
  editable: PropTypes.bool,
};

export default DocsEditor;
