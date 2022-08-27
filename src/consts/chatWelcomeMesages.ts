type ChatWelcomeMessage = { [chat_id: number]: string };

// chat_id: message
export const CHAT_WELCOME_MESSAGES: ChatWelcomeMessage = {
  '-1234567890123': 'Hello Username!', //example
  '-1001607378932': `Hello, %USERNAME%\! Read rules and have fun!`,
};
