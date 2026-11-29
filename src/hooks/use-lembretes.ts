import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { Lembrete } from "@/@types/notificacoes";
import { definirConclusao, listarLembretes } from "@/services/lembretes";
import { sincronizarLembretesLocais } from "@/services/notificacoesAparelho";

/** Lembretes do tutor logado (opcionalmente de um pet); recarrega ao voltar à tela. */
export function useLembretes(petId?: string) {
  const [lembretes, setLembretes] = useState<Lembrete[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [alterando, setAlterando] = useState<string | null>(null);
  const carregouUmaVez = useRef(false);

  const carregar = useCallback(async () => {
    if (!carregouUmaVez.current) setCarregando(true);
    setErro(null);
    try {
      setLembretes(await listarLembretes(petId));
    } catch (e: any) {
      setErro(e?.message || "Não foi possível carregar os lembretes.");
    } finally {
      carregouUmaVez.current = true;
      setCarregando(false);
    }
  }, [petId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  // Marca/desmarca como concluído (otimista; desfaz se o banco recusar)
  const alternarConclusao = useCallback(async (lembrete: Lembrete) => {
    const novo = !lembrete.concluido;
    setAlterando(lembrete.id);
    setLembretes((lista) =>
      lista.map((l) => (l.id === lembrete.id ? { ...l, concluido: novo } : l)),
    );
    try {
      const salvo = await definirConclusao(lembrete.id, novo);
      setLembretes((lista) =>
        lista.map((l) => (l.id === salvo.id ? salvo : l)),
      );
      // Concluído não deve mais tocar; reaberto volta a ser agendado
      sincronizarLembretesLocais();
      return null;
    } catch (e: any) {
      setLembretes((lista) =>
        lista.map((l) => (l.id === lembrete.id ? lembrete : l)),
      );
      return (e?.message as string) || "Não foi possível atualizar o lembrete.";
    } finally {
      setAlterando(null);
    }
  }, []);

  return {
    lembretes,
    carregando,
    erro,
    alterando,
    recarregar: carregar,
    alternarConclusao,
  };
}
