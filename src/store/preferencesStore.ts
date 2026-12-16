import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface UserPreferences {
    emailNotifications: boolean;
    pushNotifications: boolean;
    autoplayTrailers: boolean;
    compactMode: boolean;
    largeText: boolean;
    reduceMotion: boolean;
}

interface PreferencesStore extends UserPreferences {
    setPreference: (key: keyof UserPreferences, value: boolean) => void;
}

export const usePreferencesStore = create<PreferencesStore>()(
    persist(
        (set) => ({
            emailNotifications: true,
            pushNotifications: false,
            autoplayTrailers: true,
            compactMode: false,
            largeText: false,
            reduceMotion: false,

            setPreference: (key, value) => set({ [key]: value }),
        }),
        { name: 'user-preferences-storage' },
    ),
);
