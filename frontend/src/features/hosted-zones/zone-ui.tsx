"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ZoneUi = {
  selectedIds: readonly string[];
  setSelectedIds: (ids: readonly string[]) => void;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  recordIds: readonly string[];
  setRecordIds: (ids: readonly string[]) => void;
  editingRecord: boolean;
  setEditingRecord: (editing: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  notices: {
    id: string;
    content: string;
    resource: string;
    createdAt: number;
  }[];
  dismissNotice: (id: string) => void;
  addNotice: (notice: string, resource: string) => void;
};
const ZoneContext = createContext<ZoneUi | null>(null);

export function ZoneUiProvider({ children }: { children: ReactNode }) {
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [recordIds, setRecordIds] = useState<readonly string[]>([]);
  const [editingRecord, setEditingRecord] = useState(false);
  const [notices, setNotices] = useState<ZoneUi["notices"]>([]);
  const sequence = useRef(0);
  return (
    <ZoneContext.Provider
      value={{
        selectedIds,
        setSelectedIds,
        panelOpen,
        setPanelOpen,
        recordIds,
        setRecordIds,
        editingRecord,
        setEditingRecord,
        helpOpen,
        setHelpOpen,
        notices,
        addNotice(content, resource) {
          const createdAt = Date.now();
          const id = "change-" + sequence.current++;
          setNotices((previous) => [
            { id, content, resource, createdAt },
            ...previous,
          ]);
        },
        dismissNotice(id) {
          setNotices((previous) => previous.filter((item) => item.id !== id));
        },
      }}
    >
      {children}
    </ZoneContext.Provider>
  );
}

export function useZoneUi() {
  const ui = useContext(ZoneContext);
  if (!ui) throw new Error("Hosted zone UI requires the workspace console");
  return ui;
}
