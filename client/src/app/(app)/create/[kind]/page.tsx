import { notFound } from "next/navigation";
import { OpenCreate } from "@/features/posts/create/OpenCreate";
import { createKinds, type CreateKind } from "@/features/shell/createKinds";
import { OpenComposer } from "@/features/stories/OpenComposer";
import { NotReady } from "@/shared/ui/NotReady";

export default async function CreatePage({
  params,
}: {
  params: Promise<{ kind: string }>;
}) {
  const { kind } = await params;
  if (!createKinds.includes(kind as CreateKind)) notFound();
  if (kind === "post") return <OpenCreate />;
  if (kind === "story") return <OpenComposer />;
  return <NotReady backTo="/" />;
}
