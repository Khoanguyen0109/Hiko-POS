import type { Editor } from "@tiptap/react";

/** The real editor of the page, which Tiptap keeps on its element. Null while none is shown. */
export const findEditor = (): Editor | null =>
  document.querySelector<HTMLElement & { editor: Editor }>(".ProseMirror")?.editor ?? null;
