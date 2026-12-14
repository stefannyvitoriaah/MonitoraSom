"use client";

import { useState } from "react";
import MainLayout from "@/components/mainlayout";
import HistoricoLista from "@/components/HistoricoLista";
import { GlassBadge } from "@/components/expo-glass-effect";

export default function HistoricoPage() {
  const [total, setTotal] = useState(0);

  return (
    <MainLayout title="Histórico">
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Histórico de Áudios
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Todos os áudios enviados e processados, com seus rótulos e ações
              rápidas.
            </p>
          </div>

          <GlassBadge tone="indigo" className="shrink-0 px-3 py-1 text-xs" aria-live="polite">
            {total} {total === 1 ? "áudio" : "áudios"}
          </GlassBadge>
        </div>

        <HistoricoLista onTotalChange={setTotal} />
      </div>
    </MainLayout>
  );
}