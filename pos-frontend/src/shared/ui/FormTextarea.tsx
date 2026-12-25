import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

interface FormTextareaProps extends ComponentPropsWithoutRef<"textarea"> {
  label?: string;
  error?: string;
  icon?: ReactNode;
  helpText?: string;
}

/** Textarea for forms that hold their own state. New forms use the fields in `@/shared/ui/form`. */
export const FormTextarea = ({
  label,
  error,
  required = false,
  icon,
  helpText,
  rows = 3,
  className = "",
  ...props
}: FormTextareaProps): ReactElement => (
  <div className={`space-y-2 ${className}`}>
    {label && (
      <label className="block text-sm font-medium text-content-muted mb-2">
        {icon && <span className="inline mr-2 text-base">{icon}</span>}
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
    )}

    <textarea
      rows={rows}
      className={`input-field ${error ? "input-error" : ""} resize-none`}
      {...props}
    />

    {error && (
      <p className="text-red-500 text-sm mt-1 flex items-center">
        <span className="mr-1">⚠️</span>
        {error}
      </p>
    )}

    {helpText && !error && <p className="text-content-muted text-sm mt-1">{helpText}</p>}
  </div>
);
