"use client";

import Flashbar, {
  type FlashbarProps,
} from "@cloudscape-design/components/flashbar";

export function ConsoleFlashbar({ items }: Pick<FlashbarProps, "items">) {
  return (
    <Flashbar
      items={items}
      stackItems
      i18nStrings={{
        ariaLabel: "Notifications",
        notificationBarAriaLabel: "View all notifications",
        notificationBarText: "Notifications",
        errorIconAriaLabel: "Error",
        infoIconAriaLabel: "Information",
        inProgressIconAriaLabel: "In progress",
        successIconAriaLabel: "Success",
        warningIconAriaLabel: "Warning",
      }}
    />
  );
}
