'use strict';

// Persistente Einstellungen (unveränderte Speicherschlüssel).
// Store the mutually exclusive menu state without overwriting other settings.
const readSettings = function readSettings() {
  try {
    const settings=JSON.parse(window.localStorage.getItem(SETTINGS_KEY));
    if (settings && typeof settings==='object' && !Array.isArray(settings)) return settings;
  } catch { /* Missing, invalid or blocked storage must not block navigation. */ }
  return {};
};
const restoreTab = function restoreTab() {
  const tab=readSettings().activeTab;
  return menuModes.includes(tab) ? tab : 'favorites';
};
const saveSettings = function saveSettings(patch) {
  try {
    window.localStorage.setItem(SETTINGS_KEY,JSON.stringify({...readSettings(),...patch}));
  } catch { /* The current session remains usable when storage is blocked. */ }
};
