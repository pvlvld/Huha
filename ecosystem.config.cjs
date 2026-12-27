// pm2 config, used by `bun run start`.
module.exports = {
    apps: [
        {
            name: "huha",
            // Runs bun itself: pm2 7 loads `interpreter: "bun"` scripts through require().
            cwd: __dirname,
            script: "bun",
            interpreter: "none",
            args: "--env-file=.env src/main.ts",
            env: { NODE_ENV: "production" },
            // One process only: two would poll Telegram with the same token.
            instances: 1,
            exec_mode: "fork",
            log_date_format: "MM-DD HH:mm:ss",
            kill_timeout: 30000,
        },
    ],
};
