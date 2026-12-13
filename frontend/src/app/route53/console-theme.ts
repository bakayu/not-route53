import { applyTheme } from "@cloudscape-design/components/theming";

export function applyConsoleTheme() {
  const accent = "#315eff";
  const canvas = "#f9f9f9";
  const divider = "#e4e1dd";
  const bodyFont = '"Amazon Ember", "Open Sans", sans-serif';
  const headingFont =
    '"Amazon Ember Display", "Amazon Ember", "Arial Narrow", Arial, sans-serif';
  const theme = applyTheme({
    theme: {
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
        colorTextBodyDefault: "#211f1c",
        colorTextHeadingDefault: "#191714",
        colorTextBodySecondary: "#69645c",
        colorTextInteractiveDefault: "#504b44",
        colorTextSideNavigationItemDefault: "#211f1c",
        colorTextBreadcrumbCurrent: "#211f1c",
        colorTextBreadcrumbIcon: "#968f85",
        colorTextAccent: accent,
        colorItemSelected: accent,
        colorTextSideNavigationItemActive: accent,
        colorTextLinkInfoDefault: accent,
        colorBackgroundControlChecked: accent,
        colorBorderItemSelected: accent,
        colorBackgroundItemSelected: "#f5f7ff",
        colorBackgroundLayoutToggleSelectedDefault: "#5b7fff",
        colorBackgroundLayoutPanel: canvas,
        colorBackgroundLayoutPanelContent: canvas,
        colorBackgroundLayoutToolbar: canvas,
        colorBorderLayout: divider,
        colorBorderLayoutSideNavigation: divider,
        colorBorderDividerDefault: divider,
        colorBorderDividerSecondary: "#efedea",
        colorBorderContainerTop: divider,
        colorBorderInputDefault: "#968f85",
        colorBorderControlDefault: "#968f85",
        borderRadiusTiles: "4px",
        spaceButtonHorizontal: "12px",
        borderWidthButton: "1px",
        colorBorderButtonNormalDefault: "#968f85",
        colorTextButtonNormalDefault: "#26231f",
        colorBackgroundButtonPrimaryDefault: "#26231f",
        colorBackgroundButtonPrimaryHover: "#3b4347",
        colorBackgroundButtonPrimaryActive: "#171b1d",
        colorBackgroundLayoutMain: canvas,
      },
    },
  });
  return () => theme.reset();
}
