import { PostInsights } from "@/features/business/PostInsights";

export default async function Page({
  params,
}: PageProps<"/business/posts/[id]">) {
  return <PostInsights id={(await params).id} />;
}
