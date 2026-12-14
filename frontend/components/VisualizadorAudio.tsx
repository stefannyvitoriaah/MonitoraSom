"use client";

import { useCallback, useRef, useState } from "react";
import AudioPlayer from "@/components/AudioPlayer";
import SpectrogramView from "@/components/SpectrogramView";
import type {
  RegiaoEspectrograma,
  RotuloRegistro,
} from "@/services/rotuloService";
import styles from "./rotulacao.module.css";

interface VisualizadorAudioProps {
  audioUrl: string;
  rotulos: RotuloRegistro[];
  regiaoNova: RegiaoEspectrograma | null;
  rotuloSelecionadoId: string | null;
  onMarcarRegiao: (regiao: RegiaoEspectrograma) => void;
  onSelecionarRotulo: (rotulo: RotuloRegistro) => void;
  onFimAudio?: () => void;
  repeticaoBloqueada?: boolean;
}

export default function VisualizadorAudio({
  audioUrl,
  rotulos,
  regiaoNova,
  rotuloSelecionadoId,
  onMarcarRegiao,
  onSelecionarRotulo,
  onFimAudio,
  repeticaoBloqueada,
}: VisualizadorAudioProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tempo, setTempo] = useState(0);
  const [duracao, setDuracao] = useState(0);

  const buscar = useCallback((t: number) => {
    if (audioRef.current) audioRef.current.currentTime = t;
    setTempo(t);
  }, []);

  return (
    <div className={styles.visualizador}>
      <SpectrogramView
        audioUrl={audioUrl}
        tempoAtual={tempo}
        duracao={duracao}
        onBuscar={buscar}
        rotulos={rotulos}
        regiaoNova={regiaoNova}
        rotuloSelecionadoId={rotuloSelecionadoId}
        onMarcarRegiao={onMarcarRegiao}
        onSelecionarRotulo={onSelecionarRotulo}
      />
      <AudioPlayer
        audioRef={audioRef}
        src={audioUrl}
        onTempoChange={setTempo}
        onDuracaoChange={setDuracao}
        onFim={onFimAudio}
        repeticaoBloqueada={repeticaoBloqueada}
      />
    </div>
  );
}