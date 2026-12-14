"use client";

import { FormEvent, useId, useState } from "react";
import styles from "./rotulacao.module.css";
import { GlassButton, GlassSwitch } from "@/components/expo-glass-effect";

import {
  formatarRegiao,
  temRegiao,
  type CertezaIdentificacao,
  type CompletudeRotulacao,
  type DadosRotulo,
  type RegiaoEspectrograma,
  type RotuloRegistro,
  type TipoVocalizacao,
} from "@/services/rotuloService";

export type {
  CertezaIdentificacao,
  CompletudeRotulacao,
  DadosRotulo,
  TipoVocalizacao,
};

export interface OpcaoAudio {
  id: string;
  nome: string;
}

interface FormularioRotulacaoProps {
  audios: OpcaoAudio[];
  audioAtualId: string;
  anteriorId: string | null;
  proximoId: string | null;
  anteriorNaoRotuladoId: string | null;
  proximoNaoRotuladoId: string | null;
  onSelecionarAudio: (id: string) => void;
  regiaoNova: RegiaoEspectrograma | null;
  rotuloEmEdicao: RotuloRegistro | null;
  onAdicionar: (
    dados: DadosRotulo,
    regiao?: RegiaoEspectrograma
  ) => Promise<void>;
  onAtualizar: (id: string, dados: DadosRotulo) => Promise<void>;
  onExcluir: (rotulo: RotuloRegistro) => void;
  onLimparSelecao: () => void;
  avancarAuto: boolean;
  onAvancarAutoChange: (valor: boolean) => void;
  destinoAuto: DestinoAuto;
  onDestinoAutoChange: (valor: DestinoAuto) => void;
}

export type DestinoAuto = "proximo" | "proximoSemRotulo";

export default function FormularioRotulacao({
  audios,
  audioAtualId,
  anteriorId,
  proximoId,
  anteriorNaoRotuladoId,
  proximoNaoRotuladoId,
  onSelecionarAudio,
  regiaoNova,
  rotuloEmEdicao,
  onAdicionar,
  onAtualizar,
  onExcluir,
  onLimparSelecao,
  avancarAuto,
  onAvancarAutoChange,
  destinoAuto,
  onDestinoAutoChange,
}: FormularioRotulacaoProps) {
  const uid = useId();
  const idAudio = `${uid}-audio`;
  const idTexto = `${uid}-texto`;
  const idTipo = `${uid}-tipo`;
  const idCerteza = `${uid}-certeza`;
  const idCompleto = `${uid}-completo`;
  const idComentario = `${uid}-comentario`;
  const idAvancar = `${uid}-avancar`;

  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState<TipoVocalizacao>("chamado");
  const [certeza, setCerteza] = useState<CertezaIdentificacao>("certa");
  const [completo, setCompleto] = useState<CompletudeRotulacao>("completo");
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [audioAnterior, setAudioAnterior] = useState(audioAtualId);
  if (audioAnterior !== audioAtualId) {
    setAudioAnterior(audioAtualId);
    setTexto("");
    setComentario("");
    setErro(null);
  }

  const idEdicao = rotuloEmEdicao?.id ?? null;
  const [idEdicaoAnterior, setIdEdicaoAnterior] = useState<string | null>(idEdicao);
  if (idEdicaoAnterior !== idEdicao) {
    setIdEdicaoAnterior(idEdicao);
    setErro(null);
    if (rotuloEmEdicao) {
      setTexto(rotuloEmEdicao.texto);
      setTipo(rotuloEmEdicao.tipo);
      setCerteza(rotuloEmEdicao.certeza);
      setCompleto(rotuloEmEdicao.completo);
      setComentario(rotuloEmEdicao.comentario);
    } else {
      setTexto("");
      setComentario("");
    }
  }

  const enviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const textoLimpo = texto.trim();
    if (!textoLimpo || enviando) return;

    setErro(null);
    setEnviando(true);
    try {
      const dados: DadosRotulo = {
        texto: textoLimpo,
        tipo,
        certeza,
        completo,
        comentario: comentario.trim(),
      };
      if (rotuloEmEdicao) {
        await onAtualizar(rotuloEmEdicao.id, dados);
      } else {
        await onAdicionar(dados, regiaoNova ?? undefined);
      }
      setTexto("");
      setComentario("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao adicionar o rótulo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form
      className={`liquid-glass ${styles.form}`}
      aria-label="Formulário de rotulação"
      onSubmit={(e) => void enviar(e)}
    >
      <nav className={styles.nav} aria-label="Navegar entre áudios">
        <GlassButton
          type="button"
          variant="secondary"
          size="sm"
          className={styles.navBtn}
          disabled={!anteriorNaoRotuladoId}
          onClick={() => anteriorNaoRotuladoId && onSelecionarAudio(anteriorNaoRotuladoId)}
        >
          <span aria-hidden="true">⏮</span> Anterior sem rótulo
        </GlassButton>
        <GlassButton
          type="button"
          variant="secondary"
          size="sm"
          className={styles.navBtn}
          disabled={!anteriorId}
          onClick={() => anteriorId && onSelecionarAudio(anteriorId)}
        >
          <span aria-hidden="true">◀</span> Anterior
        </GlassButton>
        <GlassButton
          type="button"
          variant="secondary"
          size="sm"
          className={styles.navBtn}
          disabled={!proximoId}
          onClick={() => proximoId && onSelecionarAudio(proximoId)}
        >
          Próximo <span aria-hidden="true">▶</span>
        </GlassButton>
        <GlassButton
          type="button"
          variant="secondary"
          size="sm"
          className={styles.navBtn}
          disabled={!proximoNaoRotuladoId}
          onClick={() => proximoNaoRotuladoId && onSelecionarAudio(proximoNaoRotuladoId)}
        >
          Próximo sem rótulo <span aria-hidden="true">⏭</span>
        </GlassButton>
      </nav>

      {}
      <div
        className={`${styles.selecao} ${
          erro ? styles.selecaoErro : !rotuloEmEdicao && !regiaoNova ? styles.selecaoVazia : ""
        }`}
        role={erro ? "alert" : "status"}
      >
        <span className={styles.selecaoTexto}>
          {erro
            ? erro
            : rotuloEmEdicao
              ? `Editando "${rotuloEmEdicao.texto}"${
                  temRegiao(rotuloEmEdicao)
                    ? ` · ${formatarRegiao(rotuloEmEdicao)}`
                    : ""
                }`
              : regiaoNova
                ? `Caixinha marcada · ${formatarRegiao(regiaoNova)}`
                : "Arraste no espectrograma para marcar um pio"}
        </span>
        {!erro && (rotuloEmEdicao || regiaoNova) && (
          <button
            type="button"
            className={styles.botaoLink}
            disabled={enviando}
            onClick={onLimparSelecao}
          >
            {rotuloEmEdicao ? "Cancelar edição" : "Remover caixinha"}
          </button>
        )}
      </div>

      <div className={styles.grade}>
        <div className={`${styles.campo} ${styles.audio}`}>
          <label className={styles.etiqueta} htmlFor={idAudio}>
            Áudio
          </label>
          <select
            id={idAudio}
            className={`liquid-input ${styles.input}`}
            value={audioAtualId}
            onChange={(e) => onSelecionarAudio(e.target.value)}
          >
            {audios.map((audio) => (
              <option key={audio.id} value={audio.id}>
                {audio.nome}
              </option>
            ))}
          </select>
        </div>

        <div className={`${styles.campo} ${styles.rotulo}`}>
          <label className={styles.etiqueta} htmlFor={idTexto}>
            Rótulo
          </label>
          <input
            id={idTexto}
            type="text"
            className={`liquid-input ${styles.input}`}
            value={texto}
            placeholder="Ex.: espécie ou som"
            autoComplete="off"
            data-campo-rotulo=""
            disabled={enviando}
            onChange={(e) => setTexto(e.target.value)}
          />
        </div>

        <div className={`${styles.campo} ${styles.tipo}`}>
          <label className={styles.etiqueta} htmlFor={idTipo}>
            Tipo
          </label>
          <select
            id={idTipo}
            className={`liquid-input ${styles.input}`}
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoVocalizacao)}
          >
            <option value="chamado">Chamado</option>
            <option value="canto">Canto</option>
          </select>
        </div>

        <div className={`${styles.campo} ${styles.certeza}`}>
          <label className={styles.etiqueta} htmlFor={idCerteza}>
            Identificação
          </label>
          <select
            id={idCerteza}
            className={`liquid-input ${styles.input}`}
            value={certeza}
            onChange={(e) => setCerteza(e.target.value as CertezaIdentificacao)}
          >
            <option value="certa">Certa</option>
            <option value="incerta">Incerta</option>
          </select>
        </div>

        <div className={`${styles.campo} ${styles.completo}`}>
          <label className={styles.etiqueta} htmlFor={idCompleto}>
            Rotulação
          </label>
          <select
            id={idCompleto}
            className={`liquid-input ${styles.input}`}
            value={completo}
            onChange={(e) => setCompleto(e.target.value as CompletudeRotulacao)}
          >
            <option value="completo">Completa</option>
            <option value="incompleto">Incompleta</option>
          </select>
        </div>

        <div className={`${styles.campo} ${styles.comentario}`}>
          <label className={styles.etiqueta} htmlFor={idComentario}>
            Comentários
          </label>
          <input
            id={idComentario}
            type="text"
            className={`liquid-input ${styles.input}`}
            value={comentario}
            placeholder="Opcional"
            autoComplete="off"
            disabled={enviando}
            onChange={(e) => setComentario(e.target.value)}
          />
        </div>

        <div className={styles.acao}>
          {rotuloEmEdicao ? (
            <GlassButton
              type="button"
              variant="danger"
              size="sm"
              className={styles.botaoPerigo}
              disabled={enviando}
              onClick={() => onExcluir(rotuloEmEdicao)}
            >
              Excluir
            </GlassButton>
          ) : (
            <>
              <div
                className={styles.auto}
                title="Quando o áudio terminar de tocar, abre o próximo automaticamente. Você pode adicionar quantos rótulos quiser antes disso."
              >
                <GlassSwitch
                  id={idAvancar}
                  checked={avancarAuto}
                  onChange={onAvancarAutoChange}
                  ariaLabel="Avançar para o próximo áudio quando este terminar de tocar"
                />
                <label htmlFor={idAvancar} className="cursor-pointer">
                  Avançar ao fim
                </label>
              </div>
              <select
                className={`liquid-input ${styles.selectPequeno}`}
                aria-label="Para onde avançar quando o áudio terminar"
                value={destinoAuto}
                disabled={!avancarAuto}
                onChange={(e) => onDestinoAutoChange(e.target.value as DestinoAuto)}
              >
                <option value="proximoSemRotulo">Próx. sem rótulo</option>
                <option value="proximo">Próximo</option>
              </select>
            </>
          )}
          <GlassButton
            type="submit"
            variant="primary"
            size="sm"
            className={styles.adicionar}
            disabled={enviando || !texto.trim()}
            aria-busy={enviando}
          >
            {enviando
              ? rotuloEmEdicao
                ? "Salvando..."
                : "Adicionando..."
              : rotuloEmEdicao
                ? "Salvar alterações"
                : "Adicionar rótulo"}
          </GlassButton>
        </div>
      </div>

    </form>
  );
}