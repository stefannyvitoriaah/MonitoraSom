"use client";

import { Suspense, useCallback, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import MainLayout from "@/components/mainlayout";
import UploadsSidebar from "@/components/loaded";
import AudioDropzone from "@/components/dragaudio";
import RotulacaoWorkspace from "@/components/RotulacaoWorkspace";

function HomeConteudo() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [audioSelecionadoId, setAudioSelecionadoId] = useState<string | null>(
    () => searchParams.get("audio")
  );

  const selecionarAudio = useCallback(
    (id: string | null) => {
      setAudioSelecionadoId(id);
      const params = new URLSearchParams(searchParams.toString());
      if (id) {
        params.set("audio", id);
      } else {
        params.delete("audio");
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams]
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
              onSelectFile={(file) => selecionarAudio(file.id)}
              onFileDeleted={(file) =>
                selecionarAudio(audioSelecionadoId === file.id ? null : audioSelecionadoId)
              }
            />
          </div>
          <div
            className="order-1 lg:order-none col-span-1 lg:col-span-8 xl:col-span-9 lg:h-full lg:overflow-y-auto lg:pr-1"
          >
            {audioSelecionadoId ? (
              <RotulacaoWorkspace
                audioId={audioSelecionadoId}
                onSelecionarAudio={(id) => selecionarAudio(id)}
                onFechar={() => selecionarAudio(null)}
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