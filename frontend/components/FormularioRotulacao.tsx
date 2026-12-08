"use client";

import { FormEvent, useId, useState } from "react";
import styles from "./rotulacao.module.css";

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
}

type DestinoAuto = "proximo" | "proximoSemRotulo";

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
}: FormularioRotulacaoProps) {
  const uid = useId();
  const idAudio = `${uid}-audio`;
  const idTexto = `${uid}-texto`;
  const idTipo = `${uid}-tipo`;
  const idCerteza = `${uid}-certeza`;
  const idCompleto = `${uid}-completo`;
  const idComentario = `${uid}-comentario`;

  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState<TipoVocalizacao>("chamado");
  const [certeza, setCerteza] = useState<CertezaIdentificacao>("certa");
  const [completo, setCompleto] = useState<CompletudeRotulacao>("completo");
  const [comentario, setComentario] = useState("");
  const [avancarAuto, setAvancarAuto] = useState(false);
  const [destinoAuto, setDestinoAuto] = useState<DestinoAuto>("proximoSemRotulo");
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

      if (!rotuloEmEdicao && avancarAuto) {
        const destino =
          destinoAuto === "proximo" ? proximoId : proximoNaoRotuladoId;
        if (destino) onSelecionarAudio(destino);
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao adicionar o rótulo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(e) => void enviar(e)}>
      <div className={styles.nav}>
        <button
          type="button"
          className={styles.navBtn}
          disabled={!anteriorNaoRotuladoId}
          onClick={() => anteriorNaoRotuladoId && onSelecionarAudio(anteriorNaoRotuladoId)}
        >
          ⏮ Anterior sem rótulo
        </button>
        <button
          type="button"
          className={styles.navBtn}
          disabled={!anteriorId}
          onClick={() => anteriorId && onSelecionarAudio(anteriorId)}
        >
          ◀ Anterior
        </button>
        <button
          type="button"
          className={styles.navBtn}
          disabled={!proximoId}
          onClick={() => proximoId && onSelecionarAudio(proximoId)}
        >
          Próximo ▶
        </button>
        <button
          type="button"
          className={styles.navBtn}
          disabled={!proximoNaoRotuladoId}
          onClick={() => proximoNaoRotuladoId && onSelecionarAudio(proximoNaoRotuladoId)}
        >
          Próximo sem rótulo ⏭
        </button>
      </div>

      {}
      <div
        className={`${styles.selecao} ${
          erro ? styles.selecaoErro : !rotuloEmEdicao && !regiaoNova ? styles.selecaoVazia : ""
        }`}
        role={erro ? "alert" : undefined}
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
            className={styles.input}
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
            className={styles.input}
            value={texto}
            placeholder="Ex.: espécie ou som"
            autoComplete="off"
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
            className={styles.input}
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
            className={styles.input}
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
            className={styles.input}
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
            className={styles.input}
            value={comentario}
            placeholder="Opcional"
            autoComplete="off"
            disabled={enviando}
            onChange={(e) => setComentario(e.target.value)}
          />
        </div>

        <div className={styles.acao}>
          {rotuloEmEdicao ? (
            <button
              type="button"
              className={styles.botaoPerigo}
              disabled={enviando}
              onClick={() => onExcluir(rotuloEmEdicao)}
            >
              Excluir
            </button>
          ) : (
            <>
              <label className={styles.auto}>
                <input
                  type="checkbox"
                  checked={avancarAuto}
                  onChange={(e) => setAvancarAuto(e.target.checked)}
                />
                Avançar
              </label>
              <select
                className={styles.selectPequeno}
                aria-label="Para onde avançar depois de adicionar"
                value={destinoAuto}
                disabled={!avancarAuto}
                onChange={(e) => setDestinoAuto(e.target.value as DestinoAuto)}
              >
                <option value="proximoSemRotulo">Próx. sem rótulo</option>
                <option value="proximo">Próximo</option>
              </select>
            </>
          )}
          <button
            type="submit"
            className={styles.adicionar}
            disabled={enviando || !texto.trim()}
          >
            {enviando
              ? rotuloEmEdicao
                ? "Salvando..."
                : "Adicionando..."
              : rotuloEmEdicao
                ? "Salvar alterações"
                : "Adicionar rótulo"}
          </button>
        </div>
      </div>

    </form>
  );
}