export function getMsUntilNextDay() {
  const time_now = Date.now();
  const time_tomorrow_midnight = new Date().setHours(24, 0, 0, 0);

  return time_tomorrow_midnight - time_now;
}
