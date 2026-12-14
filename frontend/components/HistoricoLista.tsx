"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSoundSystem } from "@/contexts/SoundContext";
import { useFeedback } from "@/contexts/FeedbackContext";
import { mensagemDeErro } from "@/lib/erros";
import { abrirSeletorDeAudios } from "@/components/addaudio";
import {
  GlassBadge,
  GlassButton,
  GlassEmptyState,
  GlassSkeleton,
  GlassView,
} from "@/components/expo-glass-effect";
import {
  analisarAudioComIA,
  editarAudio,
  excluirAudio,
} from "@/services/audioActionsService";
import {
  baixarAudio,
  baixarAudios,
  buscarDadosExportacao,
  calcularResumoExportacao,
  exportarMetadados,
  type FormatoExportacao,
} from "@/services/audioService";
import {
  listarAudiosComRotulos,
  type AudioComRotulos,
} from "@/services/rotuloService";

const MAX_ROTULOS_VISIVEIS = 3;

const GRID_COLUNAS =
  "md:grid md:grid-cols-[minmax(0,2.2fr)_140px_minmax(0,2fr)_auto] md:items-center md:gap-4";

function formatarData(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "—";
  const dia = data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const hora = data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${dia}, ${hora}`;
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function IconeMusica({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
      />
    </svg>
  );
}

function IconeDownload({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
      />
    </svg>
  );
}

function IconeIA({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z"
      />
    </svg>
  );
}

function Spinner({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

function IconeRelogio({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function IconeBusca({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
    </svg>
  );
}

function ChipsRotulos({ rotulos }: { rotulos: AudioComRotulos["rotulos"] }) {
  if (rotulos.length === 0) {
    return (
      <GlassBadge tone="neutral" className="font-medium text-slate-600">
        Sem rótulos
      </GlassBadge>
    );
  }

  const visiveis = rotulos.slice(0, MAX_ROTULOS_VISIVEIS);
  const restantes = rotulos.length - visiveis.length;

  return (
    <ul className="flex flex-wrap items-center gap-1.5 m-0 p-0 list-none">
      {visiveis.map((rotulo) => (
        <li key={rotulo.id} className="max-w-full min-w-0">
          <GlassBadge tone="indigo" title={rotulo.texto} className="max-w-[11rem]">
            {rotulo.texto}
          </GlassBadge>
        </li>
      ))}
      {restantes > 0 && (
        <li>
          <GlassBadge
            tone="cyan"
            title={rotulos
              .slice(MAX_ROTULOS_VISIVEIS)
              .map((r) => r.texto)
              .join(", ")}
            aria-label={`Mais ${restantes} ${restantes === 1 ? "rótulo" : "rótulos"}`}
          >
            +{restantes}
          </GlassBadge>
        </li>
      )}
    </ul>
  );
}

function SkeletonLinhas({ quantidade = 4 }: { quantidade?: number }) {
  return (
    <ul aria-hidden="true" className="m-0 p-0 list-none divide-y divide-slate-200/60">
      {Array.from({ length: quantidade }, (_, i) => (
        <li key={i} className={`flex flex-col gap-3 px-5 py-4 ${GRID_COLUNAS}`}>
          <div className="flex items-center gap-3 min-w-0">
            <GlassSkeleton className="h-4 w-4 shrink-0 rounded" />
            <GlassSkeleton className="h-8 w-8 shrink-0 rounded-lg" />
            <GlassSkeleton className="h-3.5 w-3/5" />
          </div>
          <GlassSkeleton className="h-3 w-28" />
          <div className="flex gap-1.5">
            <GlassSkeleton className="h-5 w-16 rounded-full" />
            <GlassSkeleton className="h-5 w-12 rounded-full" />
          </div>
          <div className="flex gap-1.5 md:justify-end">
            <GlassSkeleton className="h-8 w-20 rounded-xl" />
            <GlassSkeleton className="h-8 w-8 rounded-xl" />
            <GlassSkeleton className="h-8 w-8 rounded-xl" />
            <GlassSkeleton className="h-8 w-8 rounded-xl" />
          </div>
        </li>
      ))}
    </ul>
  );
}

interface HistoricoListaProps {
  onTotalChange?: (total: number) => void;
}

export default function HistoricoLista({ onTotalChange }: HistoricoListaProps) {
  const router = useRouter();
  const { playSound } = useSoundSystem();
  const { confirmar, sucesso, erro: notificarErro } = useFeedback();

  const [audios, setAudios] = useState<AudioComRotulos[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const [idEditando, setIdEditando] = useState<string | null>(null);
  const [nomeEditado, setNomeEditado] = useState("");
  const [idEmAcao, setIdEmAcao] = useState<string | null>(null);
  const [idAnalisando, setIdAnalisando] = useState<string | null>(null);

  const [formatoExportando, setFormatoExportando] =
    useState<FormatoExportacao | null>(null);
  const [idBaixando, setIdBaixando] = useState<string | null>(null);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [progressoLote, setProgressoLote] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buscaRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ativo = true;

    function carregar() {
      listarAudiosComRotulos()
        .then((dados) => {
          if (!ativo) return;
          const ordenados = dados
            .map((audio) => ({ ...audio, rotulos: audio.rotulos ?? [] }))
            .sort(
              (a, b) =>
                new Date(b.dataEnvio).getTime() -
                new Date(a.dataEnvio).getTime()
            );
          setAudios(ordenados);
          setErro(null);
        })
        .catch((error) => {
          if (!ativo) return;
          setErro(mensagemDeErro(error, "Erro ao carregar os áudios."));
        })
        .finally(() => {
          if (ativo) setCarregando(false);
        });
    }

    carregar();
    window.addEventListener("audios:atualizados", carregar);
    return () => {
      ativo = false;
      window.removeEventListener("audios:atualizados", carregar);
    };
  }, []);

  useEffect(() => {
    onTotalChange?.(audios.length);
  }, [audios.length, onTotalChange]);

  useEffect(() => {
    if (idEditando) inputRef.current?.select();
  }, [idEditando]);

  const termo = normalizar(busca);
  const audiosVisiveis = useMemo(() => {
    if (!termo) return audios;
    return audios.filter(
      (audio) =>
        normalizar(audio.nomeOriginal).includes(termo) ||
        (audio.descricao ? normalizar(audio.descricao).includes(termo) : false) ||
        audio.rotulos.some((r) => normalizar(r.texto).includes(termo))
    );
  }, [audios, termo]);

  const audiosSelecionados = useMemo(
    () => audios.filter((a) => selecionados.has(a.id)),
    [audios, selecionados]
  );
  const resumoTotal = useMemo(() => calcularResumoExportacao(audios), [audios]);
  const resumoSelecao = useMemo(
    () => calcularResumoExportacao(audiosSelecionados),
    [audiosSelecionados]
  );
  const exportando =
    formatoExportando !== null || idBaixando !== null || progressoLote !== null;
  const todosSelecionados =
    audiosVisiveis.length > 0 &&
    audiosVisiveis.every((a) => selecionados.has(a.id));
  const algunsSelecionados =
    !todosSelecionados && audiosVisiveis.some((a) => selecionados.has(a.id));
  const semSelecao = audiosSelecionados.length === 0;

  function alternarSelecao(id: string) {
    setSelecionados((atuais) => {
      const novo = new Set(atuais);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  function alternarTodos() {
    setSelecionados((atuais) => {
      const novo = new Set(atuais);
      audiosVisiveis.forEach((a) =>
        todosSelecionados ? novo.delete(a.id) : novo.add(a.id)
      );
      return novo;
    });
  }

  function tentarNovamente() {
    setCarregando(true);
    setErro(null);
    window.dispatchEvent(new Event("audios:atualizados"));
  }

  function limparBusca() {
    setBusca("");
    buscaRef.current?.focus();
  }

  async function baixarSelecionados() {
    const alvo = audiosSelecionados;
    if (alvo.length === 0) return;

    setProgressoLote(`Baixando 0 de ${alvo.length}...`);

    try {
      const { baixados, falhas } = await baixarAudios(alvo, (feitos, total) =>
        setProgressoLote(`Baixando ${feitos} de ${total}...`)
      );

      if (falhas.length > 0) {
        notificarErro(
          `Não foi possível baixar ${falhas.length} ${
            falhas.length === 1 ? "arquivo" : "arquivos"
          }: ${falhas.join(", ")}.`,
          "Download incompleto"
        );
        void playSound("error");
      }
      if (baixados > 0) {
        sucesso(
          `${baixados} ${baixados === 1 ? "áudio baixado" : "áudios baixados"} com sucesso.`,
          "Download concluído"
        );
        if (falhas.length === 0) void playSound("success");
      }
    } catch (error) {
      notificarErro(
        error instanceof Error ? error.message : "Erro ao baixar os áudios.",
        "Falha no download"
      );
      void playSound("error");
    } finally {
      setProgressoLote(null);
    }
  }

  async function exportar(formato: FormatoExportacao) {
    setFormatoExportando(formato);
    try {
      const dadosAtuais = (await buscarDadosExportacao()).filter((a) =>
        selecionados.has(a.id)
      );
      if (dadosAtuais.length === 0) {
        throw new Error("Os áudios selecionados não existem mais.");
      }
      const nomeArquivo = exportarMetadados(formato, dadosAtuais);
      const { totalArquivos, totalRotulos } =
        calcularResumoExportacao(dadosAtuais);
      sucesso(
        `"${nomeArquivo}" gerado com ${totalArquivos} ${
          totalArquivos === 1 ? "arquivo" : "arquivos"
        } e ${totalRotulos} ${totalRotulos === 1 ? "rótulo" : "rótulos"}.`,
        `Exportação ${formato.toUpperCase()} pronta`
      );
      void playSound("success");
    } catch (error) {
      notificarErro(
        error instanceof Error
          ? error.message
          : `Erro ao exportar em ${formato.toUpperCase()}.`,
        "Falha na exportação"
      );
      void playSound("error");
    } finally {
      setFormatoExportando(null);
    }
  }

  async function baixar(audio: AudioComRotulos) {
    setIdBaixando(audio.id);
    try {
      await baixarAudio(audio);
      sucesso(`Download de "${audio.nomeOriginal}" iniciado.`, "Download iniciado");
      void playSound("success");
    } catch (error) {
      notificarErro(
        error instanceof Error ? error.message : "Erro ao baixar o áudio.",
        "Falha no download"
      );
      void playSound("error");
    } finally {
      setIdBaixando(null);
    }
  }

  async function analisarComIA(audio: AudioComRotulos) {
    setIdAnalisando(audio.id);
    try {
      const atualizado = await analisarAudioComIA(audio.id, true);
      setAudios((atuais) =>
        atuais.map((a) =>
          a.id === audio.id
            ? {
                ...a,
                nomeOriginal: atualizado.nomeOriginal,
                descricao: atualizado.descricao ?? null,
              }
            : a
        )
      );
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso(
        `Título e descrição gerados para "${atualizado.nomeOriginal}".`,
        "Análise da IA concluída"
      );
      void playSound("success");
    } catch (error) {
      notificarErro(
        mensagemDeErro(error, "Erro ao analisar o áudio com IA."),
        "Falha na análise de IA"
      );
      void playSound("error");
    } finally {
      setIdAnalisando(null);
    }
  }

  function iniciarEdicao(audio: AudioComRotulos) {
    setIdEditando(audio.id);
    setNomeEditado(audio.nomeOriginal);
  }

  function cancelarEdicao() {
    setIdEditando(null);
    setNomeEditado("");
  }

  async function confirmarEdicao(audio: AudioComRotulos) {
    const novoNome = nomeEditado.trim();
    if (!novoNome || novoNome === audio.nomeOriginal) {
      cancelarEdicao();
      return;
    }

    setIdEmAcao(audio.id);
    try {
      const atualizado = await editarAudio(audio.id, novoNome);
      setAudios((atuais) =>
        atuais.map((a) =>
          a.id === audio.id ? { ...a, nomeOriginal: atualizado.nomeOriginal } : a
        )
      );
      cancelarEdicao();
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso(`Agora o áudio se chama "${atualizado.nomeOriginal}".`, "Nome atualizado");
      void playSound("success");
    } catch (error) {
      notificarErro(
        error instanceof Error ? error.message : "Erro ao renomear.",
        "Não foi possível renomear"
      );
      void playSound("error");
    } finally {
      setIdEmAcao(null);
    }
  }

  async function excluir(audio: AudioComRotulos) {
    const confirmado = await confirmar({
      titulo: "Excluir áudio?",
      mensagem: (
        <>
          O áudio{" "}
          <strong className="text-slate-800">&quot;{audio.nomeOriginal}&quot;</strong>{" "}
          {audio.rotulos.length > 0
            ? `e ${audio.rotulos.length} ${
                audio.rotulos.length === 1 ? "rótulo vinculado" : "rótulos vinculados"
              } serão removidos permanentemente.`
            : "será removido permanentemente."}
        </>
      ),
      textoConfirmar: "Excluir áudio",
      perigo: true,
      respeitarPreferencia: true,
    });
    if (!confirmado) return;

    setIdEmAcao(audio.id);
    try {
      await excluirAudio(audio.id);
      setAudios((atuais) => atuais.filter((a) => a.id !== audio.id));
      setSelecionados((atuais) => {
        if (!atuais.has(audio.id)) return atuais;
        const novo = new Set(atuais);
        novo.delete(audio.id);
        return novo;
      });
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso(`"${audio.nomeOriginal}" foi excluído.`, "Áudio excluído");
      void playSound("success");
    } catch (error) {
      notificarErro(
        error instanceof Error ? error.message : "Erro ao excluir.",
        "Não foi possível excluir"
      );
      void playSound("error");
    } finally {
      setIdEmAcao(null);
    }
  }

  function abrirParaRotulacao(audio: AudioComRotulos) {
    router.push(`/?audio=${encodeURIComponent(audio.id)}`);
  }

  const semAudios = !carregando && !erro && audios.length === 0;
  const semResultados =
    !carregando && !erro && audios.length > 0 && audiosVisiveis.length === 0;

  return (
    <GlassView className="rounded-2xl overflow-hidden">
      <header className="flex flex-col gap-3 px-5 pt-5 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="liquid-glass-tinted text-[#4F46E5] p-2 rounded-xl shrink-0">
            <IconeRelogio />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              Áudios enviados
            </h2>
            <p className="text-xs text-slate-600">
              Ordenados do mais recente para o mais antigo.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
            <IconeBusca />
          </span>
          <input
            ref={buscaRef}
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && busca) {
                e.preventDefault();
                setBusca("");
              }
            }}
            placeholder="Buscar por título, descrição ou rótulo"
            aria-label="Buscar áudios por título, descrição ou rótulo"
            disabled={carregando && audios.length === 0}
            className="liquid-input h-10 pl-9 pr-9 text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {busca && (
            <button
              type="button"
              onClick={limparBusca}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-800 cursor-pointer transition-colors"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </header>

      <div className="mx-5 mb-4 flex flex-col gap-3 px-4 py-3 rounded-xl border border-white/80 bg-white/45">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          {carregando ? (
            <GlassSkeleton className="h-3 w-48" />
          ) : (
            <p className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Total:</span>{" "}
              {resumoTotal.totalArquivos}{" "}
              {resumoTotal.totalArquivos === 1 ? "arquivo" : "arquivos"} ·{" "}
              {resumoTotal.totalRotulos}{" "}
              {resumoTotal.totalRotulos === 1 ? "rótulo" : "rótulos"}
              {termo && (
                <>
                  {" "}· {audiosVisiveis.length}{" "}
                  {audiosVisiveis.length === 1 ? "resultado" : "resultados"} na busca
                </>
              )}
            </p>
          )}
          {!carregando && (
            <p className="text-xs text-slate-600" aria-live="polite">
              <span className="font-semibold text-[#4F46E5]">
                Resumo da exportação:
              </span>{" "}
              {semSelecao ? (
                "nenhum áudio selecionado"
              ) : (
                <>
                  <strong className="text-slate-800">
                    {resumoSelecao.totalArquivos}
                  </strong>{" "}
                  {resumoSelecao.totalArquivos === 1 ? "arquivo" : "arquivos"} ·{" "}
                  <strong className="text-slate-800">
                    {resumoSelecao.totalRotulos}
                  </strong>{" "}
                  {resumoSelecao.totalRotulos === 1
                    ? "rótulo vinculado"
                    : "rótulos vinculados"}
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="md:hidden inline-flex items-center gap-2 mr-1 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={todosSelecionados}
              ref={(el) => {
                if (el) el.indeterminate = algunsSelecionados;
              }}
              disabled={audiosVisiveis.length === 0 || exportando}
              onChange={alternarTodos}
              className="w-4 h-4 accent-[#4F46E5] cursor-pointer"
            />
            Selecionar todos
          </label>

          {(["json", "csv"] as const).map((formato) => (
            <GlassButton
              key={formato}
              type="button"
              variant="indigo"
              size="sm"
              disabled={carregando || semSelecao || exportando}
              aria-busy={formatoExportando === formato}
              onClick={() => void exportar(formato)}
            >
              {formatoExportando === formato ? (
                <Spinner className="w-3.5 h-3.5" />
              ) : (
                <IconeDownload className="w-3.5 h-3.5" />
              )}
              {formatoExportando === formato
                ? "Gerando..."
                : `Exportar ${formato.toUpperCase()}`}
            </GlassButton>
          ))}

          <GlassButton
            type="button"
            variant="primary"
            size="sm"
            disabled={carregando || semSelecao || exportando}
            aria-busy={progressoLote !== null}
            onClick={() => void baixarSelecionados()}
          >
            {progressoLote ? (
              <Spinner className="w-3.5 h-3.5" />
            ) : (
              <IconeDownload className="w-3.5 h-3.5" />
            )}
            {progressoLote ??
              (semSelecao
                ? "Baixar áudios"
                : `Baixar ${audiosSelecionados.length} ${
                    audiosSelecionados.length === 1 ? "áudio" : "áudios"
                  }`)}
          </GlassButton>
        </div>
      </div>

      {erro && (
        <div
          role="alert"
          className="liquid-glass liquid-tint-danger mx-5 mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs rounded-xl text-red-700"
        >
          <span className="min-w-0">{erro}</span>
          <GlassButton type="button" variant="danger" size="sm" onClick={tentarNovamente}>
            Tentar novamente
          </GlassButton>
        </div>
      )}

      <div
        className={`hidden border-y border-slate-200/70 bg-white/40 px-5 py-2.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase ${GRID_COLUNAS}`}
      >
        <label className="inline-flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={todosSelecionados}
            ref={(el) => {
              if (el) el.indeterminate = algunsSelecionados;
            }}
            disabled={audiosVisiveis.length === 0 || exportando}
            onChange={alternarTodos}
            aria-label="Selecionar todos os áudios"
            className="w-4 h-4 accent-[#4F46E5] cursor-pointer"
          />
          Título e descrição
        </label>
        <span>Data de envio</span>
        <span>Rótulos</span>
        <span className="text-right">Ações</span>
      </div>

      {carregando && audios.length === 0 && (
        <div className="border-t border-slate-200/70 md:border-t-0" aria-busy="true">
          <span className="sr-only">Carregando áudios...</span>
          <SkeletonLinhas />
        </div>
      )}

      {semAudios && (
        <div className="border-t border-slate-200/70 md:border-t-0">
          <GlassEmptyState
            icon={<IconeMusica className="h-6 w-6" />}
            title="Nenhum áudio enviado ainda"
            description="Envie arquivos de áudio ou vídeo para começar a rotular e montar seu histórico."
            action={
              <GlassButton type="button" variant="primary" onClick={abrirSeletorDeAudios}>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 5v14M5 12h14" />
                </svg>
                Enviar áudios
              </GlassButton>
            }
          />
        </div>
      )}

      {semResultados && (
        <div className="border-t border-slate-200/70 md:border-t-0">
          <GlassEmptyState
            icon={<IconeBusca className="h-6 w-6" />}
            title="Nenhum áudio encontrado"
            description={
              <>
                Nada corresponde a <strong className="text-slate-800">&quot;{busca.trim()}&quot;</strong>. Tente outro título, descrição ou rótulo.
              </>
            }
            action={
              <GlassButton type="button" variant="secondary" onClick={limparBusca}>
                Limpar busca
              </GlassButton>
            }
          />
        </div>
      )}

      <ul className="m-0 p-0 list-none divide-y divide-slate-200/60 border-t border-slate-200/70 md:border-t-0">
        {audiosVisiveis.map((audio) => {
          const editando = idEditando === audio.id;
          const baixando = idBaixando === audio.id;
          const analisando = idAnalisando === audio.id;
          const ocupado = idEmAcao === audio.id || baixando || analisando;
          const selecionado = selecionados.has(audio.id);

          return (
            <li
              key={audio.id}
              className={`flex flex-col gap-3 px-5 py-4 transition-colors duration-200 hover:bg-white/55 ${
                selecionado ? "bg-indigo-50/55" : ""
              } ${ocupado ? "opacity-70" : ""} ${GRID_COLUNAS}`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <input
                  type="checkbox"
                  checked={selecionado}
                  disabled={exportando}
                  onChange={() => alternarSelecao(audio.id)}
                  aria-label={`Selecionar ${audio.nomeOriginal}`}
                  className="w-4 h-4 mt-2 shrink-0 accent-[#4F46E5] cursor-pointer"
                />
                <div className="liquid-glass-tinted text-[#4F46E5] p-2 rounded-xl shrink-0">
                  <IconeMusica />
                </div>

                {editando ? (
                  <input
                    ref={inputRef}
                    value={nomeEditado}
                    disabled={ocupado}
                    onChange={(e) => setNomeEditado(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void confirmarEdicao(audio);
                      if (e.key === "Escape") cancelarEdicao();
                    }}
                    aria-label="Novo título do áudio"
                    className="liquid-input h-9 px-3 text-sm"
                  />
                ) : (
                  <div className="min-w-0 flex-1">
                    <span
                      title={audio.nomeOriginal}
                      className="block text-sm font-medium text-slate-800 truncate"
                    >
                      {audio.nomeOriginal}
                    </span>
                    {audio.descricao && (
                      <div className="mt-1 flex items-start gap-1.5 min-w-0">
                        <GlassBadge tone="cyan" className="shrink-0">
                          IA
                        </GlassBadge>
                        <p
                          title={audio.descricao}
                          className="text-xs text-slate-600 line-clamp-2 min-w-0"
                        >
                          {audio.descricao}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="text-xs text-slate-600 tabular-nums">
                <span className="md:hidden">Enviado em </span>
                {formatarData(audio.dataEnvio)}
              </div>

              <div className="min-w-0">
                <ChipsRotulos rotulos={audio.rotulos} />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                {editando ? (
                  <>
                    <GlassButton
                      type="button"
                      variant="emerald"
                      size="icon"
                      title="Salvar título"
                      aria-label="Salvar título"
                      disabled={ocupado}
                      onClick={() => void confirmarEdicao(audio)}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </GlassButton>
                    <GlassButton
                      type="button"
                      variant="ghost"
                      size="icon"
                      title="Cancelar"
                      aria-label="Cancelar edição"
                      disabled={ocupado}
                      onClick={cancelarEdicao}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </GlassButton>
                  </>
                ) : (
                  <>
                    <GlassButton
                      type="button"
                      variant="primary"
                      size="sm"
                      title="Abrir para rotulação"
                      aria-label={`Rotular ${audio.nomeOriginal}`}
                      disabled={ocupado}
                      onClick={() => abrirParaRotulacao(audio)}
                      className="h-9"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-5 5a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
                      </svg>
                      Rotular
                    </GlassButton>
                    <GlassButton
                      type="button"
                      variant="plain"
                      size="icon"
                      title={
                        audio.descricao
                          ? "Reanalisar áudio com IA"
                          : "Analisar áudio com IA"
                      }
                      aria-label={`Analisar ${audio.nomeOriginal} com IA`}
                      disabled={ocupado}
                      onClick={() => void analisarComIA(audio)}
                      className="text-[#06B6D4]"
                    >
                      {analisando ? <Spinner /> : <IconeIA />}
                    </GlassButton>
                    <GlassButton
                      type="button"
                      variant="plain"
                      size="icon"
                      title="Baixar áudio"
                      aria-label={`Baixar ${audio.nomeOriginal}`}
                      disabled={ocupado || exportando}
                      onClick={() => void baixar(audio)}
                      className="text-[#4F46E5]"
                    >
                      {baixando ? <Spinner /> : <IconeDownload />}
                    </GlassButton>
                    <GlassButton
                      type="button"
                      variant="plain"
                      size="icon"
                      title="Renomear"
                      aria-label={`Renomear ${audio.nomeOriginal}`}
                      disabled={ocupado}
                      onClick={() => iniciarEdicao(audio)}
                      className="text-[#4F46E5]"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </GlassButton>
                    <GlassButton
                      type="button"
                      variant="plain"
                      size="icon"
                      title="Excluir"
                      aria-label={`Excluir ${audio.nomeOriginal}`}
                      disabled={ocupado}
                      onClick={() => void excluir(audio)}
                      className="text-red-600 hover:border-red-300!"
                    >
                      {idEmAcao === audio.id ? (
                        <Spinner />
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                    </GlassButton>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </GlassView>
  );
}