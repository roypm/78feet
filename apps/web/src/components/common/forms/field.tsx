import { HelpPopover } from "@/components/common/feedback/help-popover";
import type { ReactNode } from "react";
import { cn } from "cn";
import { Label } from "@/components/ui/label";

export function Field({
  label,
  htmlFor,
  invalid,
  disabled,
  error,
  errorId,
  labelClassName,
  help,
  children,
}: {
  label: string;
  htmlFor?: string;
  invalid?: boolean;
  disabled?: boolean;
  error?: string;
  errorId?: string;
  labelClassName?: string;
  help?: ReactNode;
  children: ReactNode;
}) {
  const isInvalid = Boolean(invalid || error);
  const fieldLabel = (
    <Label
      htmlFor={htmlFor}
      className={cn(
        "text-sm group-data-[invalid=true]:text-destructive",
        labelClassName,
      )}
    >
      {label}
    </Label>
  );
  return (
    <div
      data-invalid={isInvalid || undefined}
      data-disabled={disabled || undefined}
      className="group relative flex min-w-0 flex-col gap-1"
    >
      {help ? (
        <div className="flex min-w-0 items-center gap-1">
          {fieldLabel}
          <HelpPopover label={label}>{help}</HelpPopover>
        </div>
      ) : (
        fieldLabel
      )}
      {children}
      {error ? (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
