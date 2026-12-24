import { PhoneMore } from "@/features/shell/MoreMenu";
import { NotReady } from "@/shared/ui/NotReady";

// Мундариҷаи профилро 003 месозад. PhoneMore дар телефон бояд бимонад: More танҳо аз ин ҷо кушода мешавад.
export default function ProfilePage() {
  return (
    <>
      <PhoneMore />
      <NotReady backTo="/" />
    </>
  );
}
