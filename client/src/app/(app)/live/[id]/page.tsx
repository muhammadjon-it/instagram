import { LivePage } from "@/features/live/LivePage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <LivePage key={id} id={id} />;
}
