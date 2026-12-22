import type { Selection } from "react-aria-components";
import { FilterLines } from "@untitledui/icons";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { Button } from "@/components/base/buttons/button";
import { MultiSelect } from "@/components/base/select/multi-select";
import type { ListKey } from "../lib/filters.ts";
import { pad } from "../lib/format.ts";
import type { Filters } from "../lib/types.ts";
import { useData } from "../state/data.tsx";

const LATE_CHOICES = [2, 5, 10, 15];
const WEATHER_CHOICES: { value: Filters["weather"]; label: string }[] = [
  { value: "all", label: "Any weather" },
  { value: "dry", label: "Dry" },
  { value: "wet", label: "Rain" },
];

type PickerProps = { label: string; listKey: ListKey; items: { id: string | number; label: string }[] };

function Picker({ label, listKey, items }: PickerProps) {
  const { filters, setFilters } = useData();

  const onChange = (keys: Selection) => {
    const chosen = keys === "all" ? [] : [...keys];
    setFilters((f) => ({ ...f, [listKey]: listKey === "hours" ? chosen.map(Number) : chosen.map(String) }));
  };

  return (
    <MultiSelect
      size="sm"
      aria-label={label}
      placeholder={label}
      className="w-40"
      items={items}
      selectedKeys={new Set(filters[listKey] as (string | number)[])}
      onSelectionChange={onChange}
    >
      {(item) => <MultiSelect.Item id={item.id} label={item.label} />}
    </MultiSelect>
  );
}

export function FilterBar() {
  const { filters, setFilters, options, inView, deps, filtered, clear } = useData();
  const labels = (values: string[]) => values.map((value) => ({ id: value, label: value }));

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 pt-4 md:px-8">
      <FilterLines className="size-5 text-fg-quaternary" aria-hidden />
      <Picker label="Days" listKey="days" items={labels(options.days)} />
      <Picker label="Stations" listKey="stations" items={labels(options.stations)} />
      <Picker label="Train types" listKey="types" items={labels(options.types)} />
      <Picker label="Hours" listKey="hours" items={options.hours.map((hour) => ({ id: hour, label: pad(hour) }))} />

      <ButtonGroup
        size="sm"
        aria-label="Weather"
        selectedKeys={new Set([filters.weather])}
        onSelectionChange={(keys) => {
          const [next] = [...keys];
          if (next) setFilters((f) => ({ ...f, weather: next as Filters["weather"] }));
        }}
      >
        {WEATHER_CHOICES.map((choice) => (
          <ButtonGroupItem key={choice.value} id={choice.value}>
            {choice.label}
          </ButtonGroupItem>
        ))}
      </ButtonGroup>

      <ButtonGroup
        size="sm"
        aria-label="A departure counts as late from"
        selectedKeys={new Set([String(filters.lateMin)])}
        onSelectionChange={(keys) => {
          const [next] = [...keys];
          if (next) setFilters((f) => ({ ...f, lateMin: Number(next) }));
        }}
      >
        {LATE_CHOICES.map((minutes) => (
          <ButtonGroupItem key={minutes} id={String(minutes)}>
            {minutes}+ min late
          </ButtonGroupItem>
        ))}
      </ButtonGroup>

      <span className="ml-auto text-sm text-tertiary">
        {inView.length.toLocaleString("en")} of {deps.length.toLocaleString("en")} departures
      </span>
      {filtered && (
        <Button size="sm" color="link-color" onClick={clear}>
          Clear all
        </Button>
      )}
    </div>
  );
}
