import assert from 'node:assert/strict';
import test from 'node:test';

import { ErroDeContrato } from '../../src/features/medalhas/services/contrato.ts';
import {
  ApiNaoConfigurada,
  descreverFalha,
  descreverFalhaDeEscrita,
  ErroDaApi,
  FalhaDeRede,
} from '../../src/features/medalhas/services/falhas.ts';
import { criarRepositorioDeMedalhas } from '../../src/features/medalhas/services/medalhasRepositorio.ts';
import { exemplo, fonteFalsa, semResposta } from './apoio.mjs';

const ok = (dados) => ({ dados, status: 200, erro: null });

test('página pública: envia o código e devolve o pet convertido', async () => {
  const { fonte, pedidos } = fonteFalsa({ obter_pet_publico: ok(exemplo('obter-pet-publico-200')) });
  const pet = await criarRepositorioDeMedalhas({ fonte }).petPublico('PS-7K2Q9X');
  assert.equal(pet.pet.nome, 'Pipoca');
  assert.deepEqual(pedidos[0].dados.argumentos, { p_codigo: 'PS-7K2Q9X' });
});

test('vincular: manda código e pet nos nomes da RPC', async () => {
  const { fonte, pedidos } = fonteFalsa({ vincular_medalha: ok(exemplo('vincular-medalha-200')) });
  const medalha = await criarRepositorioDeMedalhas({ fonte }).vincular('PS-7K2Q9X', 'pet-1');
  assert.equal(medalha.codigo, 'PS-7K2Q9X');
  assert.deepEqual(pedidos[0].dados.argumentos, { p_codigo: 'PS-7K2Q9X', p_pet_id: 'pet-1' });
});

test('409 vira ErroDaApi, e a tela mostra a mensagem do servidor', async () => {
  const corpo = exemplo('erro-409');
  const { fonte } = fonteFalsa({
    vincular_medalha: { dados: null, status: 409, erro: { mensagem: corpo.message } },
  });
  await assert.rejects(
    criarRepositorioDeMedalhas({ fonte }).vincular('PS-7K2Q9X', 'pet-1'),
    (erro) =>
      erro instanceof ErroDaApi &&
      erro.status === 409 &&
      descreverFalha(erro) === 'Esta medalha já está vinculada a outro tutor.',
  );
});

test('5xx não mostra o detalhe técnico', async () => {
  const { fonte } = fonteFalsa({
    obter_pet_publico: { dados: null, status: 500, erro: { mensagem: 'relation "x" does not exist' } },
  });
  await assert.rejects(
    criarRepositorioDeMedalhas({ fonte }).petPublico('PS-1234'),
    (erro) => descreverFalha(erro) === 'O servidor está com problemas. Tente de novo em alguns minutos.',
  );
});

test('status 0 sem prazo esgotado é falta de conexão', async () => {
  const { fonte } = fonteFalsa({ obter_pet_publico: { dados: null, status: 0, erro: { mensagem: 'TypeError' } } });
  await assert.rejects(
    criarRepositorioDeMedalhas({ fonte }).petPublico('PS-1234'),
    (erro) => erro instanceof FalhaDeRede && erro.motivo === 'conexao',
  );
});

test('sem resposta no prazo, a falha é de tempo', async () => {
  const { fonte } = fonteFalsa({ obter_pet_publico: semResposta });
  const repositorio = criarRepositorioDeMedalhas({ fonte, limiteMs: 20 });
  await assert.rejects(
    repositorio.petPublico('PS-1234'),
    (erro) => erro instanceof FalhaDeRede && erro.motivo === 'tempo',
  );
});

test('cancelamento por quem chamou não vira mensagem de falha', async () => {
  const { fonte } = fonteFalsa({ obter_pet_publico: semResposta });
  const controle = new AbortController();
  const promessa = criarRepositorioDeMedalhas({ fonte }).petPublico('PS-1234', controle.signal);
  controle.abort();
  await assert.rejects(promessa, (erro) => erro.name === 'AbortError');
});

test('200 fora do contrato vira ErroDeContrato', async () => {
  const { fonte } = fonteFalsa({ obter_pet_publico: ok({ codigo: 'PS-1234' }) });
  await assert.rejects(criarRepositorioDeMedalhas({ fonte }).petPublico('PS-1234'), ErroDeContrato);
});

test('sem .env, nenhuma requisição sai', async () => {
  const { fonte, pedidos } = fonteFalsa({}, { configurada: false });
  await assert.rejects(criarRepositorioDeMedalhas({ fonte }).petPublico('PS-1234'), ApiNaoConfigurada);
  assert.equal(pedidos.length, 0);
});

test('pet sem medalha ativa devolve null', async () => {
  const { fonte } = fonteFalsa({ medalhaAtiva: ok(null) });
  assert.equal(await criarRepositorioDeMedalhas({ fonte }).medalhaAtivaDoPet('pet-1'), null);
});

test('aviso ao tutor: campos ausentes vão como null', async () => {
  const { fonte, pedidos } = fonteFalsa({ registrar_leitura_publica: ok(exemplo('registrar-leitura-200')) });
  await criarRepositorioDeMedalhas({ fonte }).avisarTutor({
    codigo: 'PS-1234',
    localizacao: { latitude: -10.18, longitude: -48.33 },
    nome: 'Carlos',
  });
  assert.deepEqual(pedidos[0].dados.argumentos, {
    p_codigo: 'PS-1234',
    p_latitude: -10.18,
    p_longitude: -48.33,
    p_encontrado_nome: 'Carlos',
    p_encontrado_telefone: null,
    p_mensagem: null,
  });
});

test('escrita não repetível sem resposta não oferece repetir', () => {
  const falha = descreverFalhaDeEscrita(new FalhaDeRede('tempo'), {
    repetivel: false,
    oQue: 'a localização chegou ao tutor',
  });
  assert.equal(falha.podeRepetir, false);
  assert.match(falha.mensagem, /Não deu para confirmar se a localização chegou ao tutor/);
});

test('429 e 503 permitem repetir mesmo o que não é repetível', () => {
  assert.equal(descreverFalhaDeEscrita(new ErroDaApi(429, 'Muitas leituras'), { repetivel: false, oQue: 'x' }).podeRepetir, true);
  assert.equal(descreverFalhaDeEscrita(new ErroDaApi(503, null), { repetivel: false, oQue: 'x' }).podeRepetir, true);
  assert.equal(descreverFalhaDeEscrita(new ErroDaApi(500, null), { repetivel: false, oQue: 'x' }).podeRepetir, false);
});
