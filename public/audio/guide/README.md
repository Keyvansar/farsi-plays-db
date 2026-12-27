# Guide Narration Audio Clips (`/audio/guide/`)

This directory holds the 15 static Persian narration clips synchronized with `/guide`, plus `manifest.json` which maps each step ID to its audio file.

## Option 1: Generate with Gemini TTS (Recommended Quick Start)

Set `GEMINI_API_KEY` in your shell or `.env.local` (never prefix with `VITE_`), then run:

```bash
npm run guide:audio
```

Useful flags:
- `--voice=Kore` (choices: `Kore`, `Charon`, `Zephyr`, `Puck`, `Fenrir`)
- `--step=details-compare` (regenerate a single step only)
- `--format=wav` (keep uncompressed WAV instead of MP3; defaults to MP3 when `ffmpeg` is installed)
- `--force` (overwrite existing clips)

## Option 2: Use Your Own Human Voiceover Recordings

Record one audio file (`.mp3`, `.m4a`, `.ogg`, or `.wav`) per step using these exact filenames:

1. `search-query`
2. `search-filters`
3. `search-export`
4. `details-card`
5. `details-book`
6. `details-compare`
7. `explore-person`
8. `explore-lists`
9. `explore-stats`
10. `library-shelf`
11. `library-profile`
12. `library-lending`
13. `contribute-phase1`
14. `contribute-phase2`
15. `contribute-phase3`

Drop any or all of them into `public/audio/guide/` and run:

```bash
npm run guide:audio:manifest
```

This scans the folder, measures clip durations, and updates `manifest.json` automatically without needing any API key.

## Provenance, Licensing & External CDN Hosting

- **Committed clips:** The 15 tracked `.mp3` clips in this directory were generated via `scripts/generate-guide-audio.mjs` (Gemini TTS) for open-source distribution with this repository.
- **Third-party voiceover/TTS replacements:** Do not commit third-party synthetic voice recordings (such as local ElevenLabs scratch exports) without verifying commercial and MIT-repository redistribution rights first.
- **External audio CDN (`VITE_GUIDE_AUDIO_BASE_URL`):** If guide narration clips are hosted on an external HTTPS CDN instead of `public/audio/guide/`, set `VITE_GUIDE_AUDIO_BASE_URL` at build time so `vite.config.js` automatically pins that origin in the Netlify `_headers` `media-src` and `connect-src` CSP directives.
