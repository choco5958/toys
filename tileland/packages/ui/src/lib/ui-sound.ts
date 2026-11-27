import { createContext, useContext } from 'react';

export type UiSoundName = 'click' | 'dialogOpen' | 'dialogClose';

export const UiSoundContext = createContext<(name: UiSoundName) => void>(() => undefined);

export function useUiSound(): (name: UiSoundName) => void {
  return useContext(UiSoundContext);
}
