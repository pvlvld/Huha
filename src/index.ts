import { bot } from './bot';

// TODO:
// Write good code!
// Use worker threads(?)
// Dockerize
// migrate to AWS
// DB: Mongo + Mongoose
// user settings for chats
// logging, tests(?)
// admin panel site
process.on('uncaughtException', function (err) {
  console.error(err);
  console.log('Node NOT Exiting...');
});

bot.start({
  drop_pending_updates: true,
  allowed_updates: [
    'message',
    'my_chat_member',
    'chat_member',
    'edited_message',
  ],
});
