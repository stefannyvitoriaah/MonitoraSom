import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const REPO_ROOT = path.resolve(__dirname, "..", "..");
export const FRONTEND_URL = process.env.E2E_FRONTEND_URL || "http://localhost:3000";
export const BACKEND_URL = process.env.E2E_BACKEND_URL || "http://localhost:3333";
export const MICROSERVICE_URL = process.env.E2E_MICROSERVICE_URL || "http://localhost:8000";

/**
 * Gera um arquivo WAV PCM 16-bit mono válido (tom senoidal de 440Hz) sem dependências externas.
 */
export function criarAudioWavBuffer(duracaoSegundos = 1): Buffer {
  const sampleRate = 16000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = sampleRate * duracaoSegundos;
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const sample = Math.round(Math.sin(2 * Math.PI * 440 * t) * 0.35 * 32767);
    buffer.writeInt16LE(sample, 44 + i * 2);
  }

  return buffer;
}

export function criarArquivoWavTemporario(nome = "e2e-audio-teste.wav"): string {
  const destino = path.join(os.tmpdir(), `${Date.now()}-${nome}`);
  fs.writeFileSync(destino, criarAudioWavBuffer(1));
  return destino;
}

/**
 * Gera um vídeo MP4 curto e válido usando o FFmpeg instalado no container do microserviço
 * (ou o FFmpeg local, se disponível).
 */
export function criarVideoMp4Buffer(): Buffer {
  try {
    return execSync(
      'docker-compose exec -T microservice ffmpeg -y -loglevel error -f lavfi -i color=c=blue:s=160x120:d=1 -f lavfi -i sine=frequency=520:duration=1 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest -movflags frag_keyframe+empty_moov -f mp4 pipe:1',
      { cwd: REPO_ROOT, maxBuffer: 10 * 1024 * 1024 }
    );
  } catch {
    return execSync(
      'ffmpeg -y -loglevel error -f lavfi -i color=c=blue:s=160x120:d=1 -f lavfi -i sine=frequency=520:duration=1 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest -movflags frag_keyframe+empty_moov -f mp4 pipe:1',
      { maxBuffer: 10 * 1024 * 1024 }
    );
  }
}

export function removerArquivoSilencioso(caminho: string): void {
  if (caminho && fs.existsSync(caminho)) {
    fs.unlinkSync(caminho);
  }
}