import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

interface FormSelectProps extends ComponentPropsWithoutRef<"select"> {
  label?: string;
  options?: readonly { value: string | number; label: string }[];
  error?: string;
  placeholder?: string;
  icon?: ReactNode;
  helpText?: string;
}

/** Select for forms that hold their own state. New forms use the fields in `@/shared/ui/form`. */
export const FormSelect = ({
  label,
  options = [],
  error,
  placeholder = "Select an option",
  required = false,
  icon,
  helpText,
  className = "",
  ...props
}: FormSelectProps): ReactElement => (
  <div className={`space-y-2 ${className}`}>
    {label && (
      <label className="block text-sm font-medium text-content-muted mb-2">
        {icon && <span className="inline mr-2 text-base">{icon}</span>}
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
    )}

    <select className={`input-field ${error ? "input-error" : ""}`} {...props}>
      <option value="" disabled>
        {placeholder}
      </option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>

    {error && (
      <p className="text-red-500 text-sm mt-1 flex items-center">
        <span className="mr-1">⚠️</span>
        {error}
      </p>
    )}

    {helpText && !error && <p className="text-content-muted text-sm mt-1">{helpText}</p>}
  </div>
);
