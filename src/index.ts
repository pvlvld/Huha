import { bot } from './helpers/bot';

// TODO:
// - Do use Cluster! (and write good code)
process.on('uncaughtException', function (err) {
  console.error(err);
  console.log('Node NOT Exiting...');
});

bot.start({ drop_pending_updates: true });
