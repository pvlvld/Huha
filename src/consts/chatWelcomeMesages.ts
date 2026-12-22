type ChatWelcomeMessage = { [chat_id: number]: string };

// chat_id: message
export const CHAT_WELCOME_MESSAGES: ChatWelcomeMessage = {
  "-1234567890123": "Hello Username!", //example
  "-1001607378932": `Hello, %NAME%! Read <a href="https://t.me/node_not_exiting/3327">rules</a> and have fun!`, // TEST chat
  "-1001610224897": `Привіт, %NAME%! Ознайомся з %POLINA_RULES%.` // Поліна і Дрочілки
};
