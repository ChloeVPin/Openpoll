"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select as BaseSelect } from "@base-ui/react/select";
import { cn } from "@/lib/utils";

interface Option {
  value: number;
  label: string;
}

interface CustomSelectProps {
  value: number;
  onChange: (value: number) => void;
  options: Option[];
  className?: string;
  placeholder?: string;
  id?: string;
  name?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/**
 * Single-select built on Base UI Select.
 * Keyboard interaction, typeahead, positioning and the native form input are
 * handled by Base UI; this only carries the product styling.
 */
export function CustomSelect({
  value,
  onChange,
  options,
  className,
  placeholder = "Select an option...",
  id,
  name,
  ...a11y
}: CustomSelectProps) {
  return (
    <BaseSelect.Root
      items={options}
      value={value}
      onValueChange={(next) => {
        if (typeof next === "number") onChange(next);
      }}
      name={name}
    >
      <BaseSelect.Trigger
        id={id}
        {...a11y}
        className={cn(
          "group flex h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2 text-base font-medium text-foreground shadow-sm outline-none transition-all",
          "hover:border-ring/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30",
          "data-[popup-open]:border-ring data-[popup-open]:ring-3 data-[popup-open]:ring-ring/30",
          "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
          "disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
      >
        <BaseSelect.Value placeholder={placeholder} className="truncate" />
        <BaseSelect.Icon className="shrink-0 text-muted-foreground">
          <ChevronDown className="size-5 transition-transform duration-200 group-data-[popup-open]:rotate-180" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>

      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={8} className="z-[200]">
          <BaseSelect.Popup
            className={cn(
              "popup-motion max-h-[min(20rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto",
              "rounded-2xl border border-border bg-popover p-1.5 shadow-xl outline-none",
            )}
          >
            <BaseSelect.List>
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  className={cn(
                    "flex min-h-11 w-full cursor-default items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-base font-semibold text-foreground outline-none",
                    "data-[highlighted]:bg-muted data-[highlighted]:text-foreground",
                    "data-[selected]:text-primary",
                  )}
                >
                  <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator>
                    <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="size-3 stroke-[3px]" />
                    </span>
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
