const MessageStats = createMessageStats();

function createMessageStats() {
    let messages = 0;
    let deleted_messages = 0;
    let today_midnight = getTodayMidnightUnixTime();

    return {
        countMessage: () => {
            messages++;
        },
        countDeletedMessage: () => {
            deleted_messages++;
        },
        addMessages: (amount: number) => {
            messages += amount;
        },
        addDeletedMessages: (amount: number) => {
            deleted_messages += amount;
        },
        getMessages: () => messages,
        getDeletedMessages: () => deleted_messages,
        secondsSinceMidnight: () => {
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
