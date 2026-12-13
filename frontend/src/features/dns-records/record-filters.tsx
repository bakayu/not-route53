import PropertyFilter, {
  type PropertyFilterProps,
} from "@cloudscape-design/components/property-filter";
import Select from "@cloudscape-design/components/select";
import { recordTypes } from "./records";
import styles from "./record-table.module.css";

export function RecordFilters({
  disabled,
  propertyFilter,
  type,
  policy,
  alias,
  onChange,
}: {
  disabled: boolean;
  propertyFilter: Pick<
    PropertyFilterProps,
    "query" | "onChange" | "filteringProperties" | "filteringOptions"
  >;
  type: string;
  policy: string;
  alias: string;
  onChange: (field: "type" | "policy" | "alias", value: string) => void;
}) {
  return (
    <div className={styles.filters}>
      <PropertyFilter
        disabled={disabled}
        {...propertyFilter}
        filteringAriaLabel="Filter record sets"
        filteringPlaceholder="Filter records by property or value"
        i18nStrings={{
          clearFiltersText: "Clear filters",
          removeTokenButtonAriaLabel: ({ value }) => `Remove filter ${value}`,
        }}
      />
      {[
        {
          label: "Type",
          options: [...Object.keys(recordTypes), "SOA"],
          value: type,
          field: "type" as const,
        },
        {
          label: "Routing policy",
          options: ["Simple"],
          value: policy,
          field: "policy" as const,
        },
        {
          label: "Alias",
          options: ["No", "Yes"],
          value: alias,
          field: "alias" as const,
        },
      ].map(({ label, options, value, field }) => (
        <Select
          disabled={disabled}
          key={label}
          ariaLabel={label}
          selectedOption={{ label: value || label, value }}
          options={[
            { label: "All", value: "" },
            ...options.map((option) => ({
              label: option,
              value: option,
            })),
          ]}
          onChange={({ detail }) => {
            onChange(field, detail.selectedOption.value ?? "");
          }}
        />
      ))}
    </div>
  );
}
