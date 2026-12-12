import CollectionPreferences, {
  type CollectionPreferencesProps,
} from "@cloudscape-design/components/collection-preferences";
import { useState } from "react";

type Column = { id?: string; header?: React.ReactNode };

export function useTablePreferences(
  key: string,
  columns: readonly Column[],
  sizes: number[],
  unit: string,
  clear: () => void,
) {
  const options = columns.flatMap(({ id, header }) =>
    id && typeof header === "string"
      ? [{ id, label: header, alwaysVisible: id === "name" }]
      : [],
  );
  const [preferences, setPreferences] =
    useState<CollectionPreferencesProps.Preferences>(() => {
      const defaults = {
        pageSize: 10,
        contentDisplay: options.map(({ id }) => ({ id, visible: true })),
      };
      try {
        const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
        if (
          !saved ||
          typeof saved !== "object" ||
          !("pageSize" in saved) ||
          typeof saved.pageSize !== "number" ||
          !sizes.includes(saved.pageSize)
        ) {
          if (key === "dns-records-table") {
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
            order.set(entry.id, entry.id === "name" || entry.visible);
          }
        }
        for (const { id } of options) if (!order.has(id)) order.set(id, true);
        return {
          pageSize: saved.pageSize,
          contentDisplay: Array.from(order, ([id, visible]) => ({
            id,
            visible,
          })),
          wrapLines:
            key === "hosted-zone-table" &&
            "wrapLines" in saved &&
            saved.wrapLines === true,
          stripedRows: "stripedRows" in saved && saved.stripedRows === true,
        };
      } catch {
        return defaults;
      }
    });
  return {
    pageSize: preferences.pageSize,
    columnDisplay: preferences.contentDisplay,
    wrapLines: preferences.wrapLines,
    stripedRows: preferences.stripedRows,
    preferences: (
      <CollectionPreferences
        title="Table preferences"
        closeAriaLabel="Close table preferences"
        confirmLabel="Confirm"
        cancelLabel="Cancel"
        preferences={preferences}
        pageSizePreference={{
          title: "Page size",
          options: sizes.map((value) => ({ value, label: value + " " + unit })),
        }}
        contentDisplayPreference={{ title: "Columns", options }}
        wrapLinesPreference={
          key === "hosted-zone-table"
            ? {
                label: "Wrap lines",
                description: "Show long values on multiple lines.",
              }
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
  };
}
