import type { Metadata } from "next";
import { PlacePage } from "@/features/search/PlacePage";

type Props = { params: Promise<{ name: string }> };

const readName = async ({ params }: Props) =>
  decodeURIComponent((await params).name);

export const generateMetadata = async (props: Props): Promise<Metadata> => ({
  title: `${await readName(props)} • Instagram`,
});

export default async function Page(props: Props) {
  const name = await readName(props);
  return <PlacePage key={name} name={name} />;
}
