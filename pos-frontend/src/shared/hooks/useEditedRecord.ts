import { useState } from "react";

interface IdentifiedRecord {
  _id: string;
}

/**
 * State for the record that a page edits, by its id: the record comes from `records`, so an open
 * form also gets what a refetch brings. A record that leaves a filtered or paged list stays as it
 * was last seen, so its form does not lose anything.
 */
export const useEditedRecord = <RecordType extends IdentifiedRecord>(
  records: readonly RecordType[]
): [RecordType | null, (record: RecordType | null) => void] => {
  const [lastSeen, setLastSeen] = useState<RecordType | null>(null);
  const record = lastSeen && (records.find(({ _id }) => _id === lastSeen._id) ?? lastSeen);
  if (record !== lastSeen) setLastSeen(record);
  return [record, setLastSeen];
};
