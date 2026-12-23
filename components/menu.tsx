import { Select } from "@base-ui/react/select";
import { Stroke } from "@/components/logo";

type Props<Value> = {
  /** Said by screen readers, since the button only shows the choice. */
  label: string;
  value: Value;
  onChange: (value: Value) => void;
  items: { value: Value; label: string }[];
};

/** A setting, shown as its current choice. */
export function Menu<Value extends string | number | boolean>({
  label,
  value,
  onChange,
  items,
}: Props<Value>) {
  return (
    <Select.Root
      items={items}
      value={value}
      onValueChange={(next) => next !== null && onChange(next)}
    >
      <Select.Trigger
        aria-label={label}
        className="button button-quiet mx-0 -my-1 gap-1.5 data-popup-open:bg-hover"
      >
        <Select.Value />
        <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden>
          <path
            d="m1.5 3.25 3.5 3.5 3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          sideOffset={6}
          alignItemWithTrigger={false}
          className="z-10 outline-none"
        >
          <Select.Popup className="rounded-[0.875rem] bg-sheet p-1 text-small shadow-menu outline-none">
            {items.map((item) => (
              <Select.Item
                key={String(item.value)}
                value={item.value}
                className="grid min-h-10 cursor-pointer grid-cols-[0.875rem_1fr] items-center gap-2.5 rounded-control pr-5 pl-3 outline-none data-highlighted:bg-hover"
              >
                <Select.ItemIndicator className="col-start-1 text-accent">
                  <Stroke className="size-3.5" />
                </Select.ItemIndicator>
                <Select.ItemText className="col-start-2">
                  {item.label}
                </Select.ItemText>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
