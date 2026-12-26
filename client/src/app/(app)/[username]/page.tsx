import type { Metadata } from "next";
import { ProfileScreen } from "@/features/profile/ProfileScreen";

type Props = { params: Promise<{ username: string }> };

// Ali ва ali як ҳисобанд.
const readName = async ({ params }: Props) =>
  decodeURIComponent((await params).username).toLowerCase();

export const generateMetadata = async (props: Props): Promise<Metadata> => ({
  title: `@${await readName(props)} • Instagram`,
});

export default async function ProfilePage(props: Props) {
  const username = await readName(props);
  return <ProfileScreen key={username} username={username} />;
}
