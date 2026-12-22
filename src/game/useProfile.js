import { useSyncExternalStore } from 'react';
import { getProfile, subscribe } from '../data/progress.js';

/** 進行の記録(解放・実績)を読む。記録が変わると、画面が更新される */
export const useProfile = () => useSyncExternalStore(subscribe, getProfile);
