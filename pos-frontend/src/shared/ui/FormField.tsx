import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

interface FormFieldProps extends Omit<ComponentPropsWithoutRef<"input">, "prefix"> {
  label?: string;
  error?: string;
  icon?: ReactNode;
  /** Text inside the input, e.g. "₫". */
  prefix?: string;
  suffix?: string;
  helpText?: string;
}

/** Input for forms that hold their own state. New forms use the fields in `@/shared/ui/form`. */
export const FormField = ({
  label,
  type = "text",
  error,
  required = false,
  icon,
  prefix,
  suffix,
  helpText,
  className = "",
  ...props
}: FormFieldProps): ReactElement => (
  <div className={`space-y-2 ${className}`}>
    {label && (
      <label className="block text-sm font-medium text-content-muted mb-2">
        {icon && <span className="inline mr-2 text-base">{icon}</span>}
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
    )}

    <div className="relative">
      {prefix && (
        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-content-muted text-sm">
          {prefix}
        </span>
      )}

      <input
        type={type}
        className={`input-field ${error ? "input-error" : ""} ${prefix ? "pl-8" : ""} ${suffix ? "pr-8" : ""}`}
        {...props}
      />

      {suffix && (
        <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-content-muted text-sm">
          {suffix}
        </span>
      )}
    </div>

    {error && (
      <p className="text-red-500 text-sm mt-1 flex items-center">
        <span className="mr-1">⚠️</span>
        {error}
      </p>
    )}

    {helpText && !error && <p className="text-content-muted text-sm mt-1">{helpText}</p>}
  </div>
);
