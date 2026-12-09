"use client";

import { useCallback, useEffect, useState } from "react";
import AcoesTabela from "@/components/acoestabela";
import { abrirSeletorDeAudios } from "@/components/addaudio";
import {
  GlassButton,
  GlassEmptyState,
  GlassSkeleton,
  GlassView,
} from "@/components/expo-glass-effect";
import { useFeedback } from "@/contexts/FeedbackContext";
import { useSoundSystem } from "@/contexts/SoundContext";
import { mensagemDeErro } from "@/lib/erros";
import {
  excluirAudio,
  editarAudio,
  listarAudios,
} from "@/services/audioActionsService";

interface ItemData {
  id: string;
  name: string;
  current: number;
  total: number;}

interface UploadsSidebarProps{
  folders?: ItemData[];
  files?: ItemData[];
  onSelectFolder?: (folder: ItemData) => void;
  onSelectFile?: (file: ItemData) => void;
  onFileDeleted?: (file: ItemData) => void;
  selectedFileId?: string | null;
  folderProgressColor?: string;
  fileColors?: {
    background?: string;
    hover?: string;
    border?: string;
    icon?: string;
    iconBackground?: string;};
}

const LISTA_ROLAGEM =
  "overflow-y-auto space-y-2 p-1 -m-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-300/70 [&::-webkit-scrollbar-thumb]:rounded-full";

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

function IconePasta({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
    </svg>
  );
}

function SkeletonItens({ quantidade = 3 }: { quantidade?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: quantidade }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-2 rounded-xl border border-white/70 bg-white/45 p-3"
        >
          <GlassSkeleton className="h-7 w-7 shrink-0 rounded-lg" />
          <GlassSkeleton className="h-3 flex-1" />
          <GlassSkeleton className="h-6 w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export default function UploadsSidebar({
  folders = [],
  files,
  onSelectFolder,
  onSelectFile,
  onFileDeleted,
  selectedFileId = null,
  folderProgressColor = "#4F46E5",
  fileColors = {
    background: "bg-white/55",
    hover: "hover:bg-white/85",
    border: "border-white/80",
    icon: "text-[#4F46E5]",
    iconBackground: "bg-indigo-500/10",},
}:
  UploadsSidebarProps){
  const { confirmar, pedirTexto, sucesso, erro } = useFeedback();
  const { playSound } = useSoundSystem();
  const [arquivos, setArquivos] = useState<ItemData[]>(files ?? []);
  const [carregando, setCarregando] = useState(files === undefined);
  const [idEmAcao, setIdEmAcao] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const carregarArquivos = useCallback(() => {
    return listarAudios()
      .then((audios) => {
        setArquivos(
          audios.map((audio) =>({
            id: audio.id,
            name: audio.nomeOriginal,
            current: 1,
            total: 1,
          }))
        );
        setErroAcao(null);
      })
      .catch((error: unknown) => {
        setErroAcao(mensagemDeErro(error, "Erro ao carregar os áudios."));
      })
      .finally(() => {
        setCarregando(false);
      });
  }, []);

  useEffect(() => {
    if (files !== undefined) return;
    void carregarArquivos();

    const handleAtualizar = () => void carregarArquivos();
    window.addEventListener("audios:atualizados", handleAtualizar);
    return () =>
      window.removeEventListener("audios:atualizados", handleAtualizar);
  }, [files, carregarArquivos]);

const handleExcluirArquivo = async (file: ItemData) => {
  const confirmado = await confirmar({
    titulo: "Excluir áudio?",
    mensagem: (
      <>
        O áudio <strong className="text-slate-800">&quot;{file.name}&quot;</strong> e
        todos os rótulos vinculados serão removidos permanentemente.
      </>
    ),
    textoConfirmar: "Excluir áudio",
    perigo: true,
    respeitarPreferencia: true,
  });

  if (!confirmado) {
    return;
  }

  setErroAcao(null);
  setIdEmAcao(file.id);

  try {
    await excluirAudio(file.id);
    setArquivos((atuais) => atuais.filter((a) => a.id !== file.id));
    onFileDeleted?.(file);
    window.dispatchEvent(new Event("audios:atualizados"));
    sucesso(`"${file.name}" foi excluído.`, "Áudio excluído");
    void playSound("success");
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : "Erro ao excluir.";
    setErroAcao(mensagem);
    erro(mensagem, "Não foi possível excluir");
    void playSound("error");
  } finally {
    setIdEmAcao(null);
  }
};

  const handleEditarArquivo = async (file: ItemData) => {
    const novoNome = (
      await pedirTexto({
        titulo: "Renomear áudio",
        rotulo: "Novo nome",
        valorInicial: file.name,
        textoConfirmar: "Salvar nome",
      })
    )?.trim();
    if (!novoNome || novoNome === file.name) return;

    setErroAcao(null);
    setIdEmAcao(file.id);
    try {
      const audio = await editarAudio(file.id, novoNome);
      setArquivos((atuais) =>
        atuais.map((a) =>
          a.id === file.id ? { ...a, name: audio.nomeOriginal } : a
        )
      );
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso(`Agora o áudio se chama "${audio.nomeOriginal}".`, "Nome atualizado");
      void playSound("success");
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : "Erro ao editar.";
      setErroAcao(mensagem);
      erro(mensagem, "Não foi possível renomear");
      void playSound("error");
    } finally {
      setIdEmAcao(null);
    }
  };

  const handleCopiarArquivo = (file: ItemData) =>{
    console.log("copiar", file.id);
  };

  return (
    <div className="flex flex-col gap-3 w-full lg:max-w-xs h-full min-h-0">

      <GlassView className="rounded-2xl p-4 flex flex-col max-h-[48%] min-h-0">
        <div className="mb-3 flex-shrink-0">
          <h3 className="text-sm font-semibold text-slate-900">
            Pastas carregadas
          </h3>
          <p className="text-xs text-slate-600">
            Continue de onde parou.
          </p>
        </div>

        <div className={LISTA_ROLAGEM}>
          {folders.length === 0 && (
            <GlassEmptyState
              compact
              icon={<IconePasta />}
              title="Nenhuma pasta enviada ainda"
              description="As pastas enviadas aparecem aqui com o progresso da rotulação."
            />
          )}
          {folders.map((folder) => {
            const progressPercent =
              folder.total > 0
                ? (folder.current / folder.total) * 100 : 0;
            return (
              <button
                type="button"
                key={folder.id}
                onClick={() => onSelectFolder?.(folder)}
                className="w-full text-left bg-white/55 hover:bg-white/85 border border-white/80 rounded-xl p-3 cursor-pointer transition-colors">
                <div className="flex items-center gap-2 mb-2">
                  <div className="text-[#4F46E5] bg-indigo-500/10 p-1.5 rounded-lg flex-shrink-0">
                    <IconePasta />
                  </div>

                  <span className="text-xs font-medium text-slate-800 truncate">
                    {folder.name}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 mb-1.5">
                  Parou em {folder.current} de {folder.total}
                </div>

                <div className="liquid-glass-slider-track w-full h-1.5 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(progressPercent, 100)}%`,
                      backgroundColor: folderProgressColor,}}
                  ></div>
                </div>
              </button>
            );
          })}
        </div>
      </GlassView>

      <GlassView className="rounded-2xl p-4 flex flex-col max-h-[48%] min-h-0">
        <div className="mb-3 flex-shrink-0 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900">
              Arquivos carregados
            </h3>
            <p className="text-xs text-slate-600">
              Áudios enviados individualmente.
            </p>
          </div>
          {!carregando && arquivos.length > 0 && (
            <span className="liquid-badge liquid-badge-indigo shrink-0">
              {arquivos.length}
            </span>
          )}
        </div>

        <div className={LISTA_ROLAGEM} aria-busy={carregando}>
          {carregando && <SkeletonItens />}
          {!carregando && arquivos.length === 0 && !erroAcao && (
            <GlassEmptyState
              compact
              icon={<IconeMusica />}
              title="Nenhum áudio enviado ainda"
              description="Envie seu primeiro arquivo para começar a rotular."
              action={
                <GlassButton
                  type="button"
                  variant="indigo"
                  size="sm"
                  onClick={abrirSeletorDeAudios}
                >
                  Enviar áudio
                </GlassButton>
              }
            />
          )}
          {arquivos.map((file) => {
            const selecionado = selectedFileId === file.id;
            return (
              <div key={file.id}
                className={`relative overflow-hidden border rounded-xl transition-all duration-200 flex items-center gap-1 pr-2 ${
                  selecionado
                    ? "bg-indigo-50/90 border-indigo-200 shadow-[0_8px_20px_-14px_rgba(79,70,229,0.6)]"
                    : `${fileColors.background ?? "bg-gray-50"} ${fileColors.hover ?? "hover:bg-gray-100/80"} ${fileColors.border ?? "border-gray-200/60"}`
                } ${idEmAcao === file.id ? "opacity-60" : ""}`}>
                {selecionado && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-gradient-to-b from-[#4F46E5] to-[#06B6D4]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSelectFile?.(file)}
                  aria-current={selecionado ? "true" : undefined}
                  title={file.name}
                  className="flex items-center gap-2 flex-1 min-w-0 p-3 pr-1 text-left cursor-pointer rounded-xl focus-visible:outline-offset-[-2px]"
                >
                  <div
                    className={`${fileColors.icon ?? "text-indigo-600"} ${fileColors.iconBackground ?? "bg-indigo-50"} p-1.5 rounded-lg flex-shrink-0`}>
                    <IconeMusica />
                  </div>
                  <span className={`text-xs truncate flex-1 min-w-0 ${selecionado ? "font-semibold text-[#3730A3]" : "font-medium text-slate-800"}`}>
                    {file.name}
                  </span>
                </button>
                <AcoesTabela
                  compacto
                  nomeItem={file.name}
                  disabled={idEmAcao === file.id}
                  onEditar={() => void handleEditarArquivo(file)}
                  onExcluir={() => void handleExcluirArquivo(file)}
                  onCopiar={() => handleCopiarArquivo(file)}
                />
              </div>
            );
          })}
        </div>

        {erroAcao && (
          <div
            role="alert"
            className="mt-2 flex items-center justify-between gap-2 px-3 py-2 text-xs rounded-xl liquid-glass liquid-tint-danger text-red-700"
          >
            <span className="min-w-0">{erroAcao}</span>
            <button
              type="button"
              onClick={() => {
                setCarregando(true);
                void carregarArquivos();
              }}
              className="shrink-0 font-semibold underline-offset-2 hover:underline cursor-pointer"
            >
              Tentar de novo
            </button>
          </div>
        )}
      </GlassView>
    </div>
  );
}