"use client";

import React, { useRef, useState } from 'react';
import { GlassButton, GlassModal } from '@/components/expo-glass-effect';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (rotulo: string) => void;
  nomeAudio: string;
}

export default function ModalPreRotulacao({ isOpen, onClose, onConfirm, nomeAudio }: ModalProps) {
  const [rotulo, setRotulo] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <GlassModal
      open={isOpen}
      onClose={onClose}
      title="Pré-rotulação de Áudio"
      initialFocusRef={inputRef}
      icon={
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-5 5a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z" />
        </svg>
      }
      description={
        <>
          Upload de <strong className="text-slate-800">{nomeAudio}</strong> concluído com sucesso. Confirme os dados iniciais.
        </>
      }
      footer={
        <>
          <GlassButton type="button" variant="secondary" size="sm" onClick={onClose}>
            Cancelar
          </GlassButton>
          <GlassButton type="submit" form="pre-rotulacao-form" variant="indigo" size="sm">
            Confirmar
          </GlassButton>
        </>
      }
    >
      <form
        id="pre-rotulacao-form"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(rotulo);
        }}
      >
        <label htmlFor="pre-rotulacao-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
          Rótulo inicial
        </label>
        <input
          ref={inputRef}
          id="pre-rotulacao-input"
          type="text"
          value={rotulo}
          onChange={(e) => setRotulo(e.target.value)}
          className="liquid-input h-9 px-3 text-sm"
          placeholder="Ex: Entrevista 01"
        />
      </form>
    </GlassModal>
  );
}