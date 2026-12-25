import type { ReactNode } from "react";
import { DirectLayout } from "@/features/direct/DirectLayout";

export default function Layout({ children }: { children: ReactNode }) {
  return <DirectLayout>{children}</DirectLayout>;
}
