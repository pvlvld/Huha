const getTimeUntilNextDay = {
  milliseconds: () => new Date().setHours(24, 0, 0, 0) - Date.now(),

  seconds: () => Math.round(getTimeUntilNextDay.milliseconds()) / 1000
};

export default getTimeUntilNextDay;
