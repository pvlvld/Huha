import type * as Settings from '../types/settings';

export const STATUS_EMOJI = ['🔴', '🟢'];
export const STATUS_UK = ['Вимкнено', 'Увімкнено'];

const getSettingsStatus = {
  emoji: (
    settings: Settings.ChatSettings,
    setting: Settings.ChatSettingsKeys
  ) => {
    return settings[setting] ? STATUS_EMOJI[1] : STATUS_EMOJI[0];
  },
  text: (
    settings: Settings.ChatSettings,
    setting: Settings.ChatSettingsKeys
  ) => {
    return settings[setting] ? STATUS_UK[1] : STATUS_UK[0];
  },
};

export default getSettingsStatus;
