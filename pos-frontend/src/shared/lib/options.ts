export interface Option<Value extends string> {
  value: Value;
  label: string;
}

/** Turns a label map into select options, in the order the map lists them. */
export const toOptions = <Value extends string>(labels: Record<Value, string>): Option<Value>[] =>
  // Object.entries widens the keys to string; the parameter type guarantees they are Values.
  (Object.entries(labels) as [Value, string][]).map(([value, label]) => ({ value, label }));
