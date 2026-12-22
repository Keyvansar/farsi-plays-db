#!/usr/bin/env node
/**
 * Generate static Persian narration clips for /guide using Gemini TTS (v1beta)
 * or rebuild public/audio/guide/manifest.json from existing AI or human recordings.
 *
 * Usage:
 *   npm run guide:audio                      # Generate missing clips with Gemini TTS
 *   npm run guide:audio -- --force           # Regenerate all 15 clips
 *   npm run guide:audio -- --voice=Charon    # Audition another voice (Kore, Charon, Zephyr, Puck, Fenrir)
 *   npm run guide:audio -- --step=search-query
 *   npm run guide:audio -- --format=wav      # Keep WAV instead of transcoding to MP3
 *   npm run guide:audio:manifest             # Scan folder (e.g. human recordings) & rebuild manifest.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SCRIPT_JSON_PATH = path.join(ROOT_DIR, 'src', 'data', 'guideNarrationScript.json');
const AUDIO_OUT_DIR = path.join(ROOT_DIR, 'public', 'audio', 'guide');
const MANIFEST_PATH = path.join(AUDIO_OUT_DIR, 'manifest.json');

const ALLOWED_VOICES = ['Kore', 'Charon', 'Zephyr', 'Puck', 'Fenrir'];
const AUDIO_EXT_PREFERENCE = ['.mp3', '.m4a', '.ogg', '.wav'];

function loadLocalEnv() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(ROOT_DIR, filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex <= 0) continue;
      const key = trimmed.slice(0, eqIndex).trim();
      let value = trimmed.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  }
}

function parseArgs(argv) {
  const options = {
    manifestOnly: false,
    force: false,
    voice: 'Kore',
    step: null,
    format: 'mp3',
  };

  for (const arg of argv) {
    if (arg === '--manifest-only') {
      options.manifestOnly = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg.startsWith('--voice=')) {
      options.voice = arg.slice('--voice='.length).trim();
    } else if (arg.startsWith('--step=')) {
      options.step = arg.slice('--step='.length).trim();
    } else if (arg.startsWith('--format=')) {
      const fmt = arg.slice('--format='.length).trim().toLowerCase();
      if (fmt === 'wav' || fmt === 'mp3') {
        options.format = fmt;
      }
    }
  }

  return options;
}

function hasBinary(name) {
  try {
    execFileSync(name, ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function readWavDurationMs(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return undefined;
    const byteRate = buf.readUInt32LE(28);
    if (!byteRate) return undefined;
    let offset = 12;
    while (offset + 8 <= buf.length) {
      const chunkId = buf.toString('ascii', offset, offset + 4);
      const chunkSize = buf.readUInt32LE(offset + 4);
      if (chunkId === 'data') {
        return Math.round((chunkSize / byteRate) * 1000);
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
  } catch {
    // Ignore parse errors
  }
  return undefined;
}

function probeDurationMs(filePath, canUseFfprobe) {
  if (filePath.endsWith('.wav')) {
    const wavDuration = readWavDurationMs(filePath);
    if (wavDuration) return wavDuration;
  }
  if (!canUseFfprobe) return undefined;
  try {
    const out = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { encoding: 'utf8' }
    ).trim();
    const seconds = Number(out);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.round(seconds * 1000);
    }
  } catch {
    // Ignore probe errors
  }
  return undefined;
}

function readExistingManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    return { version: 1, voice: null, generatedAt: null, steps: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  } catch {
    return { version: 1, voice: null, generatedAt: null, steps: {} };
  }
}

function rebuildManifestFromDisk(steps, voiceOverride, sourceOverride) {
  const canUseFfprobe = hasBinary('ffprobe');
  const existing = readExistingManifest();
  const manifestSteps = {};

  for (const step of steps) {
    let matchedExt = null;
    for (const ext of AUDIO_EXT_PREFERENCE) {
      const candidate = path.join(AUDIO_OUT_DIR, `${step.id}${ext}`);
      if (fs.existsSync(candidate)) {
        matchedExt = ext;
        break;
      }
    }

    if (!matchedExt) continue;

    const fullPath = path.join(AUDIO_OUT_DIR, `${step.id}${matchedExt}`);
    const measuredDurationMs = probeDurationMs(fullPath, canUseFfprobe);
    const prevEntry = existing.steps?.[step.id];

    manifestSteps[step.id] = {
      src: `/audio/guide/${step.id}${matchedExt}`,
      ...(measuredDurationMs
        ? { durationMs: measuredDurationMs }
        : prevEntry?.durationMs
          ? { durationMs: prevEntry.durationMs }
          : { durationMs: step.estimatedSeconds * 1000 }),
      source: sourceOverride ?? prevEntry?.source ?? 'human',
    };
  }

  const nextManifest = {
    version: 1,
    voice: voiceOverride !== undefined ? voiceOverride : existing.voice ?? null,
    generatedAt: new Date().toISOString(),
    steps: manifestSteps,
  };

  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(nextManifest, null, 2)}\n`, 'utf8');
  return nextManifest;
}

async function main() {
  loadLocalEnv();
  const options = parseArgs(process.argv.slice(2));
  const scriptData = JSON.parse(fs.readFileSync(SCRIPT_JSON_PATH, 'utf8'));
  const allSteps = scriptData.steps;

  fs.mkdirSync(AUDIO_OUT_DIR, { recursive: true });

  if (options.manifestOnly) {
    const manifest = rebuildManifestFromDisk(allSteps, undefined, undefined);
    const count = Object.keys(manifest.steps).length;
    console.log(`Updated manifest.json with ${count}/${allSteps.length} audio clip(s).`);
    return;
  }

  if (!ALLOWED_VOICES.includes(options.voice)) {
    console.error(
      `Unsupported voice "${options.voice}". Choose one of: ${ALLOWED_VOICES.join(', ')}`
    );
    process.exit(1);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error(
      'Missing GEMINI_API_KEY. Set GEMINI_API_KEY in your shell or .env.local and re-run `npm run guide:audio`.'
    );
    console.error(
      'Tip: If you are using your own human voice recordings, drop them into public/audio/guide/ and run `npm run guide:audio:manifest`.'
    );
    process.exit(1);
  }

  const targetSteps = options.step
    ? allSteps.filter((s) => s.id === options.step)
    : allSteps;

  if (targetSteps.length === 0) {
    console.error(`No guide step matched "--step=${options.step}".`);
    process.exit(1);
  }

  const canUseFfmpeg = hasBinary('ffmpeg');
  const outputFormat = options.format === 'mp3' && canUseFfmpeg ? 'mp3' : 'wav';
  if (options.format === 'mp3' && !canUseFfmpeg) {
    console.warn('ffmpeg not found — saving uncompressed .wav files directly.');
  }

  const { GoogleGenAI } = await import('@google/genai');
  // Audio TTS requires v1beta (SDK 3.0+ defaults to v1).
  const audioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let generatedCount = 0;

  for (const step of targetSteps) {
    const finalPath = path.join(AUDIO_OUT_DIR, `${step.id}.${outputFormat}`);
    if (!options.force && fs.existsSync(finalPath)) {
      console.log(`Skipping ${step.id} (already exists; pass --force to overwrite).`);
      continue;
    }

    console.log(`Generating Persian narration for ${step.id} (voice: ${options.voice})...`);

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: step.ttsText,
          annotations: [
            {
              type: 'speech_metadata',
              style: scriptData.defaultStyle,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: scriptData.language || 'fa-IR',
            voice: options.voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error(`No audio data returned by Gemini TTS for step "${step.id}".`);
    }

    // Unary Gemini 3.8 TTS returns a complete 24kHz mono 16-bit WAV file.
    const wavBuffer = Buffer.from(audio.data, 'base64');

    if (outputFormat === 'mp3') {
      const tmpWav = path.join(AUDIO_OUT_DIR, `${step.id}.tmp.wav`);
      fs.writeFileSync(tmpWav, wavBuffer);
      try {
        execFileSync(
          'ffmpeg',
          ['-y', '-i', tmpWav, '-codec:a', 'libmp3lame', '-b:a', '64k', '-ac', '1', finalPath],
          { stdio: 'ignore' }
        );
      } finally {
        if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
      }
      // Remove stale .wav if switching formats
      const staleWav = path.join(AUDIO_OUT_DIR, `${step.id}.wav`);
      if (fs.existsSync(staleWav)) fs.unlinkSync(staleWav);
    } else {
      fs.writeFileSync(finalPath, wavBuffer);
    }

    generatedCount += 1;
  }

  const manifest = rebuildManifestFromDisk(allSteps, options.voice, 'tts');
  console.log(
    `Done! Generated ${generatedCount} clip(s); manifest.json now indexes ${Object.keys(manifest.steps).length}/${allSteps.length} steps.`
  );
}

main().catch((err) => {
  console.error('Guide audio generation failed:', err?.message || err);
  process.exit(1);
});
