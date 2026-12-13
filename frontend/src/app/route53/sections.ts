export const consoleHome = { href: "/route53", label: "Dashboard" };

export const sections = [
  { slug: "healthchecks", label: "Health checks", group: "" },
  { slug: "profiles", label: "Profiles", group: "" },
  {
    slug: "global-resolver",
    label: "Global resolvers",
    group: "Global Resolver",
  },
  {
    slug: "shared-dns-views",
    label: "Shared DNS views",
    group: "Global Resolver",
  },
  { slug: "resolver", label: "VPCs", group: "VPC Resolver" },
  {
    slug: "inbound-endpoints",
    label: "Inbound endpoints",
    group: "VPC Resolver",
  },
  {
    slug: "outbound-endpoints",
    label: "Outbound endpoints",
    group: "VPC Resolver",
  },
  { slug: "rules", label: "Rules", group: "VPC Resolver" },
  { slug: "query-logging", label: "Query logging", group: "VPC Resolver" },
  { slug: "outposts", label: "Outposts", group: "VPC Resolver" },
  { slug: "domains", label: "Registered domains", group: "Domains" },
  { slug: "requests", label: "Requests", group: "Domains" },
  {
    slug: "cidr-collections",
    label: "CIDR collections",
    group: "IP-based routing",
  },
  { slug: "trafficpolicies", label: "Traffic policies", group: "Traffic flow" },
  { slug: "policy-records", label: "Policy records", group: "Traffic flow" },
  { slug: "dns-firewall", label: "DNS Firewall", group: null },
  {
    slug: "application-recovery-controller",
    label: "Application Recovery Controller",
    group: null,
  },
] as const;
