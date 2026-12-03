import type { ChatMensagem } from "../types.ts";

export const MAX_TAMANHO_MENSAGEM = 1000;

export function validarTextoMensagem(texto: string): string | null {
  const limpo = texto.trim();
  if (!limpo) return null;
  return limpo.length > MAX_TAMANHO_MENSAGEM
    ? limpo.slice(0, MAX_TAMANHO_MENSAGEM)
    : limpo;
}

export function validarCoordenadasChat(
  latitude: number,
  longitude: number,
): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function urlMapaLocalizacao(
  latitude: number,
  longitude: number,
): string {
  const lat = Number(latitude).toFixed(6);
  const lng = Number(longitude).toFixed(6);
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function formatarHoraMensagem(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  return data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatarTempoLista(
  iso: string,
  agora: Date = new Date(),
): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";

  const diffMin = Math.floor((agora.getTime() - data.getTime()) / 60_000);
  if (diffMin < 1) return "Agora";

  const mesmoDia =
    data.getFullYear() === agora.getFullYear() &&
    data.getMonth() === agora.getMonth() &&
    data.getDate() === agora.getDate();
  if (mesmoDia) {
    return formatarHoraMensagem(iso);
  }

  const ontem = new Date(agora);
  ontem.setDate(agora.getDate() - 1);
  const foiOntem =
    data.getFullYear() === ontem.getFullYear() &&
    data.getMonth() === ontem.getMonth() &&
    data.getDate() === ontem.getDate();
  if (foiOntem) return "Ontem";

  return data.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
}

export function mesclarMensagens(
  atuais: ChatMensagem[],
  novas: ChatMensagem[],
): ChatMensagem[] {
  const mapa = new Map<string, ChatMensagem>();
  for (const m of atuais) mapa.set(m.id, m);
  for (const m of novas) mapa.set(m.id, m);

  return [...mapa.values()].sort((a, b) => {
    const diff =
      new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}
