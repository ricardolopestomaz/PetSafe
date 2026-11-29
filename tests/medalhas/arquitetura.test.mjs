import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import test from 'node:test';

/* Regra de dependência da funcionalidade de medalhas (aula 8):
 * domínio e serviços não importam React, Expo nem Supabase, salvo o adaptador;
 * o formato do banco (contrato.ts) não sai da camada de serviços. */

const raiz = new URL('../../', import.meta.url).pathname;
const pasta = join(raiz, 'src/features/medalhas');

function arquivos(dir) {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho];
  });
}

const todos = arquivos(pasta)
  .filter((c) => /\.tsx?$/.test(c))
  .map((caminho) => ({
    caminho: relative(pasta, caminho),
    importacoes: [...readFileSync(caminho, 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]),
  }));

function violacoes(filtro, proibido) {
  const alvos = todos.filter((arquivo) => filtro(arquivo.caminho));
  assert.ok(alvos.length > 0, 'a regra não encontrou nenhum arquivo para conferir');
  return alvos.flatMap((arquivo) =>
    arquivo.importacoes.filter(proibido).map((origem) => `${arquivo.caminho} importa ${origem}`),
  );
}

const dePlataforma = /^(react|react-native|expo|expo-.*|@expo\/.*|@supabase\/.*|@\/lib\/.*)$/;

test('domínio e serviços não importam React, Expo nem Supabase', () => {
  const adaptador = 'services/fonteSupabase.ts';
  assert.deepEqual(
    violacoes((c) => /^(domain|services)\//.test(c) && c !== adaptador, (o) => dePlataforma.test(o)),
    [],
  );
});

test('o domínio não importa serviços, hooks nem componentes', () => {
  assert.deepEqual(
    violacoes((c) => c.startsWith('domain/'), (o) => /(services|hooks|components)\//.test(o)),
    [],
  );
});

test('a representação do banco não sai da camada de serviços', () => {
  assert.deepEqual(
    violacoes((c) => !c.startsWith('services/'), (o) => /services\/contrato(\.ts)?$/.test(o)),
    [],
  );
});
