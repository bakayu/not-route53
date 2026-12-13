"use client";
import { InfoButton } from "@/components/info-button";
import styles from "./record-table.module.css";
import { NavButton } from "@/components/nav-button";

import { useCollection } from "@cloudscape-design/collection-hooks";
import Alert from "@cloudscape-design/components/alert";
import ButtonDropdown from "@cloudscape-design/components/button-dropdown";
import Button from "@cloudscape-design/components/button";
import { useTablePreferences } from "@/components/table-preferences";
import Header from "@cloudscape-design/components/header";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table from "@cloudscape-design/components/table";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { requestErrorMessage } from "@/lib/api/client";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { recordColumns } from "./record-columns";
import { RecordFilters } from "./record-filters";
import { RecordDelete } from "./record-delete";
import {
  createRecordPath,
  importRecordsPath,
  recordsQuery,
  type DnsRecord,
} from "./records";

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
    recordColumns,
    [10, 30, 50, 100],
    "items",
    clearSelection,
  );
  const [{ type, policy, alias }, setFilters] = useState({
    type: "",
    policy: "",
    alias: "",
  });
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
        columnDefinitions={recordColumns}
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
                    <NavButton href={importRecordsPath(zoneId)}>
                      Import zone file
                    </NavButton>
                    <ButtonDropdown
                      items={[
                        {
                          id: "json",
                          text: "JSON",
                          href: `/api/hosted-zones/${encodeURIComponent(zoneId)}/export?format=json`,
                        },
                        {
                          id: "bind",
                          text: "BIND",
                          href: `/api/hosted-zones/${encodeURIComponent(zoneId)}/export?format=bind`,
                        },
                      ]}
                    >
                      Export zone
                    </ButtonDropdown>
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
          <RecordFilters
            disabled={query.isPending}
            propertyFilter={{
              ...list.propertyFilterProps,
              onChange: (event) => {
                clearSelection();
                list.propertyFilterProps.onChange(event);
              },
            }}
            type={type}
            policy={policy}
            alias={alias}
            onChange={(field, value) => {
              clearSelection();
              setFilters((previous) => ({ ...previous, [field]: value }));
              list.actions.setCurrentPage(1);
            }}
          />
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
