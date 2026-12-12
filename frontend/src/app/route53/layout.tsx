import { ConsoleAccess } from "./console-access";

export default function ConsoleLayout({ children }: LayoutProps<"/route53">) {
  return <ConsoleAccess>{children}</ConsoleAccess>;
}
