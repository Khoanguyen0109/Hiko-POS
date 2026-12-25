import type { ReactElement } from "react";
import { MdErrorOutline } from "react-icons/md";
import { Button } from "@/shared/ui/Button";

interface SessionCheckFailureProps {
  onRetry: () => void;
}

/** In place of the whole app, because nothing works before the user is known. */
export const SessionCheckFailure = ({ onRetry }: SessionCheckFailureProps): ReactElement => (
  <div role="alert" className="mx-auto max-w-md px-4 py-24 text-center">
    <MdErrorOutline className="mx-auto mb-4 text-5xl text-red-500" />
    <h1 className="mb-2 text-lg font-bold text-content">The server could not be reached</h1>
    <p className="mb-6 text-sm text-content-muted">You are still signed in. Check the connection and try again.</p>
    <Button onClick={onRetry}>Try again</Button>
  </div>
);
