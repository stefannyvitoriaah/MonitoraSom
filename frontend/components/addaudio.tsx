"use client";

import { useEffect, useRef, useState } from "react";
import { uploadAudio, AudioRecord } from "@/services/audioService";
import { useSoundSystem } from "@/contexts/SoundContext";
import { useFeedback } from "@/contexts/FeedbackContext";
import { GlassButton } from "@/components/expo-glass-effect";

export const EVENTO_ABRIR_SELETOR_AUDIOS = "audios:abrir-seletor";

export function abrirSeletorDeAudios() {
  window.dispatchEvent(new Event(EVENTO_ABRIR_SELETOR_AUDIOS));
}

interface AddAudioButtonProps {
  onUploadSuccess?: (audios: AudioRecord[]) => void;
}

export default function AddAudioButton({ onUploadSuccess }: AddAudioButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { playSound } = useSoundSystem();
  const { sucesso, erro } = useFeedback();
  const [isUploading, setIsUploading] = useState(false);
  const enviandoRef = useRef(false);

  useEffect(() => {
    const abrir = () => {
      if (!enviandoRef.current) fileInputRef.current?.click();
    };
    window.addEventListener(EVENTO_ABRIR_SELETOR_AUDIOS, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_SELETOR_AUDIOS, abrir);
  }, []);

  const handleClick = () => {
    if (!isUploading) {
      fileInputRef.current?.click();
    }
  };

  const handleFilesSelected = async (files: FileList) => {
    enviandoRef.current = true;
    setIsUploading(true);
    const uploadedAudios: AudioRecord[] = [];
    const falhas: string[] = [];

    for (const file of Array.from(files)) {
      try {
        const result = await uploadAudio(file);
        uploadedAudios.push(result.audio);
      } catch (error) {
        console.error("Erro ao enviar áudio pelo botão:", error);
        falhas.push(file.name);
      }
    }

    if (uploadedAudios.length > 0) {
      onUploadSuccess?.(uploadedAudios);
      sucesso(
        uploadedAudios.length === 1
          ? `"${uploadedAudios[0].nomeOriginal}" foi enviado e salvo.`
          : `${uploadedAudios.length} áudios foram enviados e salvos.`,
        "Upload concluído"
      );
      if (falhas.length === 0) void playSound("success");
    }

    if (falhas.length > 0) {
      void playSound("error");
      erro(
        `Não foi possível enviar ${falhas.join(", ")}. Verifique se o backend está online.`,
        "Falha no upload"
      );
    }

    enviandoRef.current = false;
    setIsUploading(false);
  };

  return (
    <div className="shrink-0">
      <GlassButton
        type="button"
        variant="primary"
        size="md"
        onClick={handleClick}
        disabled={isUploading}
        aria-busy={isUploading}
        aria-label={isUploading ? "Enviando áudios" : "Adicionar áudios"}
        className="whitespace-nowrap px-3 sm:px-4"
      >
        {isUploading ? (
          <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
        ) : (
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 5v14M5 12h14" />
          </svg>
        )}
        <span className="hidden sm:inline">
          {isUploading ? "Enviando..." : "Adicionar áudios"}
        </span>
      </GlassButton>

      <input
        type="file"
        ref={fileInputRef}
        multiple
        accept="audio/*,video/*"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesSelected(e.target.files);
            e.target.value = "";
          }
        }}
      />
    </div>
  );
}