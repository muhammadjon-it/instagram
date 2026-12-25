import type { Metadata } from "next";
import { StoryPage } from "@/features/stories/StoryPage";

type Props = { params: Promise<{ username: string; id: string }> };

const readParams = async ({ params }: Props) => {
  const { username, id } = await params;
  return {
    username: decodeURIComponent(username).toLowerCase(),
    id: decodeURIComponent(id),
  };
};

export const generateMetadata = async (props: Props): Promise<Metadata> => ({
  title: `Story • @${(await readParams(props)).username}`,
});

export default async function Page(props: Props) {
  return <StoryPage {...await readParams(props)} />;
}
