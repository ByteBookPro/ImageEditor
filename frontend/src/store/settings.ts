import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { SettingsState } from "../lib/types";

interface SettingsStore extends SettingsState {
  setSetting: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
  reset: () => void;
}

const DEFAULT_SETTINGS: SettingsState = {
  dataDir: "/data",
  defaultFormat: "PNG",
  defaultAspect: "square",
  customWidth: 1024,
  customHeight: 1024,
  guidance: 0.6,
  safety: "standard",
  concurrency: 2,
};

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setSetting: (key, value) =>
        set((state) => ({
          ...state,
          [key]: value,
        })),
      reset: () => set(() => ({ ...DEFAULT_SETTINGS })),
    }),
    {
      name: "image-studio-settings",
      partialize: (state) => ({
        dataDir: state.dataDir,
        defaultFormat: state.defaultFormat,
        defaultAspect: state.defaultAspect,
        customWidth: state.customWidth,
        customHeight: state.customHeight,
        guidance: state.guidance,
        safety: state.safety,
        concurrency: state.concurrency,
      }),
    }
  )
);

export const settingsDefaults = DEFAULT_SETTINGS;
