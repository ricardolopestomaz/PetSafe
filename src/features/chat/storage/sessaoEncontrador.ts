import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

import { normalizarCodigo } from "@/features/medalhas/domain/codigoMedalha";
import type { SessaoChatLocal } from "@/features/chat/types";

const PREFIXO = "petsafe:chat:";

function chaveParaCodigo(codigoMedalha: string): string {
  const codigo = normalizarCodigo(codigoMedalha) || codigoMedalha.trim().toUpperCase();
  return `${PREFIXO}${codigo}`;
}

export async function salvarSessaoChatLocal(
  codigoMedalha: string,
  sessao: SessaoChatLocal,
): Promise<void> {
  const chave = chaveParaCodigo(codigoMedalha);
  const serializado = JSON.stringify(sessao);

  if (Platform.OS === "web") {
    try {
      window.localStorage?.setItem(chave, serializado);
    } catch {
      // Modo privado / storage bloqueado: ignora sem travar o chat
    }
    return;
  }

  try {
    await AsyncStorage.setItem(chave, serializado);
  } catch {
    // Ignora falha de escrita no armazenamento local
  }
}

export async function carregarSessaoChatLocal(
  codigoMedalha: string,
): Promise<SessaoChatLocal | null> {
  const chave = chaveParaCodigo(codigoMedalha);
  let bruto: string | null = null;

  if (Platform.OS === "web") {
    try {
      bruto = window.localStorage?.getItem(chave) ?? null;
    } catch {
      return null;
    }
  } else {
    try {
      bruto = await AsyncStorage.getItem(chave);
    } catch {
      return null;
    }
  }

  if (!bruto) return null;

  try {
    const parsed = JSON.parse(bruto);
    if (
      parsed &&
      typeof parsed.conversaId === "string" &&
      parsed.conversaId.length > 0 &&
      typeof parsed.tokenAcesso === "string" &&
      parsed.tokenAcesso.length > 0
    ) {
      return {
        conversaId: parsed.conversaId,
        tokenAcesso: parsed.tokenAcesso,
        encontradorNome:
          typeof parsed.encontradorNome === "string"
            ? parsed.encontradorNome
            : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function limparSessaoChatLocal(
  codigoMedalha: string,
): Promise<void> {
  const chave = chaveParaCodigo(codigoMedalha);

  if (Platform.OS === "web") {
    try {
      window.localStorage?.removeItem(chave);
    } catch {
      // Ignora
    }
    return;
  }

  try {
    await AsyncStorage.removeItem(chave);
  } catch {
    // Ignora
  }
}
