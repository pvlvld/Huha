import { DEFAULT_CHAT_SETTINGS } from '../consts/defaultChatSettings';
import { ChatSettings } from '../consts/types';
import Cache from '../utils/cache';

// const isChatSettingsType = (toBeDetermined: any): toBeDetermined is ChatSettings => true;

type ExcludeNonBooleanProperties<T> = Pick<
  T,
  {
    [K in keyof T]: T[K] extends boolean ? K : never;
  }[keyof T]
>;

export async function getChatSettings(chat_id: number): Promise<ChatSettings> {
  let settings: ChatSettings | undefined | 'default';

  settings = Cache.get(`${chat_id}_settings`);
  if (settings === 'default') return DEFAULT_CHAT_SETTINGS;
  // DB part
  // if (!settings) settings = db.get()
  // if (isChatSettingsType(settings)) {
  //   Cache.set(`${chat_id}_settings`, settings, 0);
  //   return settings;
  // }
  if (settings === undefined) {
    Cache.set(`${chat_id}_settings`, 'default', 0);
    return DEFAULT_CHAT_SETTINGS;
  }
  return settings;
}

export async function getChatSettingsParam(
  chat_id: number,
  param: keyof typeof DEFAULT_CHAT_SETTINGS
): Promise<string | boolean> {
  return (await getChatSettings(chat_id))[param];
}

export async function setChatSettings(chat_id: number, settings: ChatSettings) {
  Cache.set(`${chat_id}_settings`, settings, 0);
}

export async function updateChatSettingsParam(
  chat_id: number,
  new_param: Partial<ChatSettings>
) {
  Cache.set(
    `${chat_id}_settings`,
    {
      ...(await getChatSettings(chat_id)),
      ...new_param,
    },
    0
  );
}

export async function toggleSetting(
  chat_id: number,
  param: keyof ExcludeNonBooleanProperties<ChatSettings>
): Promise<boolean> {
  const settings = await getChatSettings(chat_id);
  settings[param] = !settings[param];
  setChatSettings(chat_id, settings);
  return settings[param];
}

// @Lamemed
updateChatSettingsParam(-1001000000504, {
  ignore_bel_letters: true,
  ignore_ua_letters: true,
});

// чатик Кіпріана
updateChatSettingsParam(-1001603051049, {
  ignore_bel_letters: true,
  ignore_ua_letters: true,
  ru_letters: false,
  ru_pattern: false,
});

// @young_and_b
updateChatSettingsParam(-1001610224897, {
  ru_vocabulary: true,
});

// Test
updateChatSettingsParam(-1001607378932, {
  ru_vocabulary: true,
});

// Huha comments
updateChatSettingsParam(-1001000000506, {
  ru_vocabulary: true,
});

// @Daffmox
updateChatSettingsParam(-1001000000505, {
  ignore_bel_letters: true,
  ignore_ua_letters: true,
});

// for tests
updateChatSettingsParam(-1001000000507, {
  ru_vocabulary: true,
});
