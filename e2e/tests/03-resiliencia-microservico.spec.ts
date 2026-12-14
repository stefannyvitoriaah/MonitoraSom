import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import {
  BACKEND_URL,
  MICROSERVICE_URL,
  REPO_ROOT,
  criarAudioWavBuffer,
} from "../helpers/fixtures";

async function aguardarMicroservicoOnline(timeoutMs = 30_000): Promise<void> {
  const inicio = Date.now();
  while (Date.now() - inicio < timeoutMs) {
    try {
      const res = await fetch(`${MICROSERVICE_URL}/health`);
      if (res.ok) return;
    } catch {
      // Ainda inicializando
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Microserviço FastAPI não voltou a responder em /health.");
}

test.describe("3. Resiliência com Microserviço FastAPI Indisponível", () => {
  test("upload mantém fallback seguro (201) e análise sob demanda retorna erro controlado (502)", async ({
    request,
  }) => {
    let audioId = "";

    // Derruba temporariamente apenas o container do microserviço
    execSync("docker-compose stop microservice", { cwd: REPO_ROOT, stdio: "pipe" });

    try {
      // 1. Upload não deve ser bloqueado mesmo com o FastAPI fora do ar
      const resUpload = await request.post(`${BACKEND_URL}/api/audios`, {
        multipart: {
          file: {
            name: "fallback-microservico-offline.wav",
            mimeType: "audio/wav",
            buffer: criarAudioWavBuffer(1),
          },
        },
      });

      expect(resUpload.status()).toBe(201);
      const bodyUpload = await resUpload.json();
      audioId = bodyUpload.audio.id;
      expect(bodyUpload.iaAnalisada).toBe(false);
      expect(bodyUpload.audio.nomeOriginal).toBe("fallback-microservico-offline.wav");

      // 2. Tentar acionar análise de IA diretamente retorna 502 controlado (sem derrubar o backend)
      const resAnalise = await request.post(
        `${BACKEND_URL}/api/audios/${audioId}/analisar`
      );
      expect(resAnalise.status()).toBe(502);
      const bodyErro = await resAnalise.json();
      expect(bodyErro.error).toBeTruthy();

      // 3. Backend permanece saudável e respondendo normalmente
      const resHealth = await request.get(`${BACKEND_URL}/`);
      expect(resHealth.status()).toBe(200);
    } finally {
      // Limpa o áudio de teste e sempre religa o microserviço
      if (audioId) {
        await request.delete(`${BACKEND_URL}/api/audios/${audioId}`).catch(() => {});
      }
      execSync("docker-compose start microservice", { cwd: REPO_ROOT, stdio: "pipe" });
      await aguardarMicroservicoOnline();
    }
  });
});