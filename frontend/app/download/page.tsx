"use client";

import { useRouter } from "next/navigation";
import MainLayout from "@/components/mainlayout";
import {
  GlassButton,
  GlassEmptyState,
  GlassView,
} from "@/components/expo-glass-effect";

export default function UploadPage() {
  const router = useRouter();

  return (
    <MainLayout title="Download">
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Download e Exportação
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Baixe os áudios enviados e exporte metadados e rótulos em JSON ou CSV.
          </p>
        </div>

        <GlassView className="rounded-2xl">
          <GlassEmptyState
            icon={
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            }
            title="Os downloads ficam no Histórico"
            description="Selecione um ou mais áudios no Histórico para baixar os arquivos ou gerar a exportação dos rótulos vinculados."
            action={
              <GlassButton
                type="button"
                variant="primary"
                onClick={() => router.push("/historico")}
              >
                Ir para o Histórico
              </GlassButton>
            }
          />
        </GlassView>
      </div>
    </MainLayout>
  );
}