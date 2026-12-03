import assert from "node:assert/strict";
import test from "node:test";

import {
  formatarTempoLista,
  MAX_TAMANHO_MENSAGEM,
  mesclarMensagens,
  urlMapaLocalizacao,
  validarCoordenadasChat,
  validarTextoMensagem,
} from "../../src/features/chat/domain/chatUtils.ts";

test("validarTextoMensagem remove espaços e corta no limite", () => {
  assert.equal(validarTextoMensagem("   "), null);
  assert.equal(validarTextoMensagem("  Oi, encontrei seu pet!  "), "Oi, encontrei seu pet!");

  const muitoGrande = "a".repeat(MAX_TAMANHO_MENSAGEM + 50);
  const normalizado = validarTextoMensagem(muitoGrande);
  assert.equal(normalizado?.length, MAX_TAMANHO_MENSAGEM);
});

test("validarCoordenadasChat aceita coordenadas válidas e rejeita inválidas", () => {
  assert.equal(validarCoordenadasChat(-23.55052, -46.633308), true);
  assert.equal(validarCoordenadasChat(90, -180), true);
  assert.equal(validarCoordenadasChat(-91, 0), false);
  assert.equal(validarCoordenadasChat(0, 181), false);
  assert.equal(validarCoordenadasChat(Number.NaN, 10), false);
});

test("urlMapaLocalizacao gera link válido do Google Maps", () => {
  assert.equal(
    urlMapaLocalizacao(-23.55052, -46.633308),
    "https://www.google.com/maps/search/?api=1&query=-23.550520,-46.633308",
  );
});

test("formatarTempoLista diferencia Agora, mesmo dia, Ontem e datas antigas", () => {
  const agora = new Date(2026, 10, 30, 15, 0, 0);

  const menosDeUmMinuto = new Date(agora.getTime() - 20_000).toISOString();
  assert.equal(formatarTempoLista(menosDeUmMinuto, agora), "Agora");

  const ontem = new Date(2026, 10, 29, 10, 0, 0).toISOString();
  assert.equal(formatarTempoLista(ontem, agora), "Ontem");

  const maisAntiga = new Date(2026, 10, 20, 10, 0, 0).toISOString();
  assert.equal(formatarTempoLista(maisAntiga, agora), "20/11");
});

test("mesclarMensagens remove duplicadas e ordena cronologicamente", () => {
  const m1 = {
    id: "1",
    conversa_id: "c1",
    remetente: "encontrador",
    tipo: "texto",
    conteudo: "Primeira",
    latitude: null,
    longitude: null,
    lida_em: null,
    criado_em: "2026-11-30T10:00:00.000Z",
  };
  const m2 = {
    id: "2",
    conversa_id: "c1",
    remetente: "tutor",
    tipo: "texto",
    conteudo: "Segunda",
    latitude: null,
    longitude: null,
    lida_em: null,
    criado_em: "2026-11-30T10:01:00.000Z",
  };
  const m2Lida = { ...m2, lida_em: "2026-11-30T10:02:00.000Z" };

  const res = mesclarMensagens([m2, m1], [m2Lida]);
  assert.equal(res.length, 2);
  assert.equal(res[0].id, "1");
  assert.equal(res[1].id, "2");
  assert.equal(res[1].lida_em, "2026-11-30T10:02:00.000Z");
});
