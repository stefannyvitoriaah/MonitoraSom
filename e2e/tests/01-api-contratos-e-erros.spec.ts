import { expect, test } from "@playwright/test";
import {
  BACKEND_URL,
  MICROSERVICE_URL,
  criarAudioWavBuffer,
  criarVideoMp4Buffer,
} from "../helpers/fixtures";

const ID_INEXISTENTE = "00000000-0000-0000-0000-000000000000";

test.describe("1. Integração Backend + FastAPI + PostgreSQL e Cenários de Erro", () => {
  test("serviços Backend (Node.js) e Microserviço (FastAPI) estão online", async ({
    request,
  }) => {
    const resBackend = await request.get(`${BACKEND_URL}/`);
    expect(resBackend.status()).toBe(200);
    const bodyBackend = await resBackend.json();
    expect(bodyBackend.message).toContain("MonitoraSom");

    const resMicro = await request.get(`${MICROSERVICE_URL}/health`);
    expect(resMicro.status()).toBe(200);
    expect(await resMicro.json()).toEqual({ status: "healthy" });
  });

  test("conversão real de vídeo MP4 para MP3 no FastAPI (/api/converter)", async ({
    request,
  }) => {
    const videoBuffer = criarVideoMp4Buffer();
    expect(videoBuffer.byteLength).toBeGreaterThan(1000);

    const res = await request.post(`${MICROSERVICE_URL}/api/converter`, {
      multipart: {
        arquivo: {
          name: "e2e-video-teste.mp4",
          mimeType: "video/mp4",
          buffer: videoBuffer,
        },
      },
    });

    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("audio/mpeg");
    const mp3Buffer = await res.body();
    expect(mp3Buffer.byteLength).toBeGreaterThan(500);
  });

  test("cenários de erro: formato inválido (415), vídeo corrompido (422) e upload sem arquivo (400)", async ({
    request,
  }) => {
    // 1. Formato não suportado no FastAPI
    const resFormatoInvalido = await request.post(`${MICROSERVICE_URL}/api/converter`, {
      multipart: {
        arquivo: {
          name: "documento.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("conteudo invalido que nao e video"),
        },
      },
    });
    expect(resFormatoInvalido.status()).toBe(415);

    // 2. Extensão MP4 porém conteúdo corrompido
    const resCorrompido = await request.post(`${MICROSERVICE_URL}/api/converter`, {
      multipart: {
        arquivo: {
          name: "corrompido.mp4",
          mimeType: "video/mp4",
          buffer: Buffer.from("bytes corrompidos nao decodificaveis"),
        },
      },
    });
    expect(resCorrompido.status()).toBe(422);

    // 3. Upload no backend sem enviar o campo "file"
    const resSemArquivo = await request.post(`${BACKEND_URL}/api/audios`);
    expect(resSemArquivo.status()).toBe(400);
  });

  test("cenários de erro: IDs inexistentes retornam 404 em áudios e rótulos", async ({
    request,
  }) => {
    expect((await request.get(`${BACKEND_URL}/api/audios/${ID_INEXISTENTE}`)).status()).toBe(404);

    expect(
      (
        await request.put(`${BACKEND_URL}/api/audios/${ID_INEXISTENTE}`, {
          data: { nomeOriginal: "Inexistente" },
        })
      ).status()
    ).toBe(404);

    expect((await request.delete(`${BACKEND_URL}/api/audios/${ID_INEXISTENTE}`)).status()).toBe(
      404
    );

    expect(
      (await request.get(`${BACKEND_URL}/api/audios/${ID_INEXISTENTE}/rotulos`)).status()
    ).toBe(404);

    expect(
      (
        await request.put(`${BACKEND_URL}/api/rotulos/${ID_INEXISTENTE}`, {
          data: { texto: "Nao existe" },
        })
      ).status()
    ).toBe(404);

    expect((await request.delete(`${BACKEND_URL}/api/rotulos/${ID_INEXISTENTE}`)).status()).toBe(
      404
    );
  });

  test("ciclo completo API: upload -> persistência -> CRUD de rótulos (com caixinha) -> exclusão em cascata", async ({
    request,
  }) => {
    let audioId = "";
    let caminhoServidor = "";

    try {
      // 1. Upload de áudio (com nomeOriginal definido para validar persistência determinística)
      const resUpload = await request.post(`${BACKEND_URL}/api/audios`, {
        multipart: {
          nomeOriginal: "E2E API Audio Cascata",
          file: {
            name: "e2e-api-cascata.wav",
            mimeType: "audio/wav",
            buffer: criarAudioWavBuffer(1),
          },
        },
      });
      expect(resUpload.status()).toBe(201);
      const uploadBody = await resUpload.json();
      audioId = uploadBody.audio.id;
      caminhoServidor = uploadBody.audio.caminhoServidor;

      // Confirma arquivo acessível via /uploads
      const resArquivo = await request.get(`${BACKEND_URL}/${caminhoServidor}`);
      expect(resArquivo.status()).toBe(200);

      // 2. Valida erro 400 ao tentar criar rótulo com região inválida (inicio >= fim)
      const resRegiaoInvalida = await request.post(
        `${BACKEND_URL}/api/audios/${audioId}/rotulos`,
        {
          data: {
            texto: "Regiao Invalida",
            tempoInicio: 5,
            tempoFim: 2,
            freqMinHz: 1000,
            freqMaxHz: 3000,
          },
        }
      );
      expect(resRegiaoInvalida.status()).toBe(400);

      // 3. Criar rótulo com marcação no espectrograma
      const resCriarRotulo = await request.post(
        `${BACKEND_URL}/api/audios/${audioId}/rotulos`,
        {
          data: {
            texto: "Bem-te-vi E2E",
            tipo: "canto",
            certeza: "certa",
            completo: "completo",
            comentario: "Registro automatizado",
            tempoInicio: 0.1,
            tempoFim: 0.8,
            freqMinHz: 1200,
            freqMaxHz: 4800,
          },
        }
      );
      expect(resCriarRotulo.status()).toBe(201);
      const { rotulo } = await resCriarRotulo.json();
      expect(rotulo.texto).toBe("Bem-te-vi E2E");
      expect(rotulo.tempoInicio).toBe(0.1);

      // 4. Editar rótulo (PUT /api/rotulos/:id)
      const resEditarRotulo = await request.put(
        `${BACKEND_URL}/api/rotulos/${rotulo.id}`,
        {
          data: {
            texto: "Bem-te-vi Editado E2E",
            certeza: "incerta",
          },
        }
      );
      expect(resEditarRotulo.status()).toBe(200);
      const editado = (await resEditarRotulo.json()).rotulo;
      expect(editado.texto).toBe("Bem-te-vi Editado E2E");
      expect(editado.certeza).toBe("incerta");

      // 5. Criar um segundo rótulo para validar exclusão em cascata
      const resRotulo2 = await request.post(
        `${BACKEND_URL}/api/audios/${audioId}/rotulos`,
        {
          data: { texto: "Segundo Rotulo Cascata" },
        }
      );
      expect(resRotulo2.status()).toBe(201);
      const rotulo2Id = (await resRotulo2.json()).rotulo.id;

      // 6. Excluir o primeiro rótulo individualmente (áudio continua existindo)
      expect((await request.delete(`${BACKEND_URL}/api/rotulos/${rotulo.id}`)).status()).toBe(200);
      expect((await request.get(`${BACKEND_URL}/api/audios/${audioId}`)).status()).toBe(200);

      // 7. Excluir o áudio e confirmar cascata no PostgreSQL + remoção do arquivo físico
      expect((await request.delete(`${BACKEND_URL}/api/audios/${audioId}`)).status()).toBe(200);
      expect((await request.get(`${BACKEND_URL}/api/audios/${audioId}`)).status()).toBe(404);
      expect((await request.delete(`${BACKEND_URL}/api/rotulos/${rotulo2Id}`)).status()).toBe(404);
      expect((await request.get(`${BACKEND_URL}/${caminhoServidor}`)).status()).toBe(404);

      audioId = "";
    } finally {
      if (audioId) {
        await request.delete(`${BACKEND_URL}/api/audios/${audioId}`).catch(() => {});
      }
    }
  });
});