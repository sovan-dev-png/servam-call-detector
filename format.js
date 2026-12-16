// Usage: node format.js <result.json>
// Writes <name>.conversation.txt (time order) and <name>.by_speaker.txt (grouped per speaker) next to the JSON.
import fs from "node:fs";
import path from "node:path";

const jsonPath = process.argv[2];
if (!jsonPath) {
  console.error("Usage: node format.js <result.json>");
  process.exit(1);
}

const result = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const entries = result.diarized_transcript?.entries ?? [];
if (!entries.length) {
  console.error("No diarized entries in this file.");
  process.exit(1);
}

const ts = (s) => {
  const t = Math.floor(s);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return [h, m, sec].map((n) => String(n).padStart(2, "0")).join(":");
};
const line = (e) => `[${ts(e.start_time_seconds)} - ${ts(e.end_time_seconds)}]`;
const base = jsonPath.replace(/\.json$/, "");
const header = `Language: ${result.language_code}\nSegments: ${entries.length}\n`;

// 1. Conversation view
const conv = entries.map((e) => `${line(e)} Speaker ${e.speaker_id}:\n${e.transcript.trim()}\n`);
fs.writeFileSync(`${base}.conversation.txt`, `${header}\n${conv.join("\n")}`, "utf8");

// 2. Per-speaker view
const bySpeaker = {};
for (const e of entries) (bySpeaker[e.speaker_id] ??= []).push(e);
let out = header;
for (const id of Object.keys(bySpeaker).sort()) {
  const list = bySpeaker[id];
  const secs = list.reduce((a, e) => a + e.end_time_seconds - e.start_time_seconds, 0);
  out += `\n${"=".repeat(60)}\nSpeaker ${id}  (${list.length} segments, ~${Math.round(secs / 60)} min of speech)\n${"=".repeat(60)}\n\n`;
  out += list.map((e) => `${line(e)}\n${e.transcript.trim()}\n`).join("\n");
}
fs.writeFileSync(`${base}.by_speaker.txt`, out, "utf8");

// 3. Clean view: drop short fragments that sit inside another speaker's segment (crosstalk/echo),
//    then merge consecutive segments from the same speaker.
const overlaps = (a, b) => a.start_time_seconds < b.end_time_seconds && b.start_time_seconds < a.end_time_seconds;
const kept = entries.filter((e) => {
  const dur = e.end_time_seconds - e.start_time_seconds;
  if (dur > 2.5) return true;
  return !entries.some((o) => o !== e && o.speaker_id !== e.speaker_id &&
    o.end_time_seconds - o.start_time_seconds > 5 && overlaps(e, o));
});
const merged = [];
for (const e of kept) {
  const last = merged.at(-1);
  if (last && last.speaker_id === e.speaker_id) {
    last.end_time_seconds = Math.max(last.end_time_seconds, e.end_time_seconds);
    last.transcript += " " + e.transcript.trim();
  } else merged.push({ ...e, transcript: e.transcript.trim() });
}
const clean = merged.map((e) => `${line(e)} Speaker ${e.speaker_id}:\n${e.transcript.replace(/\s*\n\s*/g, " ")}\n`);
fs.writeFileSync(`${base}.clean.txt`,
  `Language: ${result.language_code}\nTurns: ${merged.length} (removed ${entries.length - kept.length} echo fragments)\n\n${clean.join("\n")}`, "utf8");

console.log(`Wrote:\n  ${path.resolve(base)}.conversation.txt\n  ${path.resolve(base)}.by_speaker.txt\n  ${path.resolve(base)}.clean.txt`);
