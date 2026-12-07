import { validateNow } from "./noaa.js";
import type { NightWindow } from "./types.js";

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatUtcIcs(date: Date): string {
  validateNow(date);
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function sanitizeIcsUid(uid: string): string {
  return uid
    .replace(/[\r\n]+/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

export function buildFinalThirdIcs(cityName: string, window: NightWindow, uid: string): string {
  const dtStamp = formatUtcIcs(window.maghribUtc);
  const dtStart = formatUtcIcs(window.finalThirdStartUtc);
  const dtEnd = formatUtcIcs(window.fajrUtc);

  const safeCity = escapeIcsText(cityName);
  const safeUid = sanitizeIcsUid(uid);

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//The Final Third//Thuluth Solar Math//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${safeUid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:The Final Third — ${safeCity}`,
    `DESCRIPTION:Last Third of the Night watch window for ${safeCity}.`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT15M",
    `DESCRIPTION:The Final Third begins in 15 minutes (${safeCity}).`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}
