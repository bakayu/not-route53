"use client";

import { useCollection } from "@cloudscape-design/collection-hooks";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import CollectionPreferences, {
  type CollectionPreferencesProps,
} from "@cloudscape-design/components/collection-preferences";
import Header from "@cloudscape-design/components/header";
import Pagination from "@cloudscape-design/components/pagination";
import PropertyFilter from "@cloudscape-design/components/property-filter";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table, { type TableProps } from "@cloudscape-design/components/table";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { ZoneDelete } from "./zone-delete";
import { useZoneUi } from "./zone-ui";
import {
  zoneName,
  zonePath,
  zonesPath,
  zonesQuery,
  zoneType,
  type Zone,
} from "./zones";

const columns: TableProps.ColumnDefinition<Zone>[] = [
  {
    id: "name",
    header: "Hosted zone name",
    sortingField: "name",
    cell: (zone) => <Link href={zonePath(zone.id)}>{zoneName(zone.name)}</Link>,
  },
  {
    id: "type",
    header: "Type",
    sortingField: "zone_type",
    cell: (zone) => zoneType(zone.zone_type),
  },
  {
    id: "count",
    header: "Record count",
    sortingField: "record_count",
    cell: (zone) => zone.record_count,
  },
  {
    id: "description",
    header: "Description",
    sortingField: "description",
    cell: (zone) => zone.description || "—",
  },
  {
    id: "id",
    header: "Hosted zone ID",
    sortingField: "id",
    cell: (zone) => zone.id,
  },
];
const columnOptions = [
  { id: "name", label: "Hosted zone name", alwaysVisible: true },
  { id: "type", label: "Type" },
  { id: "count", label: "Record count" },
  { id: "description", label: "Description" },
  { id: "id", label: "Hosted zone ID" },
];
const defaultPreferences: CollectionPreferencesProps.Preferences = {
  pageSize: 10,
  contentDisplay: columnOptions.map(({ id }) => ({ id, visible: true })),
};

function loadPreferences() {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem("hosted-zone-table") ?? "null",
    );
    if (
      saved &&
      typeof saved === "object" &&
      "pageSize" in saved &&
      (saved.pageSize === 5 || saved.pageSize === 10 || saved.pageSize === 20)
    ) {
      const stored: unknown[] =
        "contentDisplay" in saved && Array.isArray(saved.contentDisplay)
          ? saved.contentDisplay
          : [];
      const order = new Map<string, boolean>();
      for (const entry of stored) {
        if (
          entry &&
          typeof entry === "object" &&
          "id" in entry &&
          typeof entry.id === "string" &&
          columnOptions.some(({ id }) => id === entry.id) &&
          "visible" in entry &&
          typeof entry.visible === "boolean"
        ) {
          order.set(entry.id, entry.id === "name" || entry.visible);
        }
      }
      for (const { id } of columnOptions) {
        if (!order.has(id)) order.set(id, true);
      }
      return {
        pageSize: saved.pageSize,
        contentDisplay: Array.from(order, ([id, visible]) => ({ id, visible })),
      };
    }
  } catch {
    return defaultPreferences;
  }
  return defaultPreferences;
}

export function ZoneList() {
  const query = useQuery(zonesQuery);
  const { selectedIds, setSelectedIds, panelOpen, setPanelOpen } = useZoneUi();
  const [preferences, setPreferences] = useState(loadPreferences);
  const [deleteId, setDeleteId] = useState<string>();
  const zones = query.data?.items ?? [];
  const collection = useCollection(zones, {
    propertyFiltering: {
      filteringProperties: [
        {
          key: "name",
          propertyLabel: "Hosted zone name",
          groupValuesLabel: "Zone names",
          operators: [":", "="],
        },
        {
          key: "zone_type",
          propertyLabel: "Type",
          groupValuesLabel: "Types",
          operators: ["=", "!="],
        },
        {
          key: "description",
          propertyLabel: "Description",
          groupValuesLabel: "Descriptions",
          operators: [":"],
        },
        {
          key: "id",
          propertyLabel: "Hosted zone ID",
          groupValuesLabel: "Zone IDs",
          operators: [":", "="],
        },
      ],
      empty: <Box textAlign="center">No hosted zones</Box>,
      noMatch: <Box textAlign="center">No matching hosted zones</Box>,
    },
    sorting: { defaultState: { sortingColumn: { sortingField: "name" } } },
    pagination: { pageSize: preferences.pageSize },
  });

  useEffect(
    () => () => {
      setSelectedIds([]);
      setPanelOpen(false);
    },
    [setSelectedIds, setPanelOpen],
  );
  const selected = collection.items.filter(({ id }) =>
    selectedIds.includes(id),
  );
  const active = selected.length === 1 ? selected[0] : undefined;
  const deleteZone = zones.find(({ id }) => id === deleteId);

  return (
    <SpaceBetween size="l">
      {query.isError && (
        <Alert type="error">{requestErrorMessage(query.error)}</Alert>
      )}
      <Table
        {...collection.collectionProps}
        items={collection.items}
        columnDefinitions={columns}
        columnDisplay={preferences.contentDisplay}
        variant="borderless"
        trackBy="id"
        selectionType="multi"
        selectedItems={selected}
        onSelectionChange={({ detail }) => {
          setSelectedIds(detail.selectedItems.map(({ id }) => id));
          if (detail.selectedItems.length) setPanelOpen(true);
        }}
        onSortingChange={(event) => {
          setSelectedIds([]);
          collection.collectionProps.onSortingChange?.(event);
        }}
        loading={query.isPending}
        loadingText="Loading hosted zones"
        empty={query.isError ? undefined : collection.collectionProps.empty}
        ariaLabels={{
          tableLabel: "Hosted zones",
          selectionGroupLabel: "Hosted zone selection",
          allItemsSelectionLabel: () => "Select all hosted zones on this page",
          itemSelectionLabel: (_, zone) => `Select ${zoneName(zone.name)}`,
        }}
        header={
          <Header
            variant="h1"
            counter={
              query.data
                ? `(${selected.length ? `${selected.length}/` : ""}${query.data.total})`
                : undefined
            }
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button
                  iconName="refresh"
                  ariaLabel="Refresh hosted zones"
                  loading={query.isFetching}
                  onClick={() => void query.refetch()}
                />
                <Button
                  ariaExpanded={panelOpen}
                  onClick={() => setPanelOpen(!panelOpen)}
                >
                  Details panel
                </Button>
                <Button disabled={!active} href={active && zonePath(active.id)}>
                  View details
                </Button>
                <Button
                  disabled={!active}
                  href={active && `${zonePath(active.id)}/edit`}
                >
                  Edit
                </Button>
                <Button
                  disabled={!active}
                  onClick={() => setDeleteId(active?.id)}
                >
                  Delete
                </Button>
                <Button
                  href={`${zonesPath}/create`}
                  style={{
                    root: {
                      background: { default: "#252a2d" },
                      color: { default: "#ffffff" },
                      borderColor: { default: "#252a2d" },
                    },
                  }}
                >
                  Create hosted zone
                </Button>
              </SpaceBetween>
            }
          >
            Hosted zones
          </Header>
        }
        filter={
          <PropertyFilter
            {...collection.propertyFilterProps}
            filteringPlaceholder="Filter hosted zones"
            filteringAriaLabel="Filter hosted zones"
            i18nStrings={{
              clearFiltersText: "Clear filters",
              removeTokenButtonAriaLabel: ({ value }) =>
                `Remove filter ${value}`,
            }}
            onChange={(event) => {
              setSelectedIds([]);
              collection.propertyFilterProps.onChange(event);
            }}
          />
        }
        pagination={
          <Pagination
            {...collection.paginationProps}
            ariaLabels={{
              nextPageLabel: "Next page",
              previousPageLabel: "Previous page",
              pageLabel: (page) => `Page ${page}`,
            }}
            onChange={(event) => {
              setSelectedIds([]);
              collection.paginationProps.onChange(event);
            }}
          />
        }
        preferences={
          <CollectionPreferences
            title="Table preferences"
            confirmLabel="Confirm"
            cancelLabel="Cancel"
            preferences={preferences}
            pageSizePreference={{
              title: "Page size",
              options: [5, 10, 20].map((value) => ({
                value,
                label: `${value} zones`,
              })),
            }}
            contentDisplayPreference={{
              title: "Columns",
              options: columnOptions,
            }}
            onConfirm={({ detail }) => {
              setSelectedIds([]);
              setPreferences(detail);
              localStorage.setItem("hosted-zone-table", JSON.stringify(detail));
            }}
          />
        }
      />
      {deleteZone && (
        <ZoneDelete
          zone={deleteZone}
          onDismiss={() => setDeleteId(undefined)}
          onDeleted={() => setDeleteId(undefined)}
        />
      )}
    </SpaceBetween>
  );
}
