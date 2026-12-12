"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type ZoneUi = {
  selectedIds: readonly string[];
  setSelectedIds: (ids: readonly string[]) => void;
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  notice: string;
  setNotice: (notice: string) => void;
};
const ZoneContext = createContext<ZoneUi | null>(null);

export function ZoneUiProvider({ children }: { children: ReactNode }) {
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [notice, setNotice] = useState("");
  return (
    <ZoneContext.Provider
      value={{
        selectedIds,
        setSelectedIds,
        panelOpen,
        setPanelOpen,
        notice,
        setNotice,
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
