import { DEFAULT_CHAT_SETTINGS } from '../consts/defaultChatSettings';
import * as cache from '../utils/cache';
import { Group } from '@prisma/client';
import * as group from '../db/group';
import { getChatAdmins } from './getChatAdmins';
import * as Settings from '../types/settings';
import { Chat, ChatFromGetChat } from '@grammyjs/types';
import { bot } from '../bot';
import { GroupInput } from '../types/db';

export async function getChatSettings(
  chat_id: number
): Promise<Settings.ChatSettings> {
  const DEFAULT_CHAT_SETTINGS_COPY = {
    ...(DEFAULT_CHAT_SETTINGS as Settings.ChatSettings),
  };

  let settings: Partial<Settings.ChatSettings> | undefined | 'default';

  //Cache
  settings = cache.getSetings(chat_id);
  if (settings === 'default') return DEFAULT_CHAT_SETTINGS_COPY;
  if (settings) {
    return {
      ...DEFAULT_CHAT_SETTINGS_COPY,
      ...settings,
    };
  }

  //BD
  if (!settings)
    settings = jsonParseSettings((await group.get(chat_id))?.settings);
  if (settings) {
    cache.setSettings(chat_id, settings);
    return {
      ...DEFAULT_CHAT_SETTINGS_COPY,
      ...settings,
    };
  }
  if (!settings) {
    cache.setSettings(chat_id, 'default');
    //add DB
  }
  return DEFAULT_CHAT_SETTINGS_COPY;
}

export async function getChatSettingsParam(
  chat_id: number,
  param: Settings.ChatSettingsKeys
): Promise<string | boolean | number> {
  return (await getChatSettings(chat_id))[param];
}

export async function setChatSettings(
  chat: Omit<GroupInput, 'settings'>,
  settings: Partial<Settings.ChatSettings>
) {
  const nonDefaultSettings = removeDefaultChatSettingsKeys(settings);
  cache.setSettings(chat.id, nonDefaultSettings);
  dbUpsertGroup(chat, nonDefaultSettings);
}

async function dbUpsertGroup(
  chat: Omit<GroupInput, 'settings'>,
  settings: Partial<Settings.ChatSettings>
): Promise<Group | null> {
  const existingGroup = await group.get(chat.id);

  // Update the existing group
  if (existingGroup) {
    return await group.update(
      { id: chat.id, settings: JSON.stringify(settings), name: chat.name },
      await getChatAdmins(chat.id)
    );

    // Create a new group
  } else {
    return await group.createGroupWithAdminsMany(
      { id: chat.id, settings: JSON.stringify(settings), name: chat.name },
      await getChatAdmins(chat.id)
    );
  }
}

export async function updateChatSettingsParam(
  chat_id: number,
  new_param: Partial<Settings.ChatSettings>
) {
  const new_settings = {
    ...(await getChatSettings(chat_id)),
    ...new_param,
  };
  setChatSettings(formatChat(await bot.api.getChat(chat_id)), new_settings);
}

export async function toggleSetting(
  chat_id: number,
  param: Settings.ChatSettingsOnlyBooleanKeys
): Promise<boolean> {
  const settings = await getChatSettings(chat_id);
  settings[param] = !settings[param];
  setChatSettings(formatChat(await bot.api.getChat(chat_id)), settings);
  return settings[param];
}

function validateGroupSettings(
  input: Partial<Settings.ChatSettingsUnknownValue>
): boolean {
  const allowedKeys = Object.keys(DEFAULT_CHAT_SETTINGS);

  if (Object.keys(input).length === 0) {
    return false;
  }

  for (const key in input) {
    if (!allowedKeys.includes(key)) {
      return false;
    }

    const valueType = typeof input[key as keyof Settings.ChatSettings];
    const expectedType =
      typeof DEFAULT_CHAT_SETTINGS[key as keyof Settings.ChatSettings];

    if (valueType !== expectedType) {
      return false;
    }
  }

  return true;
}

function jsonParseSettings(
  json_string: string | undefined
): Partial<Settings.ChatSettings> | undefined {
  if (!json_string) return undefined;
  try {
    const json = JSON.parse(json_string);
    if (validateGroupSettings(json)) return json;
  } catch (e) {}
  return undefined;
}

export function formatChat(
  chat: ChatFromGetChat | Chat
): Omit<GroupInput, 'settings'> {
  return {
    id: chat.id,
    name: `${'title' in chat ? chat.title : '-'}`,
  };
}

export async function formatChatWithUniqueSettings(
  chat: ChatFromGetChat | Chat
): Promise<GroupInput> {
  return {
    id: chat.id,
    name: `${'title' in chat ? chat.title : '-'}`,
    settings: JSON.stringify(
      removeDefaultChatSettingsKeys(await getChatSettings(chat.id))
    ),
  };
}

function removeDefaultChatSettingsKeys(
  settings: Partial<Settings.ChatSettings>
): Partial<Settings.ChatSettings> {
  const nonDefaultSettings: Partial<Settings.ChatSettings> = {};

  for (const [key, value] of Object.entries(settings)) {
    if (value !== DEFAULT_CHAT_SETTINGS[key as keyof Settings.ChatSettings]) {
      //@ts-expect-error
      nonDefaultSettings[key as keyof Settings.ChatSettings] = value;
    }
  }

  return nonDefaultSettings;
}

export function isBooleanKey(
  param: string
): param is Settings.ChatSettingsOnlyBooleanKeys {
  return (
    param in DEFAULT_CHAT_SETTINGS &&
    //@ts-expect-error
    typeof DEFAULT_CHAT_SETTINGS[param] === 'boolean'
  );
}

// // // @Lamemed
// updateChatSettingsParam(-1001000000504, {
//   ignore_bel_letters: true,
//   ignore_ua_letters: true,
// });

// // // чатик Кіпріана
// updateChatSettingsParam(-1001603051049, {
//   ignore_bel_letters: true,
//   ignore_ua_letters: true,
//   ru_letters: false,
//   ru_pattern: false,
// });

// // // @young_and_b
// updateChatSettingsParam(-1001610224897, {
//   ru_vocabulary: true,
// });

// Test
// updateChatSettingsParam(-1001607378932, {
//   ru_vocabulary: true,
// });

// // // Huha comments
// updateChatSettingsParam(-1001000000506, {
//   ru_vocabulary: true,
// });

// // // @Daffmox
// updateChatSettingsParam(-1001000000505, {
//   ignore_bel_letters: true,
//   ignore_ua_letters: true,
// });
