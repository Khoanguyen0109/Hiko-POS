import type { ReactElement, ReactNode } from "react";

interface SectionTitleProps {
  children: ReactNode;
}

export const SectionTitle = ({ children }: SectionTitleProps): ReactElement => (
  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-content-subtle">{children}</h3>
);
