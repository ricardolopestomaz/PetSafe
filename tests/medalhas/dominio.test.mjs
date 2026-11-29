import assert from 'node:assert/strict';
import test from 'node:test';

import { localizacaoValida, montarAviso } from '../../src/features/medalhas/domain/aviso.ts';
import {
  caminhoPublico,
  codigoValido,
  extrairCodigoMedalha,
  normalizarCodigo,
  urlPublica,
} from '../../src/features/medalhas/domain/codigoMedalha.ts';
import {
  linkDeLigacao,
  linkDeWhatsApp,
  telefoneParaWhatsApp,
} from '../../src/features/medalhas/domain/contato.ts';
import { descreverIdade } from '../../src/features/medalhas/domain/idade.ts';
import { decidirPelaPermissao } from '../../src/features/medalhas/domain/permissao.ts';

test('o código é normalizado em maiúsculas e sem espaços', () => {
  assert.equal(normalizarCodigo('  ps-7k2q9x '), 'PS-7K2Q9X');
});

test('código válido: 4 a 64 letras, números, hífen ou sublinhado', () => {
  assert.equal(codigoValido('PS-7K2Q9X'), true);
  assert.equal(codigoValido('ab_1'), true);
  assert.equal(codigoValido('abc'), false);
  assert.equal(codigoValido('abc!'), false);
  assert.equal(codigoValido('a'.repeat(65)), false);
});

test('a URL impressa na medalha devolve o código, em qualquer domínio', () => {
  assert.equal(extrairCodigoMedalha('https://petsafe.com.br/medalha/ps-7k2q9x'), 'PS-7K2Q9X');
  assert.equal(extrairCodigoMedalha('http://192.168.0.10:8081/medalha/PS-TESTE01'), 'PS-TESTE01');
  assert.equal(extrairCodigoMedalha('https://petsafe.com.br/medalha/PS-1234/'), 'PS-1234');
});

test('só o código, sem URL, também é aceito', () => {
  assert.equal(extrairCodigoMedalha('PS-TESTE02'), 'PS-TESTE02');
});

test('QR Code que não é de medalha devolve null', () => {
  assert.equal(extrairCodigoMedalha('https://google.com'), null);
  assert.equal(extrairCodigoMedalha('https://site.com/pet/PS-1234'), null);
  assert.equal(extrairCodigoMedalha('https://site.com/m/PS-1234'), null);
  assert.equal(extrairCodigoMedalha('https://site.com/medalha/'), null);
  assert.equal(extrairCodigoMedalha('https://site.com/medalha/%E0%A4%A'), null);
  assert.equal(extrairCodigoMedalha('texto qualquer com espaço'), null);
  assert.equal(extrairCodigoMedalha(''), null);
});

test('caminho e URL pública da medalha', () => {
  assert.equal(caminhoPublico('PS-1234'), '/medalha/PS-1234');
  assert.equal(urlPublica('PS-1234', 'https://petsafe.com.br/'), 'https://petsafe.com.br/medalha/PS-1234');
});

test('telefone brasileiro ganha o DDI 55 para o WhatsApp', () => {
  assert.equal(telefoneParaWhatsApp('(63) 99999-0000'), '5563999990000');
  assert.equal(telefoneParaWhatsApp('+55 63 99999-0000'), '5563999990000');
  assert.equal(linkDeWhatsApp('63999990000', 'Olá!'), 'https://wa.me/5563999990000?text=Ol%C3%A1!');
  assert.equal(linkDeLigacao('(63) 99999-0000'), 'tel:63999990000');
});

test('idade por extenso, com o instante de fora', () => {
  const agora = new Date('2026-11-29T12:00:00');
  assert.equal(descreverIdade('2022-03-10', agora), '4 anos');
  assert.equal(descreverIdade('2025-11-29', agora), '1 ano');
  assert.equal(descreverIdade('2026-09-01', agora), '2 meses');
  assert.equal(descreverIdade('2026-11-20', agora), 'Menos de 1 mês');
  assert.equal(descreverIdade('2027-01-01', agora), null);
  assert.equal(descreverIdade(null, agora), null);
});

test('permissão: concedida segue, negada explica ou manda aos ajustes', () => {
  assert.equal(decidirPelaPermissao({ granted: true, canAskAgain: true }), 'seguir');
  assert.equal(decidirPelaPermissao({ granted: false, canAskAgain: true }), 'explicar');
  assert.equal(decidirPelaPermissao({ granted: false, canAskAgain: false }), 'abrir-ajustes');
});

test('o aviso ao tutor limpa os campos opcionais e respeita os limites', () => {
  const localizacao = Object.freeze({ latitude: -10.18, longitude: -48.33 });
  const aviso = montarAviso('PS-1234', localizacao, {
    nome: '  Carlos ',
    telefone: '   ',
    mensagem: 'x'.repeat(600),
  });
  assert.equal(aviso.nome, 'Carlos');
  assert.equal(aviso.telefone, undefined);
  assert.equal(aviso.mensagem.length, 500);
  assert.equal(aviso.localizacao, localizacao);
});

test('localização fora da faixa é inválida', () => {
  assert.equal(localizacaoValida({ latitude: -10, longitude: -48 }), true);
  assert.equal(localizacaoValida({ latitude: 91, longitude: 0 }), false);
  assert.equal(localizacaoValida({ latitude: 0, longitude: Number.NaN }), false);
});
