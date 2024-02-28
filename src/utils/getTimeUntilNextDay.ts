const getTimeUntilNextDay = {
  time_now: Date.now(),
  time_tomorrow_midnight: new Date().setHours(24, 0, 0, 0),

  milliseconds: () =>
    getTimeUntilNextDay.time_tomorrow_midnight - getTimeUntilNextDay.time_now,

  seconds: () =>
    Math.round(
      getTimeUntilNextDay.time_tomorrow_midnight - getTimeUntilNextDay.time_now,
    ) / 1000,
};

export default getTimeUntilNextDay;
