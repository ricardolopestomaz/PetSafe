import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { codigoValido, extrairCodigoMedalha, normalizarCodigo } from '@/features/medalhas/domain/codigoMedalha';
import { descreverFalha, descreverFalhaDeEscrita } from '@/features/medalhas/services/falhas';
import { repositorioDeMedalhas } from '@/features/medalhas/services/fonteSupabase';
import type { RepositorioDeMedalhas } from '@/features/medalhas/services/medalhasRepositorio';
import { listarMeusPets, type Pet } from '@/services/pets';

export type ListaDePets =
  | { situacao: 'carregando' }
  | { situacao: 'falhou'; mensagem: string }
  | { situacao: 'pronta'; pets: Pet[] };

/** Etapas do vínculo: ler o QR, confirmar, gravar no servidor, concluído. */
export type EtapaDoVinculo =
  | { etapa: 'lendo'; aviso: string | null }
  | { etapa: 'confirmando'; codigo: string; erro: string | null }
  | { etapa: 'vinculando'; codigo: string }
  | { etapa: 'vinculada'; codigo: string; petId: string; petNome: string };

const TEMPO_DO_AVISO_MS = 2500;

export function useVincularMedalha(
  petIdDaRota: string | undefined,
  repositorio: RepositorioDeMedalhas = repositorioDeMedalhas,
) {
  const [lista, setLista] = useState<ListaDePets>({ situacao: 'carregando' });
  const [tentativa, setTentativa] = useState(0);
  const [petEscolhido, setPetEscolhido] = useState<string | null>(null);
  const [etapa, setEtapa] = useState<EtapaDoVinculo>({ etapa: 'lendo', aviso: null });

  // O leitor dispara várias vezes por segundo com o mesmo QR na frente da câmera.
  const leituraTravada = useRef(false);
  const vinculoEmAndamento = useRef(false);
  const relogioDoAviso = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const controle = new AbortController();
    listarMeusPets()
      .then((pets) => {
        if (!controle.signal.aborted) setLista({ situacao: 'pronta', pets });
      })
      .catch((erro: unknown) => {
        if (controle.signal.aborted) return;
        console.warn('Falha ao carregar os pets:', erro);
        setLista({ situacao: 'falhou', mensagem: descreverFalha(erro) });
      });
    return () => controle.abort();
  }, [tentativa]);

  useEffect(
    () => () => {
      if (relogioDoAviso.current) clearTimeout(relogioDoAviso.current);
    },
    [],
  );

  const pets = lista.situacao === 'pronta' ? lista.pets : [];
  // Sem escolha explícita, vale o pet que veio na rota, depois o primeiro.
  const petSelecionado =
    pets.find((p) => p.id === petEscolhido) ??
    pets.find((p) => p.id === petIdDaRota) ??
    pets[0] ??
    null;

  function recarregarPets() {
    setLista({ situacao: 'carregando' });
    setTentativa((atual) => atual + 1);
  }

  function avisarLeituraInvalida(aviso: string) {
    setEtapa({ etapa: 'lendo', aviso });
    if (relogioDoAviso.current) clearTimeout(relogioDoAviso.current);
    relogioDoAviso.current = setTimeout(() => {
      setEtapa((atual) => (atual.etapa === 'lendo' ? { etapa: 'lendo', aviso: null } : atual));
      leituraTravada.current = false;
    }, TEMPO_DO_AVISO_MS);
  }

  /** Conteúdo lido pela câmera. */
  function receberLeitura(conteudo: string) {
    if (leituraTravada.current || etapa.etapa !== 'lendo') return;
    leituraTravada.current = true;

    const codigo = extrairCodigoMedalha(conteudo);
    if (!codigo) {
      avisarLeituraInvalida('Este QR Code não é de uma medalha PetSafe.');
      return;
    }
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setEtapa({ etapa: 'confirmando', codigo, erro: null });
  }

  /** Código digitado à mão. Devolve a mensagem de erro do campo, se houver. */
  function receberCodigoDigitado(texto: string): string | null {
    const codigo = normalizarCodigo(texto);
    if (!codigoValido(codigo)) {
      return 'Use de 4 a 64 letras, números, hífen ou sublinhado.';
    }
    leituraTravada.current = true;
    setEtapa({ etapa: 'confirmando', codigo, erro: null });
    return null;
  }

  function escolherPet(id: string) {
    setPetEscolhido(id);
  }

  function lerDeNovo() {
    leituraTravada.current = false;
    setEtapa({ etapa: 'lendo', aviso: null });
  }

  async function vincular() {
    if (vinculoEmAndamento.current) return;
    if (etapa.etapa !== 'confirmando' || !petSelecionado) return;
    const { codigo } = etapa;
    const pet = petSelecionado;

    vinculoEmAndamento.current = true;
    setEtapa({ etapa: 'vinculando', codigo });
    try {
      await repositorio.vincular(codigo, pet.id);
      setEtapa({ etapa: 'vinculada', codigo, petId: pet.id, petNome: pet.nome });
    } catch (erro) {
      console.warn('Falha ao vincular a medalha:', erro);
      // Vincular o mesmo código ao mesmo pet dá o mesmo resultado: é repetível.
      const { mensagem } = descreverFalhaDeEscrita(erro, {
        repetivel: true,
        oQue: 'a medalha foi vinculada',
      });
      setEtapa({ etapa: 'confirmando', codigo, erro: mensagem });
    } finally {
      vinculoEmAndamento.current = false;
    }
  }

  return {
    lista,
    pets,
    petSelecionado,
    etapa,
    recarregarPets,
    escolherPet,
    receberLeitura,
    receberCodigoDigitado,
    lerDeNovo,
    vincular,
  };
}
