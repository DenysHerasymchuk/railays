import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";

type SegmentedProps<T extends string | number> = {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
};

export function Segmented<T extends string | number>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <ButtonGroup
      size="sm"
      aria-label={label}
      disallowEmptySelection
      selectedKeys={new Set([String(value)])}
      onSelectionChange={(keys) => {
        const [key] = [...keys];
        const match = options.find(([option]) => String(option) === key);
        if (match) onChange(match[0]);
      }}
    >
      {options.map(([option, text]) => (
        <ButtonGroupItem key={option} id={String(option)}>
          {text}
        </ButtonGroupItem>
      ))}
    </ButtonGroup>
  );
}
