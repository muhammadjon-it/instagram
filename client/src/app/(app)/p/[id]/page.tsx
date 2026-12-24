import { PostPage } from "@/features/posts/PostPage";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PostPage key={id} id={decodeURIComponent(id)} />;
}
