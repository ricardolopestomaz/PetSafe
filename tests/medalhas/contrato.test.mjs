import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ErroDeContrato,
  lerIdDaLeitura,
  lerMedalha,
  lerPetPublico,
} from '../../src/features/medalhas/services/contrato.ts';
import { exemplo } from './apoio.mjs';

function petCom(caminho, valor) {
  const dado = structuredClone(exemplo('obter-pet-publico-200'));
  const partes = caminho.split('.');
  const ultimo = partes.pop();
  const alvo = partes.reduce((obj, chave) => obj[chave], dado);
  alvo[ultimo] = valor;
  return dado;
}

test('o exemplo da página pública é aceito e traduzido para o domínio', () => {
  const pet = lerPetPublico(exemplo('obter-pet-publico-200'));
  assert.equal(pet.codigo, 'PS-7K2Q9X');
  assert.equal(pet.pet.nome, 'Pipoca');
  assert.equal(pet.pet.dataNascimento, '2022-03-10');
  assert.equal(pet.tutor.primeiroNome, 'Giovana');
  assert.deepEqual(pet.contatosDeEmergencia, [{ nome: 'Ana', telefone: '63988887777' }]);
});

test('medalha inexistente ou desativada chega como null', () => {
  assert.equal(lerPetPublico(exemplo('obter-pet-publico-inexistente')), null);
});

test('texto vazio no telefone vira ausência (null)', () => {
  const pet = lerPetPublico(petCom('tutor.telefone', '  '));
  assert.equal(pet.tutor.telefone, null);
});

test('pet sem nome rejeita a resposta, com o caminho do campo', () => {
  assert.throws(
    () => lerPetPublico(petCom('pet.nome', '')),
    (erro) => erro instanceof ErroDeContrato && erro.campo === 'resposta.pet.nome',
  );
});

test('contato fora do formato rejeita a resposta inteira', () => {
  assert.throws(
    () => lerPetPublico(petCom('contatos', [{ nome: 'Ana', telefone: 42 }])),
    (erro) => erro instanceof ErroDeContrato && erro.campo === 'resposta.contatos[0].telefone',
  );
});

test('o exemplo de vínculo vira Medalha, ignorando colunas que o app não usa', () => {
  const medalha = lerMedalha(exemplo('vincular-medalha-200'));
  assert.deepEqual(Object.keys(medalha).sort(), ['ativadaEm', 'codigo', 'id', 'petId', 'status']);
  assert.equal(medalha.codigo, 'PS-7K2Q9X');
  assert.equal(medalha.status, 'ativa');
});

test('status desconhecido rejeita a medalha', () => {
  const dado = { ...exemplo('vincular-medalha-200'), status: 'perdida' };
  assert.throws(
    () => lerMedalha(dado),
    (erro) => erro instanceof ErroDeContrato && erro.campo === 'medalha.status',
  );
});

test('a leitura registrada devolve o id', () => {
  assert.equal(lerIdDaLeitura(exemplo('registrar-leitura-200')), '0f8e2c1a-6b5d-4c3e-9a2b-1d0e9f8a7b6c');
  assert.throws(() => lerIdDaLeitura(null), ErroDeContrato);
});

test('ficha_medica ausente ou nula devolve fichaMedica null', () => {
  const semFicha = lerPetPublico(exemplo('obter-pet-publico-200'));
  assert.equal(semFicha.fichaMedica, null);

  const fichaNula = lerPetPublico({ ...exemplo('obter-pet-publico-200'), ficha_medica: null });
  assert.equal(fichaNula.fichaMedica, null);
});

test('ficha_medica preenchida é convertida para o domínio', () => {
  const dado = {
    ...exemplo('obter-pet-publico-200'),
    ficha_medica: {
      peso_kg: '12.5',
      castrado: true,
      tipo_sanguineo: 'A+',
      microchip: '  ',
      alergias: 'Frango',
      doencas_cronicas: null,
      medicamentos_uso: 'Dipirona',
      veterinario_nome: 'Dra. Ana',
      veterinario_telefone: '(62) 9849-2921',
      observacoes_medicas: 'Cuidado ao pegar no colo',
    },
  };
  const pet = lerPetPublico(dado);
  assert.deepEqual(pet.fichaMedica, {
    pesoKg: 12.5,
    castrado: true,
    tipoSanguineo: 'A+',
    microchip: null,
    alergias: 'Frango',
    doencasCronicas: null,
    medicamentosUso: 'Dipirona',
    veterinarioNome: 'Dra. Ana',
    veterinarioTelefone: '(62) 9849-2921',
    observacoesMedicas: 'Cuidado ao pegar no colo',
  });
});

test('ficha_medica com tipo inválido lança ErroDeContrato com caminho', () => {
  const dado = {
    ...exemplo('obter-pet-publico-200'),
    ficha_medica: { castrado: 'sim' },
  };
  assert.throws(
    () => lerPetPublico(dado),
    (erro) => erro instanceof ErroDeContrato && erro.campo === 'resposta.ficha_medica.castrado',
  );
});
