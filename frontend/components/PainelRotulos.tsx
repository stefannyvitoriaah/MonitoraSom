"use client";

import { temRegiao, type RotuloRegistro } from "@/services/rotuloService";
import { GlassButton, GlassSkeleton } from "@/components/expo-glass-effect";
import styles from "./rotulacao.module.css";

interface PainelRotulosProps {
  rotulos: RotuloRegistro[] | null;
  erro: string | null;
  idExcluindo: string | null;
  onRemover: (rotulo: RotuloRegistro) => void;
}

function focarCampoRotulo() {
  const campo = document.querySelector<HTMLInputElement>("[data-campo-rotulo]");
  campo?.focus();
  campo?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

export default function PainelRotulos({
  rotulos,
  erro,
  idExcluindo,
  onRemover,
}: PainelRotulosProps) {
  const carregando = rotulos === null && !erro;
  const total = rotulos?.length ?? 0;

  return (
    <section
      aria-label="Rótulos do arquivo"
      aria-busy={carregando}
      className={`liquid-glass ${styles.rotulos}`}
    >
      <div className={styles.rotulosTitulo}>
        Rótulos do arquivo
        <span className={styles.contagem}>({total})</span>
      </div>

      {carregando && (
        <div className="flex flex-wrap gap-1.5" aria-hidden="true">
          <GlassSkeleton className="h-6 w-20 rounded-full" />
          <GlassSkeleton className="h-6 w-28 rounded-full" />
          <GlassSkeleton className="h-6 w-16 rounded-full" />
        </div>
      )}
      {rotulos && rotulos.length === 0 && !erro && (
        <div className={styles.vazio}>
          <span>
            Nenhum rótulo ainda. Arraste no espectrograma para marcar um pio ou
            preencha o formulário.
          </span>
          <GlassButton type="button" variant="indigo" size="sm" onClick={focarCampoRotulo}>
            Adicionar rótulo
          </GlassButton>
        </div>
      )}
      {erro && (
        <span role="alert" className={styles.erro}>
          {erro}
        </span>
      )}

      {rotulos && rotulos.length > 0 && (
        <ul className={styles.chips}>
          {rotulos.map((rotulo) => (
            <li
              key={rotulo.id}
              className={`liquid-badge ${
                rotulo.certeza === "incerta"
                  ? "liquid-badge-amber"
                  : temRegiao(rotulo)
                    ? "liquid-badge-cyan"
                    : "liquid-badge-indigo"
              } ${styles.chip} ${idExcluindo === rotulo.id ? "opacity-50" : ""}`}
            >
              <span
                className={styles.chipTexto}
                title={
                  temRegiao(rotulo)
                    ? `Marcado no espectrograma a partir de ${rotulo.tempoInicio.toFixed(1)} s`
                    : undefined
                }
              >
                {rotulo.texto}
                {temRegiao(rotulo) && ` · ${rotulo.tempoInicio.toFixed(1)}s`}
              </span>
              <button
                type="button"
                title="Excluir rótulo"
                aria-label={`Excluir rótulo ${rotulo.texto}`}
                disabled={idExcluindo === rotulo.id}
                onClick={() => onRemover(rotulo)}
                className={styles.chipBtn}
              >
                <svg width="11" height="11" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}