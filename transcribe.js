// Usage: node transcribe.js <audio-file> [numSpeakers] [languageCode]
import { SarvamAIClient } from "sarvamai";
import fs from "node:fs";
import path from "node:path";

process.loadEnvFile(new URL(".env", import.meta.url)); // reads SARVAM_API_KEY from .env next to this script
if (!process.env.SARVAM_API_KEY) {
  console.error("SARVAM_API_KEY is missing from .env");
  process.exit(1);
}

const [audioPath, numSpeakers, languageCode = "unknown"] = process.argv.slice(2);
if (!audioPath) {
  console.error("Usage: node transcribe.js <audio-file> [numSpeakers] [languageCode]");
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });

const job = await client.speechToTextJob.createJob({
  model: "saaras:v4",
  mode: "transcribe",
  languageCode, // "unknown" = auto-detect
  withDiarization: true,
  ...(numSpeakers && { numSpeakers: Number(numSpeakers) }),
});
console.log(`Job ${job.jobId} created, uploading ${audioPath}...`);

await job.uploadFiles([path.resolve(audioPath)]);
await job.start();
console.log("Processing...");
await job.waitUntilComplete();

const { successful, failed } = await job.getFileResults();
for (const f of failed) console.error(`Failed: ${f.file_name}: ${f.error_message}`);
if (!successful.length) process.exit(1);

const outDir = path.resolve("output", job.jobId);
await job.downloadOutputs(outDir);

for (const file of fs.readdirSync(outDir).filter((f) => f.endsWith(".json"))) {
  const result = JSON.parse(fs.readFileSync(path.join(outDir, file), "utf8"));
  const entries = result.diarized_transcript?.entries ?? [];
  console.log(`\nLanguage: ${result.language_code}\n`);
  if (!entries.length) console.log(result.transcript);
  for (const e of entries) {
    const t = `${e.start_time_seconds.toFixed(1)}s-${e.end_time_seconds.toFixed(1)}s`;
    console.log(`[${t}] Speaker ${e.speaker_id}: ${e.transcript}`);
  }
  console.log(`\nRaw JSON: ${path.join(outDir, file)}`);
}
