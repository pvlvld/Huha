const MessageStats = createMessageStats();

function createMessageStats() {
    let messages = 0;
    let deleted_messages = 0;
    let today_midnight = getTodayMidnightUnixTime();

    return {
        count_msg: () => {
            messages++;
        },
        count_del_msg: () => {
            deleted_messages++;
        },
        add_msg: (amount: number) => {
            messages += amount;
        },
        add_del_msg: (amount: number) => {
            deleted_messages += amount;
        },
        get_msg: () => messages,
        get_del_msg: () => deleted_messages,
        seconds_since_midnight: () => {
            return (Date.now() - today_midnight) / 1000 || 0;
        },
        reset: () => {
            messages = 0;
            deleted_messages = 0;
            today_midnight = getTodayMidnightUnixTime();
        },
    };
}

function getTodayMidnightUnixTime() {
    return new Date().setHours(0, 0, 0, 0);
}

export default MessageStats;
