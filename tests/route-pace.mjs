// Keep this separate from production timers. Record only complete input
// routes, after the test has confirmed arrival in the following chapter.
export function recordPace(level, players, seconds) {
  if (process.env.DA_ROUTE_TIMES === '1') console.log('DA_ROUTE', level, players, seconds)
}
