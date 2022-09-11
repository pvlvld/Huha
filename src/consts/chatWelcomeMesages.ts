type ChatWelcomeMessage = { [chat_id: number]: string };

// chat_id: message
export const CHAT_WELCOME_MESSAGES: ChatWelcomeMessage = {
  '-1234567890123': 'Hello Username!', //example
  '-1001607378932': `Hello, %USERNAME%\! Read [rules](https://t.me/node_not_exiting/3327) and have fun!`, // TEST chat
  '-1001610224897': `Привіт, %USERNAME%\! Ознайомся з [правилами чату](https://t.me/c/1610224897/177061).`, // Поліна і Дрочілки
};
