const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

/** Describes how long ago something happened, switching to a date after a week. */
export function describeAge(timestamp: number, now: number, locale?: string): string {
    const age = now - timestamp;
    if (age < MINUTE) return "just now";
    if (age >= WEEK) {
        return new Date(timestamp).toLocaleDateString(locale, { dateStyle: "medium" });
    }
    const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
    if (age < HOUR) return format.format(-Math.floor(age / MINUTE), "minute");
    if (age < DAY) return format.format(-Math.floor(age / HOUR), "hour");
    return format.format(-Math.floor(age / DAY), "day");
}
