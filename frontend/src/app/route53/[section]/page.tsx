import { notFound } from "next/navigation";
import { UnavailableSection } from "../unavailable-section";
import { sections } from "../sections";

export const dynamicParams = false;

export function generateStaticParams() {
  return sections.map(({ slug }) => ({ section: slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/route53/[section]">) {
  const { section } = await params;
  const entry = sections.find(({ slug }) => slug === section);
  return entry ? { title: `${entry.label} | Route 53` } : {};
}

export default async function SectionPage({
  params,
}: PageProps<"/route53/[section]">) {
  const { section } = await params;
  const entry = sections.find(({ slug }) => slug === section);
  if (!entry) {
    notFound();
  }

  return <UnavailableSection title={entry.label} />;
}
