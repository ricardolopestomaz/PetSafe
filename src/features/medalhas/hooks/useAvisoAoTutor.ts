import * as Location from 'expo-location';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';

import { localizacaoValida, montarAviso } from '@/features/medalhas/domain/aviso';
import { decidirPelaPermissao } from '@/features/medalhas/domain/permissao';
import { descreverFalhaDeEscrita } from '@/features/medalhas/services/falhas';
import { repositorioDeMedalhas } from '@/features/medalhas/services/fonteSupabase';
import type { RepositorioDeMedalhas } from '@/features/medalhas/services/medalhasRepositorio';
import type { Localizacao } from '@/features/medalhas/types';

/** Situação do envio da localização. A permissão negada tem situação própria,
 *  porque é uma decisão da pessoa, e não uma falha. */
export type EnvioDoAviso =
  | { situacao: 'parado' }
  | { situacao: 'localizando' }
  | { situacao: 'enviando' }
  | { situacao: 'enviado' }
  | { situacao: 'sem-permissao'; podePerguntarDeNovo: boolean }
  | { situacao: 'falhou'; mensagem: string; podeRepetir: boolean };

export function useAvisoAoTutor(
  codigo: string,
  repositorio: RepositorioDeMedalhas = repositorioDeMedalhas,
) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [envio, setEnvio] = useState<EnvioDoAviso>({ situacao: 'parado' });

  // O estado só muda na renderização seguinte; a ref trava o segundo toque na hora.
  const emAndamento = useRef(false);

  // Navegadores só liberam a localização em páginas https (ou localhost). Em http,
  // o pedido é recusado sem nem aparecer, e pareceria que a pessoa negou.
  const semConexaoSegura =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.isSecureContext === false;

  async function obterLocalizacao(): Promise<Localizacao | null> {
    const permissao = await Location.requestForegroundPermissionsAsync();
    const decisao = decidirPelaPermissao(permissao);
    if (decisao !== 'seguir') {
      setEnvio({ situacao: 'sem-permissao', podePerguntarDeNovo: decisao === 'explicar' });
      return null;
    }
    const posicao = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { latitude: posicao.coords.latitude, longitude: posicao.coords.longitude };
  }

  async function enviar() {
    if (emAndamento.current || semConexaoSegura) return;
    emAndamento.current = true;
    try {
      setEnvio({ situacao: 'localizando' });

      let localizacao: Localizacao | null;
      try {
        localizacao = await obterLocalizacao();
      } catch (erro) {
        console.warn('Falha ao obter a localização:', erro);
        setEnvio({
          situacao: 'falhou',
          mensagem: 'Não deu para obter sua localização. Confira se a localização do aparelho está ligada.',
          podeRepetir: true,
        });
        return;
      }
      if (!localizacao) return;
      if (!localizacaoValida(localizacao)) {
        setEnvio({ situacao: 'falhou', mensagem: 'A localização recebida é inválida.', podeRepetir: true });
        return;
      }

      setEnvio({ situacao: 'enviando' });
      try {
        await repositorio.avisarTutor(montarAviso(codigo, localizacao, { nome, telefone, mensagem }));
        setEnvio({ situacao: 'enviado' });
      } catch (erro) {
        console.warn('Falha ao enviar o aviso ao tutor:', erro);
        // Criar uma leitura não é repetível: sem resposta, ela pode ter sido gravada.
        const falha = descreverFalhaDeEscrita(erro, {
          repetivel: false,
          oQue: 'a localização chegou ao tutor',
        });
        setEnvio({ situacao: 'falhou', ...falha });
      }
    } finally {
      emAndamento.current = false;
    }
  }

  const ocupado = envio.situacao === 'localizando' || envio.situacao === 'enviando';

  return {
    campos: { nome, telefone, mensagem },
    setNome,
    setTelefone,
    setMensagem,
    envio,
    ocupado,
    semConexaoSegura,
    enviar,
  };
}
