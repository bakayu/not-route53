"use client";
import { InfoButton } from "@/components/info-button";
import styles from "./record-table.module.css";
import { NavButton } from "@/components/nav-button";

import { useCollection } from "@cloudscape-design/collection-hooks";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Select from "@cloudscape-design/components/select";
import { useTablePreferences } from "@/components/table-preferences";
import Header from "@cloudscape-design/components/header";
import Pagination from "@cloudscape-design/components/pagination";
import PropertyFilter from "@cloudscape-design/components/property-filter";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table, { type TableProps } from "@cloudscape-design/components/table";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { RecordProtection } from "./record-protection";
import { RecordDelete } from "./record-delete";
import { RecordValues } from "./record-values";
import {
  createRecordPath,
  recordTypes,
  recordsQuery,
  type DnsRecord,
} from "./records";

const columns: TableProps.ColumnDefinition<DnsRecord>[] = [
  {
    id: "name",
    width: 170,
    minWidth: 80,
    header: "Record name",
    cell: (item) => item.name,
    sortingField: "name",
  },
  {
    id: "kind",
    width: 90,
    minWidth: 80,
    header: "Type",
    cell: (item) => item.record_type,
    sortingField: "record_type",
  },
  {
    id: "policy",
    width: 120,
    minWidth: 80,
    header: "Routing policy",
    cell: () => "Simple",
  },
  {
    id: "differentiator",
    width: 95,
    minWidth: 80,
    header: "Differentiator",
    cell: () => "—",
  },
  {
    id: "alias",
    width: 110,
    minWidth: 80,
    header: "Alias",
    cell: (item) => (item.alias ? "Yes" : "No"),
  },
  {
    id: "value",
    width: 240,
    minWidth: 80,
    header: "Value/Route traffic to",
    cell: (item) => <RecordValues values={item.values} />,
  },
  {
    id: "ttl",
    width: 110,
    minWidth: 80,
    header: "TTL (seconds)",
    cell: (item) => item.ttl.toLocaleString("en-US"),
    sortingField: "ttl",
  },
  {
    id: "health",
    width: 120,
    minWidth: 80,
    header: "Health check ID",
    cell: () => "—",
  },
  {
    id: "evaluate",
    width: 115,
    minWidth: 80,
    header: "Evaluate target health",
    cell: () => "—",
  },
  {
    id: "id",
    width: 115,
    minWidth: 80,
    header: "Record ID",
    cell: (item) => item.id,
    sortingField: "id",
  },
  {
    id: "protection",
    width: 155,
    minWidth: 80,
    header: "Record protection",
    cell: () => <RecordProtection />,
  },
];

export function RecordTable({
  zoneId,
  readOnly = false,
}: {
  zoneId: string;
  readOnly?: boolean;
}) {
  const query = useQuery({ ...recordsQuery(zoneId), retry: false });
  const { recordIds, setRecordIds, setEditingRecord, setPanelOpen } =
    useZoneUi();
  const [deleting, setDeleting] = useState<DnsRecord[]>();
  const { pageSize, searchMode, tablePreferences } = useTablePreferences(
    "dns-records-table",
    columns,
    [10, 30, 50, 100],
    "items",
    clearSelection,
  );
  const [type, setType] = useState("");
  const [policy, setPolicy] = useState("");
  const [alias, setAlias] = useState("");
  const items = query.data?.items ?? [];
  const fast =
    searchMode === "Fast" || (searchMode === "Automatic" && items.length > 100);
  const filtered = items.filter(
    (item) =>
      (!type || item.record_type === type) &&
      (!policy || item.routing_policy === policy.toLowerCase()) &&
      (!alias || item.alias === (alias === "Yes")),
  );
  const list = useCollection(filtered, {
    propertyFiltering: {
      filteringOptions: fast ? [] : undefined,
      filteringProperties: [
        {
          key: "values",
          propertyLabel: "Value",
          groupValuesLabel: "Values",
          operators: [":"],
        },
        {
          key: "ttl",
          propertyLabel: "TTL (seconds)",
          groupValuesLabel: "TTLs",
          operators: ["=", "!="],
        },
        {
          key: "name",
          propertyLabel: "Record name",
          groupValuesLabel: "Names",
          operators: [":", "="],
        },
        {
          key: "record_type",
          propertyLabel: "Type",
          groupValuesLabel: "Types",
          operators: ["=", "!="],
        },
      ],
      empty: items.length ? "No matching record sets" : "No record sets",
      noMatch: "No matching record sets",
    },
    sorting: { defaultState: { sortingColumn: { sortingField: "name" } } },
    pagination: { pageSize },
  });
  const selection = list.items.filter(({ id }) => recordIds.includes(id));
  useEffect(() => {
    if (!readOnly && recordIds.length !== selection.length) {
      setRecordIds([]);
      setEditingRecord(false);
    }
  }, [
    readOnly,
    recordIds.length,
    selection.length,
    setEditingRecord,
    setRecordIds,
  ]);
  const selected = selection.length === 1 ? selection[0] : undefined;
  const includesDefault = selection.some((item) => item.is_default);

  function clearSelection() {
    setRecordIds([]);
    setEditingRecord(false);
  }

  useEffect(
    () => () => {
      setRecordIds([]);
      setEditingRecord(false);
      setPanelOpen(false);
    },
    [setEditingRecord, setPanelOpen, setRecordIds, zoneId],
  );

  return (
    <SpaceBetween size="m">
      {query.isError && (
        <Alert type="error">{requestErrorMessage(query.error)}</Alert>
      )}
      <Table
        className={tablePreferences.wrapLines ? styles.wrap : undefined}
        {...list.collectionProps}
        items={list.items}
        columnDefinitions={columns}
        trackBy="id"
        loading={query.isPending}
        skeleton={{ totalRows: 6 }}
        loadingText="Loading record sets"
        empty={query.isError ? undefined : list.collectionProps.empty}
        {...tablePreferences}
        resizableColumns
        selectionType={readOnly ? undefined : "multi"}
        selectedItems={selection}
        onSelectionChange={({ detail }) => {
          setEditingRecord(false);
          setRecordIds(detail.selectedItems.map((item) => item.id));
          setPanelOpen(true);
        }}
        onSortingChange={(event) => {
          clearSelection();
          list.collectionProps.onSortingChange?.(event);
        }}
        ariaLabels={{
          tableLabel: "Record sets",
          allItemsSelectionLabel: () => "Select all records on this page",
          selectionGroupLabel: "Record set selection",
          itemSelectionLabel: (_, record) =>
            `Select ${record.record_type} ${record.name}`,
        }}
        header={
          <Header
            info={<InfoButton />}
            description={
              searchMode +
              " mode is the current search behavior. " +
              (fast
                ? "Value suggestions are off."
                : "Value suggestions are on.")
            }
            variant="h2"
            counter={
              query.data
                ? `(${selection.length ? selection.length + "/" : ""}${query.data.total})`
                : undefined
            }
            actions={
              <div className={styles.actions}>
                <Button
                  iconName="refresh"
                  ariaLabel="Refresh record sets"
                  loading={query.isFetching}
                  onClick={() => void query.refetch()}
                />
                {!readOnly && (
                  <>
                    <Button
                      disabled={!selected}
                      onClick={() => {
                        setEditingRecord(true);
                        setPanelOpen(true);
                      }}
                    >
                      Edit record
                    </Button>
                    <Button
                      disabled
                      disabledReason="Record protection is unavailable."
                    >
                      Manage record protection
                    </Button>
                    <Button
                      disabled={!selection.length || includesDefault}
                      disabledReason={
                        includesDefault
                          ? "Deselect default NS and SOA records to delete other records."
                          : undefined
                      }
                      onClick={() => setDeleting(selection)}
                    >
                      {selection.length > 1
                        ? "Delete records"
                        : "Delete record"}
                    </Button>
                    <NavButton
                      variant="primary"
                      href={createRecordPath(zoneId)}
                    >
                      Create record
                    </NavButton>
                  </>
                )}
              </div>
            }
          >
            {readOnly ? "Existing records" : "Records"}
          </Header>
        }
        filter={
          <div className={styles.filters}>
            <PropertyFilter
              disabled={query.isPending}
              {...list.propertyFilterProps}
              filteringAriaLabel="Filter record sets"
              filteringPlaceholder="Filter records by property or value"
              i18nStrings={{
                clearFiltersText: "Clear filters",
                removeTokenButtonAriaLabel: ({ value }) =>
                  `Remove filter ${value}`,
              }}
              onChange={(event) => {
                clearSelection();
                list.propertyFilterProps.onChange(event);
              }}
            />
            {[
              {
                label: "Type",
                options: [...Object.keys(recordTypes), "SOA"],
                value: type,
                set: setType,
              },
              {
                label: "Routing policy",
                options: ["Simple"],
                value: policy,
                set: setPolicy,
              },
              {
                label: "Alias",
                options: ["No", "Yes"],
                value: alias,
                set: setAlias,
              },
            ].map(({ label, options, value, set }) => (
              <Select
                disabled={query.isPending}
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
                  clearSelection();
                  set(detail.selectedOption.value ?? "");
                  list.actions.setCurrentPage(1);
                }}
              />
            ))}
          </div>
        }
        pagination={
          <Pagination
            {...list.paginationProps}
            ariaLabels={{
              nextPageLabel: "Next page",
              previousPageLabel: "Previous page",
              pageLabel: (page) => `Page ${page}`,
            }}
            onChange={(event) => {
              clearSelection();
              list.paginationProps.onChange(event);
            }}
          />
        }
      />
      {deleting && (
        <RecordDelete
          records={deleting}
          zoneId={zoneId}
          onDismiss={() => setDeleting(undefined)}
        />
      )}
    </SpaceBetween>
  );
}
