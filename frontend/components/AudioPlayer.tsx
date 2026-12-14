"use client";

import { RefObject, useEffect, useRef, useState } from "react";
import { useSoundSystem } from "@/contexts/SoundContext";
import { GlassButton, GlassSlider } from "@/components/expo-glass-effect";
import styles from "./rotulacao.module.css";

const VELOCIDADES = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface AudioPlayerProps {
  audioRef: RefObject<HTMLAudioElement | null>;
  src: string;
  onTempoChange: (tempo: number) => void;
  onDuracaoChange: (duracao: number) => void;
  onFim?: () => void;
  repeticaoBloqueada?: boolean;
}

function formatarTempo(segundos: number) {
  if (!Number.isFinite(segundos) || segundos < 0) return "0:00";
  const min = Math.floor(segundos / 60);
  const seg = Math.floor(segundos % 60);
  return `${min}:${seg.toString().padStart(2, "0")}`;
}

export default function AudioPlayer({
  audioRef,
  src,
  onTempoChange,
  onDuracaoChange,
  onFim,
  repeticaoBloqueada = false,
}: AudioPlayerProps) {
  const { settings } = useSoundSystem();

  const [volume, setVolume] = useState(settings.volume);
  const [mudo, setMudo] = useState(settings.muted);
  const [velocidade, setVelocidade] = useState(settings.playbackRate);
  const [repetir, setRepetir] = useState(settings.loop);
  const [tocando, setTocando] = useState(false);
  const [tempo, setTempo] = useState(0);
  const [duracao, setDuracao] = useState(0);
  const [erro, setErro] = useState(false);
  const quadroRef = useRef<number | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume / 100;
    audio.muted = mudo;
    audio.playbackRate = velocidade;
    audio.loop = repetir && !repeticaoBloqueada;
  }, [audioRef, volume, mudo, velocidade, repetir, repeticaoBloqueada]);

  useEffect(() => {
    if (!tocando) return;
    const atualizar = () => {
      const audio = audioRef.current;
      if (audio) {
        setTempo(audio.currentTime);
        onTempoChange(audio.currentTime);
      }
      quadroRef.current = requestAnimationFrame(atualizar);
    };
    quadroRef.current = requestAnimationFrame(atualizar);
    return () => {
      if (quadroRef.current !== null) cancelAnimationFrame(quadroRef.current);
    };
  }, [tocando, audioRef, onTempoChange]);

  const alternarReproducao = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => setErro(true));
    } else {
      audio.pause();
    }
  };

  // play/pause
  useEffect(() => {
    if (!settings.keyboardShortcuts) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const alvo = e.target as HTMLElement | null;
      const tag = alvo?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        tag === "BUTTON" ||
        alvo?.isContentEditable ||
        alvo?.closest('[role="dialog"], [role="button"]')
      ) {
        return;
      }
      e.preventDefault();
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.paused) {
        void audio.play().catch(() => setErro(true));
      } else {
        audio.pause();
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [settings.keyboardShortcuts, audioRef]);

  const buscar = (valor: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = valor;
    setTempo(valor);
    onTempoChange(valor);
  };

  const alternarVelocidade = () => {
    const indice = VELOCIDADES.indexOf(velocidade);
    setVelocidade(VELOCIDADES[(indice + 1) % VELOCIDADES.length]);
  };

  const volumeEfetivo = mudo ? 0 : volume;
  const tempoExibido = Math.min(tempo, duracao || 0);

  return (
    <div className={`liquid-glass ${styles.player}`}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        autoPlay={settings.autoPlay}
        onPlay={() => setTocando(true)}
        onPause={() => setTocando(false)}
        onEnded={() => {
          setTocando(false);
          onFim?.();
        }}
        onError={() => setErro(true)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d)) {
            setDuracao(d);
            onDuracaoChange(d);
          }
        }}
        onTimeUpdate={(e) => {
          setTempo(e.currentTarget.currentTime);
          onTempoChange(e.currentTarget.currentTime);
        }}
      />

      <div className={styles.playLinha}>
        <GlassButton
          type="button"
          variant="primary"
          size="icon"
          onClick={alternarReproducao}
          aria-label={tocando ? "Pausar" : "Reproduzir"}
          aria-pressed={tocando}
          title={tocando ? "Pausar" : "Reproduzir"}
          className={styles.playBtn}
        >
          {tocando ? (
            <svg width="13" height="13" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M6 4h3v12H6zM11 4h3v12h-3z" />
            </svg>
          ) : (
            <svg width="13" height="13" fill="currentColor" viewBox="0 0 20 20" style={{ marginLeft: 2 }} aria-hidden="true">
              <path d="M6 4l10 6-10 6z" />
            </svg>
          )}
        </GlassButton>

        <span className={styles.tempo} aria-hidden="true">
          {formatarTempo(tempo)} / {formatarTempo(duracao)}
        </span>

        <div className={styles.range}>
          <GlassSlider
            size="sm"
            min={0}
            max={duracao || 1}
            step={0.01}
            value={tempoExibido}
            disabled={!duracao}
            onChange={buscar}
            ariaLabel="Linha do tempo"
            ariaValueText={`${formatarTempo(tempoExibido)} de ${formatarTempo(duracao)}`}
          />
        </div>
      </div>

      <div className={styles.grupo}>
        <GlassButton
          type="button"
          variant="plain"
          size="iconSm"
          onClick={() => setMudo((m) => !m)}
          aria-label={mudo ? "Ativar som" : "Silenciar"}
          aria-pressed={mudo}
          title={mudo ? "Ativar som" : "Silenciar"}
          className={mudo ? "text-red-600" : "text-[#475569]"}
        >
          <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M11 5L6 9H3v6h3l5 4V5z" />
            {mudo || volumeEfetivo === 0 ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 9l4 6m0-6l-4 6" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" />
            )}
          </svg>
        </GlassButton>
        <div className={styles.rangeVol}>
          <GlassSlider
            size="sm"
            min={0}
            max={100}
            value={volumeEfetivo}
            onChange={(v) => {
              setVolume(v);
              setMudo(v === 0);
            }}
            ariaLabel="Volume"
            ariaValueText={`${volumeEfetivo}%`}
          />
        </div>
        <span className={styles.pct} aria-hidden="true">{volumeEfetivo}%</span>
      </div>

      <div className={styles.grupo}>
        <GlassButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={alternarVelocidade}
          aria-label={`Velocidade de reprodução: ${velocidade}x. Clique para alterar`}
          title="Alterar velocidade"
          isActive={velocidade !== 1}
          className="min-w-[64px] tabular-nums"
        >
          {velocidade}x
        </GlassButton>
        <GlassButton
          type="button"
          variant="plain"
          size="iconSm"
          onClick={() => setRepetir((r) => !r)}
          disabled={repeticaoBloqueada}
          aria-label={repetir ? "Desativar repetição" : "Repetir áudio"}
          aria-pressed={repetir && !repeticaoBloqueada}
          title={
            repeticaoBloqueada
              ? "Desative \"Avançar ao fim\" para repetir o áudio"
              : repetir
                ? "Repetição ativada"
                : "Repetir áudio"
          }
          isActive={repetir && !repeticaoBloqueada}
          className="text-[#475569]"
        >
          <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 2l4 4-4 4M3 11v-1a4 4 0 014-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 01-4 4H3" />
          </svg>
        </GlassButton>
      </div>

      {erro && (
        <div role="alert" className={`${styles.erro} ${styles.larguraTotal}`}>
          Não foi possível reproduzir este arquivo.
        </div>
      )}
    </div>
  );
}
