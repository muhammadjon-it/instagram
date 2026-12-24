import { notFound } from "next/navigation";
import { createKinds, type CreateKind } from "@/features/shell/createKinds";
import { NotReady } from "@/shared/ui/NotReady";

export default async function CreatePage({
  params,
}: {
  params: Promise<{ kind: string }>;
}) {
  const { kind } = await params;
  if (!createKinds.includes(kind as CreateKind)) notFound();
  return <NotReady backTo="/" />;
}
