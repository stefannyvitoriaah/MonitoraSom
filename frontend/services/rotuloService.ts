import type { AudioAtualizado } from "@/services/audioActionsService";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333";

export type TipoVocalizacao = "chamado" | "canto";
export type CertezaIdentificacao = "incerta" | "certa";
export type CompletudeRotulacao = "incompleto" | "completo";

export interface RegiaoEspectrograma {
  tempoInicio: number;
  tempoFim: number;
  freqMinHz: number;
  freqMaxHz: number;
}

export interface DadosRotulo {
  texto: string;
  tipo: TipoVocalizacao;
  certeza: CertezaIdentificacao;
  completo: CompletudeRotulacao;
  comentario: string;
}

export interface RotuloRegistro extends DadosRotulo {
  id: string;
  audioId: string;
  tempoInicio: number | null;
  tempoFim: number | null;
  freqMinHz: number | null;
  freqMaxHz: number | null;
}

export type RotuloComRegiao = RotuloRegistro & RegiaoEspectrograma;

function formatarTempo(segundos: number): string {
  const m = Math.floor(segundos / 60);
  return `${m}:${(segundos - m * 60).toFixed(1).padStart(4, "0")}`;
}

export function formatarRegiao(r: RegiaoEspectrograma): string {
  return `${formatarTempo(r.tempoInicio)} – ${formatarTempo(r.tempoFim)} · ${(
    r.freqMinHz / 1000
  ).toFixed(1)} – ${(r.freqMaxHz / 1000).toFixed(1)} kHz`;
}

export function temRegiao(r: RotuloRegistro): r is RotuloComRegiao {
  return (
    r.tempoInicio !== null &&
    r.tempoFim !== null &&
    r.freqMinHz !== null &&
    r.freqMaxHz !== null
  );
}

async function lerJson(response: Response) {
  return response.json().catch(() => ({}));
}

export function montarUrlAudio(caminhoServidor: string): string {
  return `${API_URL}/${caminhoServidor.replace(/^\/+/, "")}`;
}

export interface AudioComRotulos extends AudioAtualizado {
  rotulos: RotuloRegistro[];
}

export async function listarAudiosComRotulos(): Promise<AudioComRotulos[]> {
  const response = await fetch(`${API_URL}/api/audios`);
  const data = await lerJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Falha ao carregar os áudios.");
  }
  return data as AudioComRotulos[];
}

export async function listarRotulos(audioId: string): Promise<RotuloRegistro[]> {
  const response = await fetch(`${API_URL}/api/audios/${audioId}/rotulos`);
  const data = await lerJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Falha ao carregar os rótulos.");
  }
  return data as RotuloRegistro[];
}

export async function criarRotulo(
  audioId: string,
  dados: DadosRotulo,
  regiao?: RegiaoEspectrograma
): Promise<RotuloRegistro> {
  const response = await fetch(`${API_URL}/api/audios/${audioId}/rotulos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...dados, ...regiao }),
  });
  const data = await lerJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Falha ao criar o rótulo.");
  }
  return data.rotulo as RotuloRegistro;
}

export async function atualizarRotulo(
  id: string,
  dados: DadosRotulo
): Promise<RotuloRegistro> {
  const response = await fetch(`${API_URL}/api/rotulos/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados),
  });
  const data = await lerJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Falha ao atualizar o rótulo.");
  }
  return data.rotulo as RotuloRegistro;
}

export async function excluirRotulo(id: string): Promise<void> {
  const response = await fetch(`${API_URL}/api/rotulos/${id}`, {
    method: "DELETE",
  });
  const data = await lerJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Falha ao excluir o rótulo.");
  }
}