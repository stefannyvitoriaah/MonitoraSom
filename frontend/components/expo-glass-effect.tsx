"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

export type GlassStyle = "clear" | "regular" | "tinted";
export type GlassTint = "neutral" | "indigo" | "cyan" | "emerald" | "danger";

export interface GlassViewProps extends React.HTMLAttributes<HTMLDivElement> {
  glassEffectStyle?: GlassStyle;
  tintColor?: GlassTint;
  isInteractive?: boolean;
  children?: React.ReactNode;
}

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "primary"
    | "secondary"
    | "indigo"
    | "emerald"
    | "danger"
    | "dangerSolid"
    | "ghost"
    | "plain";
  size?: "sm" | "md" | "icon" | "iconSm";
  isActive?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
}

export interface GlassSliderProps {
  id?: string;
  min?: number;
  max?: number;
  step?: number;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  ariaLabel?: string;
  ariaValueText?: string;
  size?: "sm" | "md";
  className?: string;
}

export interface GlassSwitchProps {
  id?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  className?: string;
}

const STYLE_MAP: Record<GlassStyle, string> = {
  clear: "liquid-glass-clear",
  regular: "liquid-glass",
  tinted: "liquid-glass-tinted",
};

const TINT_MAP: Record<GlassTint, string> = {
  neutral: "",
  indigo: "liquid-tint-indigo",
  cyan: "liquid-tint-cyan",
  emerald: "liquid-tint-emerald",
  danger: "liquid-tint-danger",
};

const BUTTON_VARIANT_MAP: Record<
  NonNullable<GlassButtonProps["variant"]>,
  string
> = {
  primary: "liquid-glass-btn-primary text-white",
  secondary: "liquid-glass-btn text-slate-700 hover:text-slate-900",
  indigo: "liquid-glass-btn liquid-tint-indigo text-[#4F46E5]",
  emerald: "liquid-glass-btn liquid-tint-emerald text-emerald-700",
  danger: "liquid-glass-btn liquid-tint-danger text-red-700",
  dangerSolid: "liquid-glass-btn-danger-solid text-white",
  ghost: "liquid-glass-btn-ghost text-[#64748B] hover:text-slate-900",
  plain: "liquid-glass-btn-ghost",
};

const BUTTON_SIZE_MAP: Record<NonNullable<GlassButtonProps["size"]>, string> = {
  sm: "px-3 py-1.5 text-xs rounded-xl",
  md: "px-4 py-2 text-sm rounded-xl",
  icon: "w-9 h-9 p-1.5 rounded-xl",
  iconSm: "w-7 h-7 p-1 rounded-lg",
};

function updatePointerVars(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  e.currentTarget.style.setProperty("--glass-x", `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty("--glass-y", `${y.toFixed(1)}%`);
}

/**
 * Filtros SVG globais para refração óptica sutil do efeito Liquid Glass.
 */
export function LiquidGlassSvgFilters() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 opacity-0"
      focusable="false"
    >
      <defs>
        <filter
          id="expo-liquid-glass-refraction"
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.018"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="1.2" result="softNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="softNoise"
            scale="3"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}

/**
 * Superfície Liquid Glass (inspirada no Apple Liquid Glass / expo-glass-effect).
 */
export function GlassView({
  glassEffectStyle = "regular",
  tintColor = "neutral",
  isInteractive = false,
  className = "",
  onMouseMove,
  children,
  ...rest
}: GlassViewProps) {
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (isInteractive) {
        updatePointerVars(e);
      }
      onMouseMove?.(e);
    },
    [isInteractive, onMouseMove]
  );

  return (
    <div
      onMouseMove={handleMouseMove}
      className={`${STYLE_MAP[glassEffectStyle]} ${TINT_MAP[tintColor]} ${
        isInteractive ? "liquid-glass-interactive" : ""
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * Botão com acabamento Liquid Glass e resposta tátil fluida.
 */
export function GlassButton({
  variant = "secondary",
  size = "md",
  isActive = false,
  className = "",
  onMouseMove,
  children,
  ...rest
}: GlassButtonProps) {
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      updatePointerVars(e);
      onMouseMove?.(e);
    },
    [onMouseMove]
  );

  return (
    <button
      onMouseMove={handleMouseMove}
      className={`liquid-glass-interactive inline-flex items-center justify-center gap-2 font-medium cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
        BUTTON_VARIANT_MAP[variant]
      } ${BUTTON_SIZE_MAP[size]} ${
        isActive ? "liquid-glass-btn-active" : ""
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * Barra deslizante (Slider) com lente transparente Liquid Glass refratando a trilha.
 */
export function GlassSlider({
  id,
  min = 0,
  max = 100,
  step = 1,
  value,
  disabled = false,
  onChange,
  ariaLabel,
  ariaValueText,
  size = "md",
  className = "",
}: GlassSliderProps) {
  const [isDragging, setIsDragging] = useState(false);

  const safeRange = max - min || 1;
  const clamped = Math.min(max, Math.max(min, value));
  const percent = ((clamped - min) / safeRange) * 100;
  const recuo = size === "sm" ? 15 : 22;

  return (
    <div
      className={`relative flex w-full items-center select-none ${
        size === "sm" ? "liquid-glass-slider-sm h-7" : "h-9"
      } ${
        disabled ? "opacity-55 cursor-not-allowed" : "cursor-pointer"
      } ${className}`.trim()}
    >
      {/* Trilha de fundo em vidro fosco */}
      <div className="liquid-glass-slider-track relative h-2.5 w-full overflow-hidden rounded-full">
        {/* Preenchimento nas cores do MonitoraSom */}
        <div
          className="liquid-glass-slider-fill h-full rounded-full"
          style={{
            width: `calc(${recuo}px + (100% - ${recuo * 2}px) * ${percent / 100})`,
          }}
        />
      </div>

      {/* Cápsula / lente Liquid Glass que desliza sobre a barra */}
      <div
        className="pointer-events-none absolute top-1/2 -translate-y-1/2"
        style={{ left: recuo, right: recuo }}
      >
        <div
          className={`liquid-glass-slider-thumb ${
            isDragging ? "liquid-glass-slider-thumb-active" : ""
          }`}
          style={{ left: `${percent}%` }}
        />
      </div>

      {/* Input range nativo invisível por cima para manter clique, drag e teclado */}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-valuetext={ariaValueText}
        onPointerDown={() => !disabled && setIsDragging(true)}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
        onBlur={() => setIsDragging(false)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="peer absolute inset-0 z-20 h-full w-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full opacity-0 ring-2 ring-[#4F46E5] ring-offset-2 transition-opacity duration-200 peer-focus-visible:opacity-100"
      />
    </div>
  );
}

/**
 * Switch (botão de check) com cápsula translúcida Liquid Glass e resposta elástica.
 */
export function GlassSwitch({
  id,
  checked,
  disabled = false,
  onChange,
  ariaLabel,
  className = "",
}: GlassSwitchProps) {
  const [isPressed, setIsPressed] = useState(false);

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onPointerDown={() => !disabled && setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
      onClick={() => onChange(!checked)}
      className={`liquid-glass-switch ${
        checked ? "liquid-glass-switch-on" : "liquid-glass-switch-off"
      } ${disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer"} ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`liquid-glass-switch-thumb ${
          checked ? "liquid-glass-switch-thumb-on" : ""
        } ${isPressed ? "liquid-glass-switch-thumb-pressed" : ""}`}
      />
    </button>
  );
}

export type GlassBadgeTone =
  | "indigo"
  | "cyan"
  | "neutral"
  | "emerald"
  | "amber"
  | "danger";

export interface GlassBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: GlassBadgeTone;
}

export function GlassBadge({
  tone = "indigo",
  className = "",
  children,
  ...rest
}: GlassBadgeProps) {
  return (
    <span
      className={`liquid-badge liquid-badge-${tone} ${className}`.trim()}
      {...rest}
    >
      {children}
    </span>
  );
}

export interface GlassSkeletonProps {
  className?: string;
  dark?: boolean;
}

export function GlassSkeleton({ className = "", dark = false }: GlassSkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={`liquid-skeleton ${dark ? "liquid-skeleton-dark" : ""} ${className}`.trim()}
    />
  );
}

export interface GlassEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function GlassEmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className = "",
}: GlassEmptyStateProps) {
  return (
    <div
      className={`liquid-title-enter flex flex-col items-center text-center ${
        compact ? "gap-2 px-3 py-5" : "gap-3 px-6 py-12"
      } ${className}`.trim()}
    >
      {icon && (
        <div
          aria-hidden="true"
          className={`liquid-glass-tinted flex items-center justify-center text-[#4F46E5] ${
            compact ? "h-9 w-9 rounded-xl" : "h-14 w-14 rounded-2xl"
          }`}
        >
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <p
          className={`font-semibold text-slate-800 ${
            compact ? "text-xs" : "text-sm"
          }`}
        >
          {title}
        </p>
        {description && (
          <p
            className={`mx-auto max-w-sm text-slate-600 ${
              compact ? "text-[11px]" : "text-xs"
            }`}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

const SELETOR_FOCAVEL =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface GlassModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "indigo" | "danger";
  children?: React.ReactNode;
  footer?: React.ReactNode;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  closeOnBackdrop?: boolean;
}

export function GlassModal({
  open,
  onClose,
  title,
  description,
  icon,
  tone = "indigo",
  children,
  footer,
  initialFocusRef,
  closeOnBackdrop = true,
}: GlassModalProps) {
  const painelRef = useRef<HTMLDivElement>(null);
  const focoAnteriorRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const tituloId = useId();
  const descricaoId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    focoAnteriorRef.current = document.activeElement as HTMLElement | null;
    const painel = painelRef.current;
    const quadro = window.requestAnimationFrame(() => {
      const alvo =
        initialFocusRef?.current ??
        painel?.querySelector<HTMLElement>(SELETOR_FOCAVEL) ??
        painel;
      alvo?.focus();
    });

    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !painel) return;
      const focaveis = Array.from(
        painel.querySelectorAll<HTMLElement>(SELETOR_FOCAVEL)
      );
      if (focaveis.length === 0) {
        e.preventDefault();
        return;
      }
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    };

    document.addEventListener("keydown", aoTeclar, true);
    return () => {
      window.cancelAnimationFrame(quadro);
      document.removeEventListener("keydown", aoTeclar, true);
      focoAnteriorRef.current?.focus?.();
    };
  }, [open, initialFocusRef]);

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center ${
        open
          ? "liquid-modal-aberto visible"
          : "liquid-modal-fechado invisible pointer-events-none"
      }`}
      inert={!open}
      aria-hidden={!open}
    >
      <div
        className="liquid-modal-backdrop absolute inset-0"
        onClick={() => closeOnBackdrop && onClose()}
      />
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={description ? descricaoId : undefined}
        tabIndex={-1}
        className="liquid-modal-panel liquid-modal-surface w-full max-w-[420px] rounded-2xl p-6"
      >
        <div className="flex items-center gap-3">
          {icon && (
            <div
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                tone === "danger"
                  ? "bg-red-500/12 text-red-600"
                  : "bg-indigo-500/12 text-[#4F46E5]"
              }`}
            >
              {icon}
            </div>
          )}
          <h2 id={tituloId} className="min-w-0 text-base font-semibold text-slate-900">
            {title}
          </h2>
        </div>

        {description && (
          <div id={descricaoId} className="mt-3 text-sm leading-relaxed text-[#64748B] break-words">
            {description}
          </div>
        )}

        {children && <div className="mt-4">{children}</div>}

        {footer && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export default GlassView;