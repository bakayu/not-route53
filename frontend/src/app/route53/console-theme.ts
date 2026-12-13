import { applyTheme } from "@cloudscape-design/components/theming";

export function applyConsoleTheme(dark: boolean) {
  const accent = dark ? "#89aaff" : "#315eff";
  const canvas = dark ? "#11100f" : "#f9f9f9";
  const divider = dark ? "#35322e" : "#e4e1dd";
  const bodyFont = '"Amazon Ember", "Open Sans", sans-serif';
  const headingFont =
    '"Amazon Ember Display", "Amazon Ember", "Arial Narrow", Arial, sans-serif';
  const bodyText = dark ? "#c6c1bb" : "#211f1c";
  const secondaryText = dark ? "#bbb6ad" : "#69645c";
  const interactiveText = dark ? "#d2cdc6" : "#504b44";
  const disabledText = "#968f85";
  const controlBorder = dark ? "#817b72" : disabledText;
  const primaryButton = dark ? "#ebe8e4" : "#26231f";
  const darkHeading = "#f5f2ed";
  const darkPrimaryText = "#191714";
  const darkContainer = "#191715";
  const disabledControl = "#38322b";
  const overlaySelected = "#373029";
  const overlay = "#211e1a";
  const overlayBorder = "#665e54";
  const overlays = {
    colorBackgroundPopover: overlay,
    colorTextBodyDefault: bodyText,
    colorTextBodySecondary: secondaryText,
    colorTextDropdownItemDefault: interactiveText,
    colorBorderPopover: overlayBorder,
    colorBackgroundDropdownItemDefault: overlay,
    colorBackgroundDropdownItemHover: "#312c26",
    colorBackgroundDropdownItemSelected: overlaySelected,
    colorBorderDropdownContainer: overlayBorder,
  };
  const disabledButtons = {
    colorBackgroundButtonNormalDisabled: "#1b1917",
    colorTextButtonNormalDisabled: disabledText,
    colorBorderButtonNormalDisabled: "#433e38",
  };
  const theme = applyTheme({
    theme: {
      contexts: dark
        ? {
            header: { tokens: disabledButtons },
          }
        : undefined,
      tokens: {
        borderRadiusButton: "4px",
        borderRadiusInput: "4px",
        borderRadiusContainer: "2px",
        fontFamilyBase: bodyFont,
        fontFamilyHeading: headingFont,
        fontFamilyDisplay: headingFont,
        fontSizeBodyM: "13px",
        fontSizeBodyS: "11px",
        fontSizeTabs: "13px",
        fontSizeHeadingS: "14px",
        fontSizeExpandableHeading: "14px",
        sizeSideNavigationItemHeight: "30px",
        fontWeightBreadcrumbCurrent: "400",
        colorTextBodyDefault: bodyText,
        colorTextHeadingDefault: dark ? darkHeading : darkPrimaryText,
        colorTextBodySecondary: secondaryText,
        colorTextInteractiveDefault: interactiveText,
        colorTextSideNavigationItemDefault: bodyText,
        colorTextBreadcrumbCurrent: dark ? "#e9e6e3" : "#211f1c",
        colorTextBreadcrumbIcon: controlBorder,
        colorTextAccent: accent,
        colorItemSelected: accent,
        colorTextSideNavigationItemActive: accent,
        colorTextLinkInfoDefault: accent,
        colorBackgroundControlChecked: accent,
        colorBorderItemSelected: accent,
        colorBackgroundItemSelected: dark ? "#302b24" : "#f5f7ff",
        colorBackgroundLayoutToggleSelectedDefault: dark
          ? "#4364ba"
          : "#5b7fff",
        colorBackgroundLayoutPanel: canvas,
        colorBackgroundLayoutPanelContent: canvas,
        colorBackgroundLayoutToolbar: canvas,
        colorBorderLayout: divider,
        colorBorderLayoutSideNavigation: divider,
        colorBorderDividerDefault: divider,
        colorBorderDividerSecondary: dark ? "#322f2c" : "#efedea",
        colorBorderContainerTop: divider,
        colorBorderInputDefault: controlBorder,
        colorBorderControlDefault: controlBorder,
        borderRadiusTiles: "4px",
        spaceButtonHorizontal: "12px",
        borderWidthButton: "1px",
        colorBorderButtonNormalDefault: controlBorder,
        colorTextButtonNormalDefault: primaryButton,
        colorBackgroundButtonPrimaryDefault: primaryButton,
        colorBackgroundButtonPrimaryHover: dark ? "#ffffff" : "#3b4347",
        colorBackgroundButtonPrimaryActive: dark ? "#d7d4cf" : "#171b1d",
        colorBackgroundLayoutMain: canvas,
        ...(dark && {
          ...disabledButtons,
          colorForegroundControlDefault: canvas,
          colorForegroundControlDisabled: disabledText,
          colorBackgroundToggleDefault: overlayBorder,
          colorBackgroundControlDefault: canvas,
          colorBackgroundInputDisabled: overlay,
          colorBackgroundButtonPrimaryDisabled: disabledControl,
          colorBackgroundButtonNormalActive: overlaySelected,
          colorBackgroundCellShaded: "#23201d",
          colorBackgroundContainerContent: darkContainer,
          colorBackgroundContainerHeader: darkContainer,
          colorBackgroundInputDefault: canvas,
          colorBackgroundButtonNormalDefault: "#23211e",
          colorBackgroundButtonNormalHover: "#312e29",
          colorTextButtonNormalHover: darkHeading,
          colorBorderButtonNormalHover: "#bcb5ad",
          colorBackgroundTilesDisabled: overlay,
          colorBackgroundControlDisabled: disabledControl,
          colorTextButtonPrimaryDefault: darkPrimaryText,
          colorTextButtonPrimaryHover: darkPrimaryText,
          colorTextButtonPrimaryActive: darkPrimaryText,
        }),
      },
    },
  });
  // Cloudscape portals apply a fresh mode scope outside the console tree.
  const portals = dark
    ? applyTheme({
        selector: 'body[data-console-theme="dark"] .awsui-dark-mode',
        theme: { tokens: overlays },
      })
    : undefined;
  return () => {
    portals?.reset();
    theme.reset();
  };
}
