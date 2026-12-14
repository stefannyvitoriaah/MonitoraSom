"use client";

import { useEffect, useState } from "react";
import FormularioRotulacao, {
  type DestinoAuto,
} from "@/components/FormularioRotulacao";
import PainelRotulos from "@/components/PainelRotulos";
import VisualizadorAudio from "@/components/VisualizadorAudio";
import { useSoundSystem } from "@/contexts/SoundContext";
import { useFeedback } from "@/contexts/FeedbackContext";
import { mensagemDeErro } from "@/lib/erros";
import {
  GlassBadge,
  GlassButton,
  GlassEmptyState,
  GlassSkeleton,
  GlassView,
} from "@/components/expo-glass-effect";
import {
  analisarAudioComIA,
  editarAudio,
} from "@/services/audioActionsService";
import styles from "./rotulacao.module.css";
import {
  atualizarRotulo,
  criarRotulo,
  excluirRotulo,
  listarAudiosComRotulos,
  listarRotulos,
  montarUrlAudio,
  type DadosRotulo,
  type RegiaoEspectrograma,
  type RotuloRegistro,
} from "@/services/rotuloService";

interface RotulacaoWorkspaceProps {
  audioId: string;
  onSelecionarAudio: (id: string) => void;
  onFechar: () => void;
}

interface ItemLista {
  id: string;
  nomeOriginal: string;
  descricao: string | null;
  caminhoServidor: string;
  totalRotulos: number;
}

export default function RotulacaoWorkspace({
  audioId,
  onSelecionarAudio,
  onFechar,
}: RotulacaoWorkspaceProps) {
  const { playSound } = useSoundSystem();
  const {
    confirmar,
    pedirTexto,
    sucesso,
    info,
    erro: notificarErro,
  } = useFeedback();
  const [avancarAuto, setAvancarAuto] = useState(false);
  const [destinoAuto, setDestinoAuto] =
    useState<DestinoAuto>("proximoSemRotulo");
  const [lista, setLista] = useState<ItemLista[] | null>(null);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [rotulosDados, setRotulosDados] = useState<{
    audioId: string;
    itens: RotuloRegistro[];
  } | null>(null);
  const [erroRotulos, setErroRotulos] = useState<{
    audioId: string;
    mensagem: string;
  } | null>(null);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);
  const [idExcluindo, setIdExcluindo] = useState<string | null>(null);
  const [selecao, setSelecao] = useState<{
    audioId: string;
    regiaoNova: RegiaoEspectrograma | null;
    rotuloId: string | null;
  } | null>(null);

  // Estados da análise de IA e edição de título/descrição
  const [analisandoIA, setAnalisandoIA] = useState(false);
  const [editandoDescricao, setEditandoDescricao] = useState(false);
  const [descricaoDraft, setDescricaoDraft] = useState("");
  const [salvandoDescricao, setSalvandoDescricao] = useState(false);
  const [descricaoExpandida, setDescricaoExpandida] = useState(false);

  useEffect(() => {
    let ativo = true;
    const carregar = () => {
      listarAudiosComRotulos()
        .then((audios) => {
          if (!ativo) return;
          setLista(
            audios.map((a) => ({
              id: a.id,
              nomeOriginal: a.nomeOriginal,
              descricao: a.descricao ?? null,
              caminhoServidor: a.caminhoServidor,
              totalRotulos: a.rotulos.length,
            }))
          );
          setErroLista(null);
        })
        .catch((e: unknown) => {
          if (ativo)
            setErroLista(mensagemDeErro(e, "Erro ao carregar os áudios."));
        });
    };
    carregar();
    window.addEventListener("audios:atualizados", carregar);
    return () => {
      ativo = false;
      window.removeEventListener("audios:atualizados", carregar);
    };
  }, []);

  // Reseta edição da descrição ao trocar de áudio
  useEffect(() => {
    setEditandoDescricao(false);
    setDescricaoExpandida(false);
  }, [audioId]);

  // Rótulos áudio atual.
  useEffect(() => {
    let ativo = true;
    listarRotulos(audioId)
      .then((itens) => {
        if (ativo) setRotulosDados({ audioId, itens });
      })
      .catch((e: unknown) => {
        if (ativo)
          setErroRotulos({
            audioId,
            mensagem: mensagemDeErro(e, "Erro ao carregar os rótulos."),
          });
      });
    return () => {
      ativo = false;
    };
  }, [audioId]);

  const rotulos =
    rotulosDados?.audioId === audioId ? rotulosDados.itens : null;
  const selecaoAtual = selecao?.audioId === audioId ? selecao : null;
  const regiaoNova = selecaoAtual?.regiaoNova ?? null;
  const rotuloEmEdicao =
    rotulos?.find((r) => r.id === selecaoAtual?.rotuloId) ?? null;
  const mensagemErroRotulos =
    erroExclusao ??
    (erroRotulos?.audioId === audioId ? erroRotulos.mensagem : null);

  const ajustarTotal = (id: string, delta: number) =>
    setLista((atual) =>
      atual
        ? atual.map((a) =>
            a.id === id
              ? { ...a, totalRotulos: Math.max(0, a.totalRotulos + delta) }
              : a
          )
        : atual
    );

  const atualizarItemLocal = (
    id: string,
    campos: Partial<Pick<ItemLista, "nomeOriginal" | "descricao">>
  ) =>
    setLista((atual) =>
      atual ? atual.map((a) => (a.id === id ? { ...a, ...campos } : a)) : atual
    );

  const remover = async (rotulo: RotuloRegistro) => {
    const confirmado = await confirmar({
      titulo: "Excluir rótulo?",
      mensagem: (
        <>
          O rótulo{" "}
          <strong className="text-slate-800">&quot;{rotulo.texto}&quot;</strong>{" "}
          será removido deste áudio.
        </>
      ),
      textoConfirmar: "Excluir rótulo",
      perigo: true,
      respeitarPreferencia: true,
    });
    if (!confirmado) {
      return;
    }
    setErroExclusao(null);
    setIdExcluindo(rotulo.id);
    try {
      await excluirRotulo(rotulo.id);
      setSelecao((s) => (s?.rotuloId === rotulo.id ? null : s));
      setRotulosDados((d) =>
        d && d.audioId === audioId
          ? { ...d, itens: d.itens.filter((r) => r.id !== rotulo.id) }
          : d
      );
      ajustarTotal(audioId, -1);
      sucesso(`"${rotulo.texto}" foi removido.`, "Rótulo excluído");
      void playSound("success");
    } catch (error) {
      const mensagem =
        error instanceof Error ? error.message : "Erro ao excluir rótulo.";
      setErroExclusao(mensagem);
      notificarErro(mensagem, "Não foi possível excluir");
      void playSound("error");
    } finally {
      setIdExcluindo(null);
    }
  };

  // Cria um rótulo; com "regiao" ele também fica marcado no espectrograma.
  const criar = async (dados: DadosRotulo, regiao?: RegiaoEspectrograma) => {
    setErroExclusao(null);
    try {
      const novo = await criarRotulo(audioId, dados, regiao);
      setRotulosDados((d) =>
        d && d.audioId === audioId ? { ...d, itens: [...d.itens, novo] } : d
      );
      ajustarTotal(audioId, 1);
      setSelecao(null);
      sucesso(`"${novo.texto}" foi adicionado.`, "Rótulo salvo");
      void playSound("success");
    } catch (error) {
      void playSound("error");
      throw error;
    }
  };

  const adicionar = (dados: DadosRotulo, regiao?: RegiaoEspectrograma) =>
    criar(dados, regiao);

  const atualizar = async (id: string, dados: DadosRotulo) => {
    setErroExclusao(null);
    try {
      const atualizado = await atualizarRotulo(id, dados);
      setRotulosDados((d) =>
        d && d.audioId === audioId
          ? { ...d, itens: d.itens.map((r) => (r.id === id ? atualizado : r)) }
          : d
      );
      setSelecao(null);
      sucesso(`"${atualizado.texto}" foi atualizado.`, "Alterações salvas");
      void playSound("success");
    } catch (error) {
      void playSound("error");
      throw error;
    }
  };

  const renomearTitulo = async (atual: ItemLista) => {
    const novoTitulo = await pedirTexto({
      titulo: "Editar título do áudio",
      mensagem: "Você pode personalizar o título sugerido pela IA quando quiser.",
      rotulo: "Título do áudio",
      valorInicial: atual.nomeOriginal,
      textoConfirmar: "Salvar título",
      placeholder: "Digite o novo título",
    });

    if (!novoTitulo || novoTitulo === atual.nomeOriginal) return;

    try {
      const atualizado = await editarAudio(atual.id, novoTitulo);
      atualizarItemLocal(atual.id, { nomeOriginal: atualizado.nomeOriginal });
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso(`Título alterado para "${atualizado.nomeOriginal}".`, "Título atualizado");
      void playSound("success");
    } catch (error) {
      notificarErro(
        mensagemDeErro(error, "Erro ao atualizar o título."),
        "Não foi possível renomear"
      );
      void playSound("error");
    }
  };

  const salvarDescricao = async (atual: ItemLista) => {
    setSalvandoDescricao(true);
    try {
      const atualizado = await editarAudio(
        atual.id,
        undefined,
        descricaoDraft.trim() || null
      );
      atualizarItemLocal(atual.id, {
        descricao: atualizado.descricao ?? null,
      });
      setEditandoDescricao(false);
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso("Descrição salva com sucesso.", "Descrição atualizada");
      void playSound("success");
    } catch (error) {
      notificarErro(
        mensagemDeErro(error, "Erro ao salvar a descrição."),
        "Não foi possível salvar"
      );
      void playSound("error");
    } finally {
      setSalvandoDescricao(false);
    }
  };

  const executarAnaliseIA = async (atual: ItemLista) => {
    setAnalisandoIA(true);
    try {
      const atualizado = await analisarAudioComIA(atual.id, true);
      atualizarItemLocal(atual.id, {
        nomeOriginal: atualizado.nomeOriginal,
        descricao: atualizado.descricao ?? null,
      });
      setEditandoDescricao(false);
      window.dispatchEvent(new Event("audios:atualizados"));
      sucesso(
        `Título e descrição atualizados para "${atualizado.nomeOriginal}".`,
        "Análise da IA concluída"
      );
      void playSound("success");
    } catch (error) {
      notificarErro(
        mensagemDeErro(error, "Erro ao analisar o áudio com IA."),
        "Falha na análise de IA"
      );
      void playSound("error");
    } finally {
      setAnalisandoIA(false);
    }
  };

  const selecionar = (id: string) => {
    setErroExclusao(null);
    onSelecionarAudio(id);
  };

  const cabecalho = (atual?: ItemLista, tituloFallback?: string) => (
    <div className={styles.cabecalho}>
      <div className={styles.cabecalhoTitulo}>
        <GlassBadge tone="indigo" className={styles.rotulando}>
          Rotulando
        </GlassBadge>
        {atual || tituloFallback ? (
          <h2 className={styles.nome} title={atual?.nomeOriginal ?? tituloFallback}>
            {atual?.nomeOriginal ?? tituloFallback}
          </h2>
        ) : (
          <GlassSkeleton className="h-4 w-48" />
        )}
        {atual && (
          <GlassButton
            type="button"
            variant="ghost"
            size="sm"
            disabled={analisandoIA}
            onClick={() => void renomearTitulo(atual)}
            aria-label="Editar título do áudio"
            className="shrink-0"
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
            Editar título
          </GlassButton>
        )}
      </div>
      <GlassButton
        type="button"
        variant="ghost"
        size="sm"
        onClick={onFechar}
        aria-label="Fechar rotulação"
      >
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
        Fechar
      </GlassButton>
    </div>
  );

  if (erroLista) {
    return (
      <div className={styles.workspace}>
        {cabecalho()}
        <div
          role="alert"
          className="liquid-glass liquid-tint-danger flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm text-red-700"
        >
          <span className="min-w-0">{erroLista}</span>
          <GlassButton
            type="button"
            variant="danger"
            size="sm"
            onClick={() => {
              setErroLista(null);
              window.dispatchEvent(new Event("audios:atualizados"));
            }}
          >
            Tentar novamente
          </GlassButton>
        </div>
      </div>
    );
  }

  if (!lista) {
    return (
      <div className={styles.workspace} aria-busy="true">
        <span className="sr-only" role="status">
          Carregando áudios...
        </span>
        {cabecalho()}
        <div className={styles.espectroWrapper} aria-hidden="true">
          <GlassSkeleton className="w-[52px] rounded-2xl" />
          <GlassSkeleton dark className="flex-1 min-h-40 rounded-2xl" />
        </div>
        <GlassView
          className="flex items-center gap-3 rounded-2xl px-3 py-2.5"
          aria-hidden="true"
        >
          <GlassSkeleton className="h-9 w-9 rounded-full" />
          <GlassSkeleton className="h-2.5 flex-1" />
          <GlassSkeleton className="h-2.5 w-24" />
        </GlassView>
        <GlassView
          className="space-y-2.5 rounded-2xl px-3.5 py-3"
          aria-hidden="true"
        >
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <GlassSkeleton key={i} className="h-7 rounded-xl" />
            ))}
          </div>
          <GlassSkeleton className="h-7 rounded-xl" />
          <div className="grid grid-cols-3 gap-2">
            <GlassSkeleton className="h-8 rounded-xl" />
            <GlassSkeleton className="h-8 rounded-xl" />
            <GlassSkeleton className="h-8 rounded-xl" />
          </div>
        </GlassView>
      </div>
    );
  }

  const indice = lista.findIndex((a) => a.id === audioId);
  if (indice === -1) {
    return (
      <div className={styles.workspace}>
        {cabecalho(undefined, "Áudio indisponível")}
        <GlassView className="rounded-2xl">
          <GlassEmptyState
            icon={
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                  d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
            title="Áudio não encontrado"
            description="Ele pode ter sido excluído ou renomeado em outra tela. Escolha outro arquivo na lista ao lado."
            action={
              <GlassButton type="button" variant="secondary" onClick={onFechar}>
                Voltar para o envio
              </GlassButton>
            }
          />
        </GlassView>
      </div>
    );
  }

  const atual = lista[indice];

  const vizinho = (passo: 1 | -1, apenasSemRotulo: boolean): string | null => {
    for (let i = indice + passo; i >= 0 && i < lista.length; i += passo) {
      if (!apenasSemRotulo || lista[i].totalRotulos === 0) return lista[i].id;
    }
    return null;
  };

  const aoTerminarAudio = () => {
    if (!avancarAuto) return;
    const destino =
      destinoAuto === "proximo" ? vizinho(1, false) : vizinho(1, true);
    if (!destino) {
      info(
        destinoAuto === "proximo"
          ? "Este é o último áudio da lista."
          : "Não há mais áudios sem rótulo depois deste.",
        "Fim da fila"
      );
      return;
    }
    const nome = lista.find((a) => a.id === destino)?.nomeOriginal;
    info(
      nome ? `Abrindo "${nome}".` : "Abrindo o próximo áudio.",
      "Áudio concluído"
    );
    selecionar(destino);
  };

  return (
    <div className={styles.workspace}>
      {cabecalho(atual)}

      {/* Card Liquid Glass: Descrição completa gerada pelo Agente de IA */}
      <GlassView className={styles.iaCard}>
        <div className={styles.iaTopo}>
          <div className={styles.iaTituloGrupo}>
            <GlassBadge tone="cyan">IA</GlassBadge>
            <span className={styles.iaTitulo}>Descrição do Conteúdo</span>
          </div>

          <div className={styles.iaAcoes}>
            {!editandoDescricao && (
              <GlassButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={analisandoIA}
                onClick={() => {
                  setDescricaoDraft(atual.descricao ?? "");
                  setEditandoDescricao(true);
                }}
              >
                Editar descrição
              </GlassButton>
            )}
            <GlassButton
              type="button"
              variant="primary"
              size="sm"
              disabled={analisandoIA || salvandoDescricao}
              aria-busy={analisandoIA}
              onClick={() => void executarAnaliseIA(atual)}
            >
              <svg
                className={`h-3.5 w-3.5 ${analisandoIA ? "animate-spin" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                {analisandoIA ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.8}
                    d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"
                  />
                )}
              </svg>
              {analisandoIA
                ? "Analisando..."
                : atual.descricao
                  ? "Reanalisar com IA"
                  : "Analisar com IA"}
            </GlassButton>
          </div>
        </div>

        {editandoDescricao ? (
          <div className={styles.iaEditor}>
            <textarea
              value={descricaoDraft}
              disabled={salvandoDescricao}
              onChange={(e) => setDescricaoDraft(e.target.value)}
              rows={3}
              placeholder="Descreva o conteúdo identificado neste áudio..."
              aria-label="Descrição completa do áudio"
              className={`liquid-input ${styles.iaTextarea}`}
            />
            <div className={styles.iaAcoes}>
              <GlassButton
                type="button"
                variant="indigo"
                size="sm"
                disabled={salvandoDescricao}
                onClick={() => void salvarDescricao(atual)}
              >
                {salvandoDescricao ? "Salvando..." : "Salvar descrição"}
              </GlassButton>
              <GlassButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={salvandoDescricao}
                onClick={() => setEditandoDescricao(false)}
              >
                Cancelar
              </GlassButton>
            </div>
          </div>
        ) : atual.descricao ? (
          <div className={styles.iaConteudo}>
            <p
              className={`${styles.iaDescricao} ${
                descricaoExpandida ? styles.iaDescricaoExpandida : ""
              }`}
            >
              {atual.descricao}
            </p>
            {atual.descricao.length > 220 && (
              <button
                type="button"
                onClick={() => setDescricaoExpandida((prev) => !prev)}
                className={styles.botaoLink}
              >
                {descricaoExpandida ? "Mostrar menos" : "Ver descrição completa"}
              </button>
            )}
          </div>
        ) : (
          <p className={styles.iaVazio}>
            Este áudio ainda não possui descrição da IA. Clique em &quot;Analisar
            com IA&quot; para gerar o título e a descrição completa automaticamente.
          </p>
        )}
      </GlassView>

      <VisualizadorAudio
        key={atual.id}
        audioUrl={montarUrlAudio(atual.caminhoServidor)}
        rotulos={rotulos ?? []}
        regiaoNova={regiaoNova}
        rotuloSelecionadoId={rotuloEmEdicao?.id ?? null}
        onMarcarRegiao={(regiao) =>
          setSelecao({ audioId, regiaoNova: regiao, rotuloId: null })
        }
        onSelecionarRotulo={(r) =>
          setSelecao({ audioId, regiaoNova: null, rotuloId: r.id })
        }
        onFimAudio={aoTerminarAudio}
        repeticaoBloqueada={avancarAuto}
      />

      <FormularioRotulacao
        audios={lista.map((a) => ({ id: a.id, nome: a.nomeOriginal }))}
        audioAtualId={atual.id}
        anteriorId={vizinho(-1, false)}
        proximoId={vizinho(1, false)}
        anteriorNaoRotuladoId={vizinho(-1, true)}
        proximoNaoRotuladoId={vizinho(1, true)}
        onSelecionarAudio={selecionar}
        regiaoNova={regiaoNova}
        rotuloEmEdicao={rotuloEmEdicao}
        onAdicionar={adicionar}
        onAtualizar={atualizar}
        onExcluir={(r) => void remover(r)}
        onLimparSelecao={() => setSelecao(null)}
        avancarAuto={avancarAuto}
        onAvancarAutoChange={setAvancarAuto}
        destinoAuto={destinoAuto}
        onDestinoAutoChange={setDestinoAuto}
      />

      <PainelRotulos
        rotulos={rotulos}
        erro={mensagemErroRotulos}
        idExcluindo={idExcluindo}
        onRemover={(r) => void remover(r)}
      />
    </div>
  );
}