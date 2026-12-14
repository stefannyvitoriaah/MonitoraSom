"use client";

import { useEffect, useRef, useState } from "react";
import { analisarAudio, AnaliseAudio } from "@/lib/spectrogram";
import { GlassSkeleton } from "@/components/expo-glass-effect";
import {
  temRegiao,
  type RegiaoEspectrograma,
  type RotuloRegistro,
} from "@/services/rotuloService";
import styles from "./rotulacao.module.css";

interface SpectrogramViewProps {
  audioUrl: string;
  tempoAtual: number;
  duracao: number;
  onBuscar: (tempo: number) => void;
  rotulos: RotuloRegistro[];
  regiaoNova: RegiaoEspectrograma | null;
  rotuloSelecionadoId: string | null;
  onMarcarRegiao: (regiao: RegiaoEspectrograma) => void;
  onSelecionarRotulo: (rotulo: RotuloRegistro) => void;
}

interface Arrasto {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const LIMITE_ARRASTO = 5;

export default function SpectrogramView({
  audioUrl,
  tempoAtual,
  duracao,
  onBuscar,
  rotulos,
  regiaoNova,
  rotuloSelecionadoId,
  onMarcarRegiao,
  onSelecionarRotulo,
}: SpectrogramViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [analise, setAnalise] = useState<AnaliseAudio | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [largura, setLargura] = useState(0);
  const [altura, setAltura] = useState(0);
  const [khzMax, setKhzMax] = useState<number>(10);
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);

  useEffect(() => {
    const controle = new AbortController();
    analisarAudio(audioUrl, controle.signal)
      .then((res) => {
        setAnalise(res);
        const nyquistKhz = Math.round((res.taxaAmostragem / 2 / 1000) * 10) / 10;
        if (nyquistKhz > 0 && nyquistKhz < 10) {
          setKhzMax(nyquistKhz);
        }
      })
      .catch((e: unknown) => {
        if (controle.signal.aborted) return;
        setErro(
          e instanceof Error
            ? e.message
            : "Não foi possível gerar a visualização."
        );
      });
    return () => controle.abort();
  }, [audioUrl]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => {
      setLargura(el.clientWidth);
      setAltura(el.clientHeight);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const duracaoTotal = duracao || analise?.duracao || 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analise || largura === 0 || altura === 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(largura * dpr);
    canvas.height = Math.floor(altura * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#000004";
    ctx.fillRect(0, 0, largura, altura);

    ctx.imageSmoothingEnabled = true;
    const nyquistKhz = analise.taxaAmostragem / 2 / 1000;
    const fracaoAltura = Math.min(1, Math.max(0.05, khzMax / nyquistKhz));
    const srcH = Math.floor(analise.espectrograma.height * fracaoAltura);
    const srcY = analise.espectrograma.height - srcH;
    ctx.drawImage(
      analise.espectrograma,
      0,
      srcY,
      analise.espectrograma.width,
      srcH,
      0,
      0,
      largura,
      altura
    );

    ctx.font = "10px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.lineWidth = 3;

    for (let i = 0; i <= 4; i++) {
      const y = altura - (i / 4) * altura;
      const valorKhz = ((khzMax * i) / 4).toFixed(1);
      const texto = `${valorKhz} kHz`;
      const yTexto = i === 0 ? y - 4 : i === 4 ? y + 11 : y + 3;
      ctx.strokeText(texto, 6, yTexto);
      ctx.fillText(texto, 6, yTexto);
    }

    if (duracaoTotal > 0) {
      const passos = Math.max(2, Math.min(10, Math.floor(largura / 90)));
      for (let i = 1; i < passos; i++) {
        const t = (duracaoTotal * i) / passos;
        const x = (i / passos) * largura;
        const texto = `${Math.floor(t / 60)}:${Math.floor(t % 60)
          .toString()
          .padStart(2, "0")}`;
        ctx.strokeText(texto, x + 3, altura - 4);
        ctx.fillText(texto, x + 3, altura - 4);
      }
    }
  }, [analise, largura, altura, duracaoTotal, khzMax]);

  const maxHz = khzMax * 1000;

  const pontoNoEspectro = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      rect,
      x: Math.min(rect.width, Math.max(0, e.clientX - rect.left)),
      y: Math.min(rect.height, Math.max(0, e.clientY - rect.top)),
    };
  };

  const aoPressionar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !analise || !duracaoTotal) return;
    const { x, y } = pontoNoEspectro(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrasto({ x0: x, y0: y, x1: x, y1: y });
  };

  const aoMover = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!arrasto) return;
    const { x, y } = pontoNoEspectro(e);
    setArrasto({ ...arrasto, x1: x, y1: y });
  };

  const aoSoltar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!arrasto) return;
    const { rect, x, y } = pontoNoEspectro(e);
    const a = { ...arrasto, x1: x, y1: y };
    setArrasto(null);

    const larg = Math.abs(a.x1 - a.x0);
    const alt = Math.abs(a.y1 - a.y0);

    if (larg < LIMITE_ARRASTO && alt < LIMITE_ARRASTO) {
      onBuscar((a.x1 / rect.width) * duracaoTotal);
      return;
    }
    if (larg < LIMITE_ARRASTO || alt < LIMITE_ARRASTO) return;

    const xMin = Math.min(a.x0, a.x1);
    const xMax = Math.max(a.x0, a.x1);
    const yMin = Math.min(a.y0, a.y1);
    const yMax = Math.max(a.y0, a.y1);

    onMarcarRegiao({
      tempoInicio: (xMin / rect.width) * duracaoTotal,
      tempoFim: (xMax / rect.width) * duracaoTotal,
      freqMaxHz: (1 - yMin / rect.height) * maxHz,
      freqMinHz: (1 - yMax / rect.height) * maxHz,
    });
  };

  const estiloCaixa = (r: RegiaoEspectrograma): React.CSSProperties | null => {
    if (!duracaoTotal || r.freqMinHz >= maxHz) return null;
    const topoHz = Math.min(r.freqMaxHz, maxHz);
    return {
      left: `${(r.tempoInicio / duracaoTotal) * 100}%`,
      width: `${((r.tempoFim - r.tempoInicio) / duracaoTotal) * 100}%`,
      top: `${(1 - topoHz / maxHz) * 100}%`,
      height: `${((topoHz - r.freqMinHz) / maxHz) * 100}%`,
    };
  };

  const posicao = duracaoTotal > 0 ? Math.min(1, tempoAtual / duracaoTotal) : 0;
  const maxSlider = analise ? Math.max(1, Math.round((analise.taxaAmostragem / 2 / 1000) * 10) / 10) : 22;

  return (
    <div className={styles.espectroWrapper}>
      <div className={`liquid-glass ${styles.painelKhz}`} title="Ajustar escala máxima de frequência (kHz)">
        <span className={styles.khzTitulo}>kHz</span>
        <div className={styles.khzSliderContainer}>
          <input
            type="range"
            aria-label="Escala máxima em kHz"
            aria-valuetext={`${Math.min(khzMax, maxSlider).toFixed(1)} kHz`}
            min={1}
            max={maxSlider}
            step={0.5}
            value={Math.min(khzMax, maxSlider)}
            onChange={(e) => setKhzMax(Number(e.target.value))}
            className={styles.khzSlider}
          />
        </div>
        <div className={styles.khzBadge} aria-hidden="true">
          {Math.min(khzMax, maxSlider).toFixed(1)}
        </div>
      </div>

      <div
        ref={containerRef}
        className={styles.espectro}
        onPointerDown={aoPressionar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={() => setArrasto(null)}
        title="Clique para ir até este ponto. Arraste para marcar um pio."
      >
        <canvas ref={canvasRef} className={styles.canvas} />

        {!analise && !erro && (
          <>
            <GlassSkeleton dark className="absolute inset-0 rounded-none" />
            <div className={styles.estado} role="status">
              <svg className="h-4 w-4 animate-spin text-cyan-300" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              Gerando espectrograma...
            </div>
          </>
        )}

        {erro && (
          <div role="alert" className={`${styles.estado} ${styles.estadoErro}`}>
            {erro} A reprodução continua disponível no player.
          </div>
        )}

        {analise &&
          rotulos.filter(temRegiao).map((rotulo) => {
            const estilo = estiloCaixa(rotulo);
            if (!estilo) return null;
            const ativo = rotuloSelecionadoId === rotulo.id;
            return (
              <button
                key={rotulo.id}
                type="button"
                style={estilo}
                title={`${rotulo.texto} — clique para editar no formulário abaixo`}
                aria-label={`Rótulo ${rotulo.texto}: editar`}
                className={`${styles.caixa} ${
                  rotulo.certeza === "incerta" ? styles.caixaIncerta : ""
                } ${ativo ? styles.caixaAtiva : ""}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onSelecionarRotulo(rotulo)}
              >
                <span className={styles.caixaTexto}>{rotulo.texto}</span>
              </button>
            );
          })}

        {regiaoNova && estiloCaixa(regiaoNova) && (
          <div
            className={`${styles.caixa} ${styles.caixaRascunho}`}
            style={estiloCaixa(regiaoNova) ?? undefined}
          />
        )}

        {arrasto && (
          <div
            className={`${styles.caixa} ${styles.caixaRascunho}`}
            style={{
              left: Math.min(arrasto.x0, arrasto.x1),
              top: Math.min(arrasto.y0, arrasto.y1),
              width: Math.abs(arrasto.x1 - arrasto.x0),
              height: Math.abs(arrasto.y1 - arrasto.y0),
            }}
          />
        )}

        {analise && (
          <div className={styles.cursor} style={{ left: `${posicao * 100}%` }} />
        )}
      </div>
    </div>
  );
}