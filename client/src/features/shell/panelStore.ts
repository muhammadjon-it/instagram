import { create } from "zustand";

// Панели паҳлуии кушода. Баъди гузариш ба саҳифаи дигар AppShell онро мепӯшад.
export const usePanel = create<{
  notifications: boolean;
  setNotifications: (open: boolean) => void;
}>((set) => ({
  notifications: false,
  setNotifications: (notifications) => set({ notifications }),
}));
