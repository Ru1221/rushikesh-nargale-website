/* The server runs on world time; the people reading the admin are in India. */
const zone = "Asia/Kolkata";

export const timeIST = (value: string | number | Date) => new Date(value).toLocaleString("en-IN", { timeZone: zone, dateStyle: "medium", timeStyle: "short" });
export const dateIST = (value: string | number | Date) => new Date(value).toLocaleDateString("en-IN", { timeZone: zone, dateStyle: "medium" });
