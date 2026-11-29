import { useEffect, useState } from 'react';

import { codigoValido, normalizarCodigo } from '@/features/medalhas/domain/codigoMedalha';
import { descreverFalha } from '@/features/medalhas/services/falhas';
import { repositorioDeMedalhas } from '@/features/medalhas/services/fonteSupabase';
import type { RepositorioDeMedalhas } from '@/features/medalhas/services/medalhasRepositorio';
import type { PetPublico } from '@/features/medalhas/types';

/** A página pública está em uma de quatro situações. "não encontrada" é uma
 *  resposta do servidor; "falhou" é a falta de resposta. */
export type PaginaDaMedalha =
  | { situacao: 'carregando' }
  | { situacao: 'falhou'; mensagem: string }
  | { situacao: 'nao-encontrada' }
  | { situacao: 'pronta'; dados: PetPublico };

export function usePaginaDaMedalha(
  codigoDaRota: string | undefined,
  repositorio: RepositorioDeMedalhas = repositorioDeMedalhas,
) {
  const codigo = normalizarCodigo(codigoDaRota ?? '');
  const valido = codigoValido(codigo);

  const [pagina, setPagina] = useState<PaginaDaMedalha>({ situacao: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!valido) return;
    const controle = new AbortController();
    repositorio
      .petPublico(codigo, controle.signal)
      .then((dados) => {
        if (controle.signal.aborted) return;
        setPagina(dados ? { situacao: 'pronta', dados } : { situacao: 'nao-encontrada' });
      })
      .catch((erro: unknown) => {
        if (controle.signal.aborted) return;
        console.warn('Falha ao carregar a página da medalha:', erro);
        setPagina({ situacao: 'falhou', mensagem: descreverFalha(erro) });
      });
    return () => controle.abort();
  }, [codigo, valido, repositorio, tentativa]);

  function recarregar() {
    setPagina({ situacao: 'carregando' });
    setTentativa((atual) => atual + 1);
  }

  // Código fora do formato nem chega ao servidor.
  const situacaoFinal: PaginaDaMedalha = valido ? pagina : { situacao: 'nao-encontrada' };

  return { pagina: situacaoFinal, recarregar };
}
