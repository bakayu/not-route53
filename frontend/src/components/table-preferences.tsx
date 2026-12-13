import RadioGroup from "@cloudscape-design/components/radio-group";
import FormField from "@cloudscape-design/components/form-field";
import CollectionPreferences, {
  type CollectionPreferencesProps,
} from "@cloudscape-design/components/collection-preferences";
import { useState } from "react";

const modes = [
  {
    value: "Automatic",
    description: "Choose a search mode based on the number of records.",
  },
  {
    value: "Full",
    description:
      "Suggest matching property values as you type. Large lists may be slower.",
  },
  {
    value: "Fast",
    description:
      "Skip value suggestions for faster searches. You can still enter filters manually.",
  },
] as const;

type SearchMode = (typeof modes)[number]["value"];

type Column = { id?: string; header?: React.ReactNode };

export function useTablePreferences(
  key: string,
  columns: readonly Column[],
  sizes: number[],
  unit: string,
  clear: () => void,
) {
  const records = key === "dns-records-table";
  const options = columns.flatMap(({ id, header }) =>
    id && typeof header === "string" ? [{ id, label: header }] : [],
  );
  const [preferences, setPreferences] = useState<
    CollectionPreferencesProps.Preferences<SearchMode>
  >(() => {
    const defaults = {
      pageSize: 10,
      custom: "Automatic" as const,
      contentDisplay: options.map(({ id }) => ({ id, visible: true })),
    };
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (
        !saved ||
        typeof saved !== "object" ||
        !("pageSize" in saved) ||
        typeof saved.pageSize !== "number" ||
        (!sizes.includes(saved.pageSize) && !(records && saved.pageSize === 20))
      ) {
        if (records) {
          const previous = Number(
            localStorage.getItem("dns-records-page-size"),
          );
          if (sizes.includes(previous)) defaults.pageSize = previous;
        }
        return defaults;
      }
      const order = new Map<string, boolean>();
      const stored: unknown[] =
        "contentDisplay" in saved && Array.isArray(saved.contentDisplay)
          ? saved.contentDisplay
          : [];
      for (const entry of stored) {
        if (
          entry &&
          typeof entry === "object" &&
          "id" in entry &&
          typeof entry.id === "string" &&
          options.some(({ id }) => id === entry.id) &&
          "visible" in entry &&
          typeof entry.visible === "boolean"
        ) {
          order.set(entry.id, entry.visible);
        }
      }
      for (const { id } of options) if (!order.has(id)) order.set(id, true);
      return {
        pageSize: records && saved.pageSize === 20 ? 30 : saved.pageSize,
        custom:
          "custom" in saved &&
          (saved.custom === "Full" || saved.custom === "Fast")
            ? saved.custom
            : "Automatic",
        contentDisplay: Array.from(order, ([id, visible]) => ({
          id,
          visible,
        })),
        wrapLines: "wrapLines" in saved && saved.wrapLines === true,
        stripedRows: "stripedRows" in saved && saved.stripedRows === true,
      };
    } catch {
      return defaults;
    }
  });
  return {
    pageSize: preferences.pageSize,
    searchMode: preferences.custom ?? "Automatic",
    tablePreferences: {
      columnDisplay: preferences.contentDisplay,
      wrapLines: preferences.wrapLines,
      stripedRows: preferences.stripedRows,
      preferences: (
        <CollectionPreferences
          title="Preferences"
          closeAriaLabel="Close table preferences"
          confirmLabel="Confirm"
          cancelLabel="Cancel"
          preferences={preferences}
          pageSizePreference={{
            title: "Page size",
            options: sizes.map((value) => ({
              value,
              label: value + " " + unit,
            })),
          }}
          contentDisplayPreference={{
            title: "Select visible columns",
            options,
          }}
          wrapLinesPreference={{
            label: "Wrap lines",
            description: "Check to see all the text and wrap the lines.",
          }}
          customPreference={
            records
              ? (mode, change) => (
                  <FormField label="Search mode">
                    <RadioGroup
                      value={mode}
                      items={modes.map((item) => ({
                        ...item,
                        label: item.value,
                      }))}
                      onChange={({ detail }) => {
                        const selected = modes.find(
                          (item) => item.value === detail.value,
                        );
                        if (selected) change(selected.value);
                      }}
                    />
                  </FormField>
                )
              : undefined
          }
          stripedRowsPreference={{
            label: "Striped rows",
            description: "Alternate row shading.",
          }}
          onConfirm={({ detail }) => {
            clear();
            setPreferences(detail);
            try {
              localStorage.setItem(key, JSON.stringify(detail));
            } catch {
              /* Preferences remain in memory. */
            }
          }}
        />
      ),
    },
  };
}
