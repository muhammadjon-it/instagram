import type { Metadata } from "next";
import { TagPage } from "@/features/search/TagPage";

type Props = { params: Promise<{ tag: string }> };

// Сафар ва сафар як ҳештеганд.
const readTag = async ({ params }: Props) =>
  decodeURIComponent((await params).tag)
    .normalize("NFC")
    .toLowerCase();

export const generateMetadata = async (props: Props): Promise<Metadata> => ({
  title: `#${await readTag(props)} • Instagram`,
});

export default async function Page(props: Props) {
  const tag = await readTag(props);
  return <TagPage key={tag} tag={tag} />;
}
