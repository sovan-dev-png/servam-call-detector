# testing_doc

Transcribes audio recordings with speaker labels (diarization) using the Sarvam AI speech-to-text API, then formats the result into readable text files.

## Points to note

### 1. Using the Sarvam API key

- The scripts need a Sarvam AI API key. Get one from the Sarvam AI dashboard: https://dashboard.sarvam.ai
- Put the key in a file named `.env` in the project root (next to `transcribe.js`):

  ```
  SARVAM_API_KEY=your_key_here
  ```

- `transcribe.js` loads `.env` on its own with Node's built-in `process.loadEnvFile`, so you don't need the `dotenv` package or an exported shell variable. This needs Node.js 20.12 or newer.
- If the key is missing, the script stops with `SARVAM_API_KEY is missing from .env`.
- **Never commit the key.** `.env` is listed in `.gitignore`. Don't paste the key into code, README files, issues or chat messages.
- If the key leaks, revoke it in the Sarvam dashboard and create a new one.
- Every transcription job uses your Sarvam account credits, so check your usage before you send long recordings.

### 2. Purpose: collecting transcripts for analysis

- This project's main job is to turn recordings, such as meetings and calls, into transcripts and keep them for later analysis.
- `transcribe.js` gets a transcript with speaker labels and timestamps. Each run saves the raw JSON in its own `output/<job-id>/` folder, so transcripts from earlier runs are kept.
- `format.js` turns that JSON into text files that are easy to read and analyze:
  - the conversation in time order
  - each speaker's lines and total speaking time
  - a cleaned version with echo fragments removed
- You can use these files to review who said what, compare how much each person spoke, or pass the text to other tools for summaries and analysis.

## Setup

```bash
npm install
```

Then create `.env` as described above.

## Usage

### Transcribe a recording

```bash
node transcribe.js <audio-file> [numSpeakers] [languageCode]
```

Example:

```bash
node transcribe.js audio/meeting_recording.mp3 2 en-IN
```

- `numSpeakers` (optional): how many people speak. It helps the speaker labels.
- `languageCode` (optional): for example `en-IN` or `hi-IN`. The default, `unknown`, detects the language automatically.

The script uses the `saaras:v4` model in batch job mode. It saves the raw JSON result to `output/<job-id>/` and prints the transcript.

### Format the result

```bash
node format.js output/<job-id>/<file>.json
```

This writes three files next to the JSON:

| File | Contents |
|------|----------|
| `*.conversation.txt` | Every segment in time order, with its speaker |
| `*.by_speaker.txt` | Segments grouped by speaker, with each speaker's total speaking time |
| `*.clean.txt` | Short echo or crosstalk fragments removed, and back-to-back turns by the same speaker merged |

## Project layout

```
audio/          input recordings
output/         job results (git-ignored)
transcribe.js   sends audio to Sarvam AI and downloads the result
format.js       turns the result JSON into readable text files
.env            your API key (git-ignored, create it yourself)
```
