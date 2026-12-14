"use client";

import { useRef, useState } from "react";
import { uploadAudio, AudioRecord } from "@/services/audioService";
import { useSoundSystem } from "@/contexts/SoundContext";
import { useFeedback } from "@/contexts/FeedbackContext";
import BarraProgresso from "@/components/BarraProgresso";

interface AudioDropzoneProps {
  onDropFiles?: (files: FileList) => void;
  onUploadSuccess?: (audios: AudioRecord[]) => void;
}

export default function AudioDropzone({
  onDropFiles,
  onUploadSuccess,
}: AudioDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { playSound } = useSoundSystem();
  const { sucesso, erro } = useFeedback();
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progresso, setProgresso] = useState<{ feitos: number; total: number } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const processFiles = async (files: FileList) => {
    if (!files || files.length === 0 || isUploading) return;

    onDropFiles?.(files);
    setIsUploading(true);
    setErrorMessage(null);
    setProgresso({ feitos: 0, total: files.length });

    const uploadedAudios: AudioRecord[] = [];
    const failedFiles: string[] = [];

    for (const file of Array.from(files)) {
      try {
        const result = await uploadAudio(file);
        uploadedAudios.push(result.audio);
      } catch (error) {
        console.error(`Erro ao enviar ${file.name}:`, error);
        failedFiles.push(file.name);
      }
      setProgresso((atual) =>
        atual ? { ...atual, feitos: atual.feitos + 1 } : atual
      );
    }

    setIsUploading(false);
    setProgresso(null);

    if (uploadedAudios.length > 0) {
      onUploadSuccess?.(uploadedAudios);
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso(
        uploadedAudios.length === 1
          ? `"${uploadedAudios[0].nomeOriginal}" foi enviado e salvo.`
          : `${uploadedAudios.length} arquivos foram enviados e salvos.`,
        "Upload concluído"
      );
      if (failedFiles.length === 0) void playSound("success");
    }

    if (failedFiles.length > 0) {
      const mensagem = `Falha ao enviar: ${failedFiles.join(", ")}. Verifique se o backend está rodando.`;
      setErrorMessage(mensagem);
      erro(mensagem, "Falha no upload");
      void playSound("error");
    }
  };

  const abrirSeletor = () => {
    if (!isUploading) fileInputRef.current?.click();
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUploading && !isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const destino = e.relatedTarget as Node | null;
    if (destino && e.currentTarget.contains(destino)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
      e.target.value = "";
    }
  };

  const textoProgresso = progresso
    ? `Enviando ${Math.min(progresso.feitos + 1, progresso.total)} de ${progresso.total}...`
    : "Enviando...";

  return (
    <div className="w-full space-y-3">
      <div
        role="button"
        tabIndex={isUploading ? -1 : 0}
        aria-label="Enviar áudios: arraste arquivos ou pressione Enter para selecionar"
        aria-disabled={isUploading}
        aria-busy={isUploading}
        onClick={abrirSeletor}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            abrirSeletor();
          }
        }}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`liquid-dropzone rounded-2xl p-6 w-full min-h-72 sm:h-87.5 flex flex-col items-center justify-center text-center ${
          isUploading
            ? "liquid-dropzone-enviando"
            : isDragging
              ? "liquid-dropzone-ativo cursor-copy"
              : "cursor-pointer"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="audio/*,video/*"
          onChange={handleFileInputChange}
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
        />

        <div
          aria-hidden="true"
          className={`mb-4 flex h-16 w-16 items-center justify-center rounded-2xl liquid-glass-tinted text-[#4F46E5] transition-transform duration-300 ${
            isDragging || isUploading ? "liquid-float" : ""
          }`}
        >
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
        </div>

        <span className="text-sm font-semibold text-slate-800">
          {isUploading
            ? "Enviando arquivo para o servidor..."
            : isDragging
              ? "Solte para enviar"
              : "Arraste arquivos ou clique para selecionar"}
        </span>
        <span className="text-xs text-slate-600 mt-1">
          Áudios ou vídeos · o espectrograma é gerado ao abrir o arquivo
        </span>

        {isUploading && (
          <BarraProgresso
            progresso={0}
            indeterminado
            rotulo={textoProgresso}
            className="max-w-xs mt-5"
          />
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="liquid-glass liquid-tint-danger liquid-title-enter px-4 py-2.5 text-sm rounded-xl text-red-700"
        >
          {errorMessage}
        </div>
      )}
    </div>
  );
}