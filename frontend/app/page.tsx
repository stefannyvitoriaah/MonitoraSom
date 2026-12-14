"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import MainLayout from "@/components/mainlayout";
import UploadsSidebar from "@/components/loaded";
import AudioDropzone from "@/components/dragaudio";
import RotulacaoWorkspace from "@/components/RotulacaoWorkspace";

function HomeConteudo() {
  const searchParams = useSearchParams();
  const [audioSelecionadoId, setAudioSelecionadoId] = useState<string | null>(
    () => searchParams.get("audio")
  );

  return (
    <MainLayout>
      <div className="p-4 sm:p-6 lg:h-[calc(100vh-4rem)] lg:overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start lg:h-full lg:[grid-template-rows:minmax(0,1fr)]">
          <div
            className={`order-2 lg:order-none lg:col-span-4 xl:col-span-3 flex flex-col lg:h-full ${
              audioSelecionadoId ? "h-[440px]" : "h-[520px]"
            }`}
          >
            <UploadsSidebar
              selectedFileId={audioSelecionadoId}
              onSelectFile={(file) => setAudioSelecionadoId(file.id)}
              onFileDeleted={(file) =>
                setAudioSelecionadoId((atual) =>
                  atual === file.id ? null : atual
                )
              }
            />
          </div>
          <div
            className="order-1 lg:order-none col-span-1 lg:col-span-8 xl:col-span-9 lg:h-full lg:overflow-y-auto lg:pr-1"
          >
            {audioSelecionadoId ? (
              <RotulacaoWorkspace
                audioId={audioSelecionadoId}
                onSelecionarAudio={setAudioSelecionadoId}
                onFechar={() => setAudioSelecionadoId(null)}
              />
            ) : (
              <AudioDropzone />
            )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeConteudo />
    </Suspense>
  );
}
