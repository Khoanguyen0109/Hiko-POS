/** Category of dishes, as returned by `GET /api/category`. */
export interface Category {
  _id: string;
  name: string;
  description?: string;
  /** Hex color, such as "#b73e3e". */
  color: string;
  /** Dishes can only be assigned to active categories. */
  isActive: boolean;
}
