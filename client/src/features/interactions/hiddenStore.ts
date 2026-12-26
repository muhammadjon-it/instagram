import { create } from "zustand";

// Постҳои ҳозир пинҳоншуда: дар ҷояшон «Баргардонидан» меистад, баъди навсозӣ сервер онҳоро намедиҳад.
export const useHidden = create<Record<string, boolean>>(() => ({}));

export const setHidden = (id: string, hidden: boolean) =>
  useHidden.setState({ [id]: hidden });

// Ҳисобҳое, ки ҳозир аз тавсия гирифта шуданд (Don't suggest): нашрҳояшон аз рӯйхати кушода низ мераванд.
export const useRefused = create<Record<string, boolean>>(() => ({}));

export const setRefused = (accountId: string, refused: boolean) =>
  useRefused.setState({ [accountId]: refused });
