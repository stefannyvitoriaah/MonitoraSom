import React from 'react';

interface BarraProgressoProps {
  progresso: number; // Valor de 0 a 100
  rotulo?: string;
  indeterminado?: boolean;
  className?: string;
}

export default function BarraProgresso({
  progresso,
  rotulo = 'Processando envio...',
  indeterminado = false,
  className = '',
}: BarraProgressoProps) {
  // Garante que o valor visual se mantém sempre entre os limites de 0 e 100
  const progressoLimitado = Math.min(Math.max(progresso, 0), 100);

  return (
    <div className={`w-full mt-4 ${className}`.trim()}>
      <div className="flex justify-between gap-3 mb-1.5">
        <span className="text-xs font-semibold text-[#4F46E5] truncate">
          {rotulo}
        </span>
        {!indeterminado && (
          <span className="text-xs font-semibold text-[#4F46E5] tabular-nums">
            {Math.round(progressoLimitado)}%
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={rotulo}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminado ? undefined : Math.round(progressoLimitado)}
        className="liquid-glass-slider-track relative w-full h-2.5 rounded-full overflow-hidden"
      >
        {indeterminado ? (
          <div className="liquid-glass-slider-fill liquid-progress-indeterminado absolute inset-y-0 left-0 rounded-full" />
        ) : (
          <div
            className="liquid-glass-slider-fill h-full rounded-full transition-[width] duration-300 ease-out"
            style={{ width: `${progressoLimitado}%` }}
          />
        )}
      </div>
    </div>
  );
}