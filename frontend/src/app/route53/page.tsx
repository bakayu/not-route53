import { ServiceStatus } from "./service-status";

export const metadata = { title: "Dashboard | Route 53" };

export default function Dashboard() {
  return <ServiceStatus />;
}
