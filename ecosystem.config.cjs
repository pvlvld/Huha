// pm2 config, used by `bun run start`.
module.exports = {
    apps: [
        {
            name: "huha",
            script: "src/index.ts",
            interpreter: "bun",
            interpreter_args: "--env-file=.env",
            env: { NODE_ENV: "production" },
            // One process only: two would poll Telegram with the same token.
            instances: 1,
            exec_mode: "fork",
            log_date_format: "MM-DD HH:mm:ss",
            kill_timeout: 30000,
        },
    ],
};
