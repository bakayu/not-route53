export const consoleHome = { href: "/route53", label: "Dashboard" };

export const sections = [
  { slug: "healthchecks", label: "Health checks", group: "Monitoring" },
  { slug: "trafficpolicies", label: "Traffic policies", group: "Routing" },
  { slug: "resolver", label: "Resolver", group: "Routing" },
  { slug: "profiles", label: "Profiles", group: "Configuration" },
] as const;
