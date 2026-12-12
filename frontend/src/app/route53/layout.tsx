import { ConsoleShell } from "./console-shell";

export default function ConsoleLayout({ children }: LayoutProps<"/route53">) {
  return <ConsoleShell>{children}</ConsoleShell>;
}
