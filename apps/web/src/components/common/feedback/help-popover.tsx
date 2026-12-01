import type { ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

/** Contextual help opened by click, touch or keyboard beside a field label. */
export function HelpPopover({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 text-muted-foreground md:size-6"
            aria-label={`Ayuda sobre ${label}`}
          />
        }
      >
        <CircleHelp aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="max-h-80 max-w-[calc(100vw-2rem)] overflow-y-auto"
      >
        <PopoverTitle className="sr-only">{label}</PopoverTitle>
        <PopoverDescription className="wrap-anywhere leading-relaxed">
          {children}
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
