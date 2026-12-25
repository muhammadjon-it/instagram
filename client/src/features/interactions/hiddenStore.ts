import { create } from "zustand";

// Постҳои ҳозир пинҳоншуда: дар ҷояшон «Баргардонидан» меистад, баъди навсозӣ сервер онҳоро намедиҳад.
export const useHidden = create<Record<string, boolean>>(() => ({}));

export const setHidden = (id: string, hidden: boolean) =>
  useHidden.setState({ [id]: hidden });
