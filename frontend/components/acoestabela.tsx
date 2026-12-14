"use client";

import { GlassButton } from "@/components/expo-glass-effect";

interface AcoesTabelaProps{
  onEditar: () => void;
  onExcluir: () => void;
  onCopiar: () => void;
  disabled?: boolean;
  compacto?: boolean;
  nomeItem?: string;}

export default function AcoesTabela({
  onEditar,
  onExcluir,
  onCopiar,
  disabled = false,
  compacto = false,
  nomeItem,
}: AcoesTabelaProps){
  const tamanho = compacto ? "iconSm" : "icon";
  const icone = compacto ? "w-3.5 h-3.5" : "w-4 h-4";
  const sufixo = nomeItem ? ` ${nomeItem}` : "";

  return(
    <div className={`flex items-center shrink-0 ${compacto ? "gap-1" : "gap-1.5"}`}>
      <GlassButton
        type="button"
        variant="plain"
        size={tamanho}
        title="Renomear"
        aria-label={`Renomear${sufixo}`}
        onClick={onEditar}
        disabled={disabled}
        className="text-[#4F46E5] hover:text-[#4338CA]"
      >
        <svg className={icone} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
          />
        </svg>
      </GlassButton>

      <GlassButton
        type="button"
        variant="plain"
        size={tamanho}
        title="Copiar registro"
        className="text-[#475569] hover:text-slate-900"
        aria-label={`Copiar registro${sufixo}`}
        onClick={onCopiar}
        disabled={disabled}
      >
        <svg className={icone} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
          />
        </svg>
      </GlassButton>

      <GlassButton
        type="button"
        variant="plain"
        size={tamanho}
        title="Excluir"
        aria-label={`Excluir${sufixo}`}
        onClick={onExcluir}
        disabled={disabled}
        className="text-red-600 hover:text-red-700 hover:border-red-300!"
      >
        <svg className={icone} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
          />
        </svg>
      </GlassButton>
    </div>
  );
}