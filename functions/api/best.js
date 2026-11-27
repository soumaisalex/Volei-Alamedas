import { handle, json, fail, can } from '../_lib/util.js';
import { span, bestData } from '../_lib/best.js';

// Melhores do mês/ano (card do perfil de operador e admin): top 10, campeões das enquetes e estatísticas do período.
export const onRequest = handle(async ({ request, sql, user }) => {
  if (request.method !== 'GET') return fail(405, 'Método não permitido.');
  if (!can(user, 'admin', 'operator')) return fail(403, 'Só operadores e admin veem os melhores do período.');
  return json(await bestData(sql, span(new URL(request.url).searchParams)));
});
