import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import {
  descreverFalha,
  descreverFalhaDeEscrita,
  FalhaDeRede,
} from '@/features/medalhas/services/falhas';
import { repositorioDeMedalhas } from '@/features/medalhas/services/fonteSupabase';
import type { RepositorioDeMedalhas } from '@/features/medalhas/services/medalhasRepositorio';
import type { Medalha } from '@/features/medalhas/types';

/** "pronta" com medalha null = o pet não tem medalha ativa (resposta do servidor). */
export type MedalhaDoPet =
  | { situacao: 'carregando' }
  | { situacao: 'falhou'; mensagem: string }
  | { situacao: 'pronta'; medalha: Medalha | null };

export function useMedalhaDoPet(
  petId: string,
  repositorio: RepositorioDeMedalhas = repositorioDeMedalhas,
) {
  const [estado, setEstado] = useState<MedalhaDoPet>({ situacao: 'carregando' });
  const [desativando, setDesativando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const desativacaoEmAndamento = useRef(false);

  // A leitura em andamento; uma nova leitura cancela a anterior.
  const leituraAtual = useRef<AbortController | null>(null);

  const carregar = useCallback(() => {
    leituraAtual.current?.abort();
    const controle = new AbortController();
    leituraAtual.current = controle;
    repositorio
      .medalhaAtivaDoPet(petId, controle.signal)
      .then((medalha) => {
        if (!controle.signal.aborted) setEstado({ situacao: 'pronta', medalha });
      })
      .catch((erro: unknown) => {
        if (controle.signal.aborted) return;
        console.warn('Falha ao carregar a medalha do pet:', erro);
        setEstado({ situacao: 'falhou', mensagem: descreverFalha(erro) });
      });
    return controle;
  }, [petId, repositorio]);

  // Relê ao voltar para a tela (por exemplo, depois de vincular no scanner).
  useFocusEffect(
    useCallback(() => {
      const controle = carregar();
      return () => controle.abort();
    }, [carregar]),
  );

  function recarregar() {
    setEstado({ situacao: 'carregando' });
    carregar();
  }

  async function desativar() {
    if (desativacaoEmAndamento.current) return;
    if (estado.situacao !== 'pronta' || !estado.medalha) return;
    const medalha = estado.medalha;

    desativacaoEmAndamento.current = true;
    setDesativando(true);
    setAviso(null);
    try {
      await repositorio.desativar(medalha.id);
      setEstado({ situacao: 'pronta', medalha: null });
    } catch (erro) {
      console.warn('Falha ao desativar a medalha:', erro);
      // Desativar de novo deixa a medalha desativada: é repetível.
      const { mensagem } = descreverFalhaDeEscrita(erro, {
        repetivel: true,
        oQue: 'a medalha foi desativada',
      });
      // Sem resposta, o servidor pode ter desativado: a tela não afirma que não.
      setAviso(
        erro instanceof FalhaDeRede
          ? `Não deu para confirmar se a medalha foi desativada. ${mensagem}`
          : `A medalha não foi desativada. ${mensagem}`,
      );
    } finally {
      desativacaoEmAndamento.current = false;
      setDesativando(false);
    }
  }

  return { estado, recarregar, desativar, desativando, aviso, fecharAviso: () => setAviso(null) };
}
