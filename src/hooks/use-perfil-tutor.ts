import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { PerfilUsuarioDTO } from '@/@types/auth';
import * as AuthController from '@/controller/authController';

// Carrega o perfil do tutor autenticado (Supabase Auth + public.usuarios) e
// recarrega sempre que a tela volta ao foco (ex.: depois de salvar em /conta/editar).
export function usePerfilTutor() {
  const [perfil, setPerfil] = useState<PerfilUsuarioDTO | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [sessaoExpirada, setSessaoExpirada] = useState(false);
  const carregouUmaVez = useRef(false);

  const carregar = useCallback(async () => {
    // Só mostra o carregamento de tela cheia na primeira vez
    if (!carregouUmaVez.current) setCarregando(true);
    setErro(null);
    try {
      const dados = await AuthController.carregarUsuarioAtual();
      // null = não há sessão válida
      setSessaoExpirada(!dados);
      setPerfil(dados);
    } catch (e: any) {
      // Falha de comunicação: mantém o último perfil carregado (se houver)
      // e informa o erro, em vez de exibir dados incompletos.
      setErro(e?.message || 'Não foi possível carregar seu perfil.');
    } finally {
      carregouUmaVez.current = true;
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  return {
    perfil,
    setPerfil,
    carregando,
    erro,
    sessaoExpirada,
    recarregar: carregar,
  };
}
