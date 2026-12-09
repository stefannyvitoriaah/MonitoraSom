"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from "react";
import { GlassButton, GlassModal } from "@/components/expo-glass-effect";
import { useSoundSystem } from "@/contexts/SoundContext";

export type TipoToast = "sucesso" | "erro" | "info";

interface Toast {
  id: number;
  tipo: TipoToast;
  titulo?: string;
  mensagem: string;
  duracao: number;
  saindo: boolean;
}

export interface OpcoesConfirmacao {
  titulo: string;
  mensagem: ReactNode;
  textoConfirmar?: string;
  textoCancelar?: string;
  perigo?: boolean;
  respeitarPreferencia?: boolean;
}

export interface OpcoesTexto {
  titulo: string;
  mensagem?: ReactNode;
  rotulo: string;
  valorInicial?: string;
  textoConfirmar?: string;
  placeholder?: string;
}

interface FeedbackContextValue {
  notificar: (tipo: TipoToast, mensagem: string, titulo?: string) => void;
  sucesso: (mensagem: string, titulo?: string) => void;
  erro: (mensagem: string, titulo?: string) => void;
  info: (mensagem: string, titulo?: string) => void;
  confirmar: (opcoes: OpcoesConfirmacao) => Promise<boolean>;
  pedirTexto: (opcoes: OpcoesTexto) => Promise<string | null>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const DURACAO_TOAST: Record<TipoToast, number> = {
  sucesso: 4200,
  info: 4200,
  erro: 6500,
};

const ESTILO_TOAST: Record<
  TipoToast,
  { tint: string; icone: string; barra: string; titulo: string }
> = {
  sucesso: {
    tint: "liquid-tint-emerald",
    icone: "bg-emerald-500/15 text-emerald-700",
    barra: "bg-emerald-500/70",
    titulo: "Tudo certo",
  },
  erro: {
    tint: "liquid-tint-danger",
    icone: "bg-red-500/15 text-red-700",
    barra: "bg-red-500/70",
    titulo: "Algo deu errado",
  },
  info: {
    tint: "liquid-tint-indigo",
    icone: "bg-indigo-500/15 text-[#4F46E5]",
    barra: "bg-[#4F46E5]/70",
    titulo: "Aviso",
  },
};

function IconeToast({ tipo }: { tipo: TipoToast }) {
  if (tipo === "sucesso") {
    return (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
      </svg>
    );
  }
  if (tipo === "erro") {
    return (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function IconeLixeira() {
  return (
    <svg className="h-4.5 w-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  );
}

function IconeEditar() {
  return (
    <svg className="h-4.5 w-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  );
}

function ToastItem({
  toast,
  onFechar,
}: {
  toast: Toast;
  onFechar: (id: number) => void;
}) {
  const estilo = ESTILO_TOAST[toast.tipo];
  const [pausado, setPausado] = useState(false);
  const restanteRef = useRef(toast.duracao);
  const inicioRef = useRef(0);

  useEffect(() => {
    if (pausado || toast.saindo) return;
    inicioRef.current = Date.now();
    const timer = window.setTimeout(() => onFechar(toast.id), restanteRef.current);
    return () => {
      window.clearTimeout(timer);
      restanteRef.current = Math.max(
        0,
        restanteRef.current - (Date.now() - inicioRef.current)
      );
    };
  }, [pausado, toast.saindo, toast.id, onFechar]);

  return (
    <div
      role={toast.tipo === "erro" ? "alert" : "status"}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className={`liquid-glass ${estilo.tint} pointer-events-auto relative w-full overflow-hidden rounded-2xl ${
        toast.saindo ? "liquid-toast-saindo" : "liquid-toast"
      }`}
    >
      <div className="flex items-start gap-3 py-3 pl-3.5 pr-2.5">
        <div
          aria-hidden="true"
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${estilo.icone}`}
        >
          <IconeToast tipo={toast.tipo} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">
            {toast.titulo ?? estilo.titulo}
          </p>
          <p className="mt-0.5 break-words text-xs text-slate-700">
            {toast.mensagem}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onFechar(toast.id)}
          aria-label="Fechar notificação"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white/70 hover:text-slate-800"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <span
        aria-hidden="true"
        className={`liquid-toast-progresso absolute bottom-0 left-0 h-0.5 w-full ${estilo.barra}`}
        style={{
          animationDuration: `${toast.duracao}ms`,
          animationPlayState: pausado || toast.saindo ? "paused" : "running",
        }}
      />
    </div>
  );
}

interface DialogoConfirmacao {
  opcoes: OpcoesConfirmacao;
  resolver: (valor: boolean) => void;
}

interface DialogoTexto {
  opcoes: OpcoesTexto;
  resolver: (valor: string | null) => void;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { settings } = useSoundSystem();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const proximoIdRef = useRef(1);

  const [confirmacao, setConfirmacao] = useState<DialogoConfirmacao | null>(null);
  const [confirmacaoAberta, setConfirmacaoAberta] = useState(false);
  const botaoCancelarRef = useRef<HTMLButtonElement>(null);

  const [dialogoTexto, setDialogoTexto] = useState<DialogoTexto | null>(null);
  const [textoAberto, setTextoAberto] = useState(false);
  const [valorTexto, setValorTexto] = useState("");
  const inputTextoRef = useRef<HTMLInputElement>(null);

  const removerToast = useCallback((id: number) => {
    setToasts((atuais) =>
      atuais.map((t) => (t.id === id ? { ...t, saindo: true } : t))
    );
    window.setTimeout(() => {
      setToasts((atuais) => atuais.filter((t) => t.id !== id));
    }, 220);
  }, []);

  const notificar = useCallback(
    (tipo: TipoToast, mensagem: string, titulo?: string) => {
      const id = proximoIdRef.current++;
      setToasts((atuais) => {
        const duplicado = atuais.find(
          (t) => !t.saindo && t.tipo === tipo && t.mensagem === mensagem
        );
        const base = duplicado ? atuais.filter((t) => t !== duplicado) : atuais;
        return [
          ...base,
          { id, tipo, titulo, mensagem, duracao: DURACAO_TOAST[tipo], saindo: false },
        ].slice(-4);
      });
    },
    []
  );

  const confirmacaoRef = useRef<DialogoConfirmacao | null>(null);
  const textoRef = useRef<DialogoTexto | null>(null);

  const confirmar = useCallback(
    (opcoes: OpcoesConfirmacao) => {
      if (opcoes.respeitarPreferencia && !settings.confirmBeforeDelete) {
        return Promise.resolve(true);
      }
      confirmacaoRef.current?.resolver(false);
      return new Promise<boolean>((resolver) => {
        const dialogo = { opcoes, resolver };
        confirmacaoRef.current = dialogo;
        setConfirmacao(dialogo);
        setConfirmacaoAberta(true);
      });
    },
    [settings.confirmBeforeDelete]
  );

  const finalizarConfirmacao = useCallback((valor: boolean) => {
    confirmacaoRef.current?.resolver(valor);
    confirmacaoRef.current = null;
    setConfirmacaoAberta(false);
  }, []);

  const pedirTexto = useCallback((opcoes: OpcoesTexto) => {
    textoRef.current?.resolver(null);
    return new Promise<string | null>((resolver) => {
      const dialogo = { opcoes, resolver };
      textoRef.current = dialogo;
      setDialogoTexto(dialogo);
      setValorTexto(opcoes.valorInicial ?? "");
      setTextoAberto(true);
    });
  }, []);

  const finalizarTexto = useCallback((valor: string | null) => {
    textoRef.current?.resolver(valor);
    textoRef.current = null;
    setTextoAberto(false);
  }, []);

  useEffect(() => {
    if (!textoAberto) return;
    const quadro = window.requestAnimationFrame(() => inputTextoRef.current?.select());
    return () => window.cancelAnimationFrame(quadro);
  }, [textoAberto]);

  const value = useMemo<FeedbackContextValue>(
    () => ({
      notificar,
      sucesso: (mensagem, titulo) => notificar("sucesso", mensagem, titulo),
      erro: (mensagem, titulo) => notificar("erro", mensagem, titulo),
      info: (mensagem, titulo) => notificar("info", mensagem, titulo),
      confirmar,
      pedirTexto,
    }),
    [notificar, confirmar, pedirTexto]
  );

  const opcoesConfirmacao = confirmacao?.opcoes;
  const opcoesTexto = dialogoTexto?.opcoes;
  const textoValido = valorTexto.trim().length > 0;

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <div
        role="region"
        aria-label="Notificações"
        className="pointer-events-none fixed inset-x-3 bottom-3 z-[90] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[360px]"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onFechar={removerToast} />
        ))}
      </div>

      <GlassModal
        open={confirmacaoAberta}
        onClose={() => finalizarConfirmacao(false)}
        title={opcoesConfirmacao?.titulo ?? ""}
        description={opcoesConfirmacao?.mensagem}
        tone={opcoesConfirmacao?.perigo ? "danger" : "indigo"}
        icon={opcoesConfirmacao?.perigo ? <IconeLixeira /> : <IconeToast tipo="info" />}
        closeOnBackdrop
        initialFocusRef={botaoCancelarRef}
        footer={
          <>
            <GlassButton
              ref={botaoCancelarRef}
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => finalizarConfirmacao(false)}
            >
              {opcoesConfirmacao?.textoCancelar ?? "Cancelar"}
            </GlassButton>
            <GlassButton
              type="button"
              variant={opcoesConfirmacao?.perigo ? "danger" : "indigo"}
              size="sm"
              onClick={() => finalizarConfirmacao(true)}
            >
              {opcoesConfirmacao?.textoConfirmar ?? "Confirmar"}
            </GlassButton>
          </>
        }
      />

      <GlassModal
        open={textoAberto}
        onClose={() => finalizarTexto(null)}
        title={opcoesTexto?.titulo ?? ""}
        description={opcoesTexto?.mensagem}
        icon={<IconeEditar />}
        initialFocusRef={inputTextoRef}
        footer={
          <>
            <GlassButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => finalizarTexto(null)}
            >
              Cancelar
            </GlassButton>
            <GlassButton
              type="submit"
              form="feedback-dialogo-texto"
              variant="indigo"
              size="sm"
              disabled={!textoValido}
            >
              {opcoesTexto?.textoConfirmar ?? "Salvar"}
            </GlassButton>
          </>
        }
      >
        <form
          id="feedback-dialogo-texto"
          onSubmit={(e) => {
            e.preventDefault();
            if (textoValido) finalizarTexto(valorTexto.trim());
          }}
        >
          <label
            htmlFor="feedback-dialogo-texto-input"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            {opcoesTexto?.rotulo}
          </label>
          <input
            ref={inputTextoRef}
            id="feedback-dialogo-texto-input"
            type="text"
            value={valorTexto}
            placeholder={opcoesTexto?.placeholder}
            autoComplete="off"
            onChange={(e) => setValorTexto(e.target.value)}
            className="liquid-input h-9 px-3 text-sm"
          />
        </form>
      </GlassModal>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext);
  if (!context) {
    throw new Error("useFeedback deve ser usado dentro de um <FeedbackProvider>.");
  }
  return context;
}
