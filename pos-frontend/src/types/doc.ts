/** A folder or document in the documents page. */
export interface DocNode {
  _id: string;
  type: "folder" | "doc";
  title: string;
}
