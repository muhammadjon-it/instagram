import { notFound } from "next/navigation";
import { SettingsSection } from "@/features/settings/SettingsSection";
import { isSection } from "@/features/settings/sections";

export default async function SettingsSectionPage({
  params,
}: PageProps<"/settings/[section]">) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  return <SettingsSection id={section} />;
}
