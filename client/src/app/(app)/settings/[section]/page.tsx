import { notFound, redirect } from "next/navigation";
import { SettingsSection } from "@/features/settings/SettingsSection";
import { EDIT_PROFILE, isSection } from "@/features/settings/sections";

export default async function SettingsSectionPage({
  params,
}: PageProps<"/settings/[section]">) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  if (section === "edit-profile") redirect(EDIT_PROFILE);
  return <SettingsSection id={section} />;
}
