import Modal from "@cloudscape-design/components/modal";
import { applyMode, Mode } from "@cloudscape-design/global-styles";
import { useLayoutEffect, useEffect, useState } from "react";
import { readPreference, savePreference } from "@/lib/preferences";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { applyConsoleTheme } from "./console-theme";

const preference = "console-theme";

export function useConsoleSettings() {
  const [dark, setDark] = useState(() => readPreference(preference) === "dark");
  const [open, setOpen] = useState(false);
  const { helpOpen, setHelpOpen, panelOpen, setPanelOpen } = useZoneUi();

  useLayoutEffect(() => {
    const reset = applyConsoleTheme(dark);
    document.body.dataset.consoleTheme = dark ? "dark" : "light";
    applyMode(dark ? Mode.Dark : Mode.Light);
    return () => {
      reset();
      applyMode(null);
      delete document.body.dataset.consoleTheme;
    };
  }, [dark]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        Array.from(
          document.querySelectorAll<HTMLElement>(
            '[aria-modal="true"], [role="menu"]',
          ),
        ).some((element) => element.getClientRects().length > 0) ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest(
              'input, textarea, select, [role="textbox"], [role="combobox"], [role="listbox"]',
            )))
      )
        return;
      if (event.altKey) {
        if (event.shiftKey || event.key.toLowerCase() !== "s") return;
        const search = document.querySelector<HTMLInputElement>(
          '#console-header input[aria-label="Search Route 53"]',
        );
        if (!search || search.getClientRects().length === 0) return;
        search.focus();
      } else if (event.key === "?") {
        setOpen(true);
      } else if (event.key === "/" && !event.shiftKey) {
        const filter = document.querySelector<HTMLInputElement>(
          'input[aria-label^="Filter "]:enabled',
        );
        if (!filter) return;
        filter.focus();
      } else if (event.key === "Escape" && helpOpen) {
        setHelpOpen(false);
      } else if (event.key === "Escape" && panelOpen) {
        setPanelOpen(false);
      } else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [helpOpen, panelOpen, setHelpOpen, setPanelOpen]);

  return {
    dark,
    toggleTheme() {
      savePreference(preference, dark ? "light" : "dark");
      setDark(!dark);
    },
    showShortcuts: () => setOpen(true),
    dialog: (
      <Modal
        visible={open}
        header="Keyboard shortcuts"
        closeAriaLabel="Close shortcuts"
        onDismiss={() => setOpen(false)}
      >
        <p>
          <kbd>Alt+S</kbd> Focus global search
        </p>
        <p>
          <kbd>/</kbd> Focus the table filter
        </p>
        <p>
          <kbd>?</kbd> Show keyboard shortcuts
        </p>
        <p>
          <kbd>Escape</kbd> Close a dialog, help, or the details panel
        </p>
      </Modal>
    ),
  };
}
