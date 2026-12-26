import { create } from "zustand";

// Равзанаи «Паёми нав» аз ду ҷо кушода мешавад: рӯйхат ва саҳифаи холӣ.
export const useNewMessage = create<{ open: boolean }>(() => ({ open: false }));
export const openNewMessage = () => useNewMessage.setState({ open: true });
export const closeNewMessage = () => useNewMessage.setState({ open: false });
