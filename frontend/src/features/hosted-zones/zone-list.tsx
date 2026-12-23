"use client";
import { InfoButton } from "@/components/info-button";
import { NavButton } from "@/components/nav-button";

import { useCollection } from "@cloudscape-design/collection-hooks";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import { useTablePreferences } from "@/components/table-preferences";
import Header from "@cloudscape-design/components/header";
import Pagination from "@cloudscape-design/components/pagination";
import PropertyFilter from "@cloudscape-design/components/property-filter";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table, { type TableProps } from "@cloudscape-design/components/table";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import styles from "./zone-list.module.css";
import { useEffect, useState } from "react";
import { requestErrorMessage } from "@/lib/api/client";
import { ZoneDelete } from "./zone-delete";
import { useZoneUi } from "./zone-ui";
import {
  zoneName,
  zonePath,
  zonesPath,
  zonesQuery,
  zoneTier,
  zoneType,
  type Zone,
} from "./zones";

const columns: TableProps.ColumnDefinition<Zone>[] = [
  {
    id: "name",
    width: 245,
    minWidth: 80,
    header: "Hosted zone name",

    sortingField: "name",
    cell: (zone) => (
      <Link className={styles.name} href={zonePath(zone.id)}>
        {zoneName(zone.name)}
      </Link>
    ),
  },
  {
    id: "tier",
    width: 195,
    minWidth: 80,
    header: "Tier",
    sortingField: "tier",
    cell: (zone) => zoneTier(zone.tier),
  },
  {
    id: "type",
    width: 195,
    minWidth: 80,
    header: "Type",
    sortingField: "zone_type",
    cell: (zone) => zoneType(zone.zone_type),
  },
  {
    id: "creator",
    width: 195,
    minWidth: 80,
    header: "Created by",
    cell: () => "Route 53",
  },
  {
    id: "count",
    width: 195,
    minWidth: 80,
    header: "Record count",
    sortingField: "record_count",
    cell: (zone) => zone.record_count,
  },
  {
    id: "description",
    width: 195,
    minWidth: 80,
    header: "Description",
    sortingField: "description",
    cell: (zone) => zone.description || "—",
  },
  {
    id: "id",
    width: 195,
    minWidth: 80,
    header: "Hosted zone ID",
    sortingField: "id",
    cell: (zone) => zone.id,
  },
];
export function ZoneList() {
  const query = useQuery(zonesQuery);
  const { selectedIds, setSelectedIds, setPanelOpen } = useZoneUi();
  const { pageSize, tablePreferences } = useTablePreferences(
    "hosted-zone-table",
    columns,
    [5, 10, 20, 50],
    "zones",
    () => setSelectedIds([]),
  );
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
    pagination: { pageSize },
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
  useEffect(() => {
    if (selected.length !== selectedIds.length) setSelectedIds([]);
  }, [selected.length, selectedIds.length, setSelectedIds]);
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
        {...tablePreferences}
        resizableColumns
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
        skeleton={{ totalRows: 6 }}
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
            info={<InfoButton />}
            variant="h1"

            counter={
              query.data
                ? `(${selected.length ? `${selected.length}/` : ""}${collection.allPageItems.length})`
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
                <NavButton
                  disabled={!active}
                  href={active && zonePath(active.id)}
                >
                  View details
                </NavButton>
                <NavButton
                  disabled={!active}
                  href={active && `${zonePath(active.id)}/edit`}
                >
                  Edit
                </NavButton>
                <NavButton
                  disabled={!active}
                  disabledReason="Select one hosted zone to manage its tier."
                  href={active && `${zonePath(active.id)}/edit#tier`}
                >
                  Manage tier
                </NavButton>
                <Button
                  disabled={!active}
                  onClick={() => setDeleteId(active?.id)}
                >
                  Delete
                </Button>
                <NavButton href={`${zonesPath}/create`} variant="primary">
                  Create hosted zone
                </NavButton>
              </SpaceBetween>
            }
          >
            Hosted zones
          </Header>
        }
        filter={
          <PropertyFilter
            disabled={query.isPending}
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
