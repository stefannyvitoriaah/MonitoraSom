import {
  listarAudiosComRotulos,
  montarUrlAudio,
  type AudioComRotulos,
} from "@/services/rotuloService";

export interface AudioRecord {
  id: string;
  nomeOriginal: string;
  descricao?: string | null;
  caminhoServidor: string;
  dataEnvio: string;
}

export interface UploadAudioResponse {
  message: string;
  audio: AudioRecord;
  iaAnalisada?: boolean;
}

export interface AudioResponse {
  message: string;
  audio: AudioRecord;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333";

export async function uploadAudio(file: File): Promise<UploadAudioResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/api/audios`, {
    method: "POST",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Falha no envio do arquivo "${file.name}".`);
  }

  return data as UploadAudioResponse;
}

export async function listarAudios(): Promise<AudioRecord[]> {
  const response = await fetch(`${API_URL}/api/audios`);

  const data = await response.json().catch(() => []);

  if (!response.ok) {
    throw new Error(data.error || "Erro ao buscar áudios.");
  }

  return data as AudioRecord[];
}

export async function renomearAudio(
  id: string,
  nomeOriginal: string
): Promise<AudioResponse> {
  const response = await fetch(`${API_URL}/api/audios/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      nomeOriginal,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Erro ao renomear áudio.");
  }

  return data as AudioResponse;
}

export async function excluirAudio(id: string): Promise<void> {
  const response = await fetch(`${API_URL}/api/audios/${id}`, {
    method: "DELETE",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Erro ao excluir áudio.");
  }
}

export type FormatoExportacao = "json" | "csv";

export interface ResumoExportacao {
  totalArquivos: number;
  totalRotulos: number;
  arquivosSemRotulos: number;
}

function dispararDownload(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = "none";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function higienizarNomeArquivo(nome: string): string {
  return nome.replace(/[\\/:*?"<>|]+/g, "_").trim() || "audio";
}

function montarNomeArquivoAudio(
  nomeOriginal: string,
  caminhoServidor: string
): string {
  const nome = higienizarNomeArquivo(nomeOriginal);
  const extensao = caminhoServidor.match(/\.[a-z0-9]+$/i)?.[0] ?? "";

  if (!extensao || nome.toLowerCase().endsWith(extensao.toLowerCase())) {
    return nome;
  }
  return `${nome}${extensao}`;
}

function dataParaNomeArquivo(data: Date): string {
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;
}

export async function baixarAudio(
  audio: Pick<AudioRecord, "nomeOriginal" | "caminhoServidor">
): Promise<void> {
  let response: Response;

  try {
    response = await fetch(montarUrlAudio(audio.caminhoServidor));
  } catch {
    throw new Error(
      `Não foi possível conectar ao servidor para baixar "${audio.nomeOriginal}".`
    );
  }

  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? `O arquivo "${audio.nomeOriginal}" não foi encontrado no servidor.`
        : `Falha ao baixar o arquivo "${audio.nomeOriginal}".`
    );
  }
  const blob = await response.blob();
  dispararDownload(
    blob,
    montarNomeArquivoAudio(audio.nomeOriginal, audio.caminhoServidor)
  );
}

export interface ResultadoDownloadLote {
  baixados: number;
  falhas: string[];
}

export async function baixarAudios(
  audios: Pick<AudioRecord, "nomeOriginal" | "caminhoServidor">[],
  onProgresso?: (concluidos: number, total: number) => void
): Promise<ResultadoDownloadLote> {
  const resultado: ResultadoDownloadLote = { baixados: 0, falhas: [] };

  for (let i = 0; i < audios.length; i++) {
    try {
      await baixarAudio(audios[i]);
      resultado.baixados++;
    } catch {
      resultado.falhas.push(audios[i].nomeOriginal);
    }
    onProgresso?.(i + 1, audios.length);

    if (i < audios.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 400));
    }
  }

  return resultado;
}

export async function buscarDadosExportacao(): Promise<AudioComRotulos[]> {
  const audios = await listarAudiosComRotulos();
  return audios.map((audio) => ({ ...audio, rotulos: audio.rotulos ?? [] }));
}

export function calcularResumoExportacao(
  audios: AudioComRotulos[]
): ResumoExportacao {
  return {
    totalArquivos: audios.length,
    totalRotulos: audios.reduce((total, a) => total + a.rotulos.length, 0),
    arquivosSemRotulos: audios.filter((a) => a.rotulos.length === 0).length,
  };
}

export function gerarJsonExportacao(audios: AudioComRotulos[]): string {
  const resumo = calcularResumoExportacao(audios);
  return JSON.stringify(
    {
      exportadoEm: new Date().toISOString(),
      resumo: {
        totalArquivos: resumo.totalArquivos,
        totalRotulos: resumo.totalRotulos,
      },
      audios: audios.map((audio) => ({
        id: audio.id,
        nomeOriginal: audio.nomeOriginal,
        descricao: audio.descricao ?? null,
        caminhoServidor: audio.caminhoServidor,
        dataEnvio: audio.dataEnvio,
        rotulos: audio.rotulos.map((rotulo) => ({
          id: rotulo.id,
          texto: rotulo.texto,
        })),
      })),
    },
    null,
    2
  );
}

function escaparCsv(valor: string): string {
  return /[",\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

export function gerarCsvExportacao(audios: AudioComRotulos[]): string {
  const linhas: string[][] = [
    ["audio_id", "nome_original", "descricao", "data_envio", "rotulo_id", "rotulo"],
  ];

  for (const audio of audios) {
    const base = [
      audio.id,
      audio.nomeOriginal,
      audio.descricao ?? "",
      audio.dataEnvio,
    ];

    if (audio.rotulos.length === 0) {
      linhas.push([...base, "", ""]);
      continue;
    }
    for (const rotulo of audio.rotulos) {
      linhas.push([...base, rotulo.id, rotulo.texto]);
    }
  }
  return (
    "\uFEFF" + linhas.map((l) => l.map(escaparCsv).join(",")).join("\r\n")
  );
}

export function exportarMetadados(
  formato: FormatoExportacao,
  audios: AudioComRotulos[]
): string {
  const nomeArquivo = `monitorasom-exportacao-${dataParaNomeArquivo(new Date())}.${formato}`;

  const blob =
    formato === "json"
      ? new Blob([gerarJsonExportacao(audios)], {
          type: "application/json;charset=utf-8",
        })
      : new Blob([gerarCsvExportacao(audios)], {
          type: "text/csv;charset=utf-8",
        });
  dispararDownload(blob, nomeArquivo);
  return nomeArquivo;
}