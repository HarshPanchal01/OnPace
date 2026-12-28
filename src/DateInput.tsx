import type { ComponentProps } from "react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";

type Props = Omit<ComponentProps<typeof Input>, "type" | "onChange"> & { onChange: (value: string) => void };

/** The one date field, so that it looks the same everywhere. Clearing it gives an empty text. */
export function DateInput({ className, onChange, ...props }: Props) {
  return (
    <Input
      {...props}
      type="date"
      onChange={(event) => onChange(event.target.value)}
      className={cn("h-12 md:text-base lg:h-10", className)}
    />
  );
}
