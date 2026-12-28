/** A folder or document in the documents page. */
export interface DocNode {
  _id: string;
  type: "folder" | "doc";
  title: string;
  /** Only on a document. */
  status?: "draft" | "published";
  /** Only on a document; HTML. */
  content?: string;
  /** Only on a folder, from the tree endpoint. */
  children?: DocNode[];
}
