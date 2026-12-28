import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Joins class names; when two Tailwind classes conflict, the later one wins. A template string
 * does not guarantee that: it keeps both classes, and the order in the stylesheet decides.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
