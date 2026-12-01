// Acordo comercial: ouro a mais para os dois parceiros enquanto houver rota entre as cidades (tabela `cartas`,
// proposta 'acordo_comercial'; regras em comercio.ts e `rotaComercial`).
import { grafoDeFronteiras, rotaComercial } from '../../../packages/regras/src/index.ts';
import { sql, type Transacao } from './db.ts';

/** Há rota da cidade de `a` à de `b` passando só por territórios dos dois? */
export async function rotaEntreCidades(tx: Transacao, temporadaId: string, a: string, b: string): Promise<boolean> {
  const cidades = await tx<{ jogador_id: string; territorio_id: string | null }[]>`
    select jogador_id, territorio_id from cidades where temporada_id = ${temporadaId} and jogador_id in (${a}, ${b})`;
  const cidadeA = cidades.find((c) => c.jogador_id === a)?.territorio_id;
  const cidadeB = cidades.find((c) => c.jogador_id === b)?.territorio_id;
  if (!cidadeA || !cidadeB) return false;
  const terras = await tx<{ id: string }[]>`
    select id from territorios where temporada_id = ${temporadaId} and dono_id in (${a}, ${b})`;
  const fronteiras = await tx<{ territorio_a: string; territorio_b: string }[]>`
    select territorio_a, territorio_b from fronteiras where temporada_id = ${temporadaId}`;
  return rotaComercial({
    grafo: grafoDeFronteiras(fronteiras.map((f) => [f.territorio_a, f.territorio_b] as const)),
    cidadeA,
    cidadeB,
    terras: new Set(terras.map((t) => t.id)),
  });
}

/** Quantos acordos comerciais em vigor o jogador tem. */
export async function acordosAtivos(tx: Transacao, temporadaId: string, jogadorId: string, agora: number): Promise<number> {
  const [linha] = await tx<{ n: number }[]>`
    select count(*)::int as n from cartas
     where temporada_id = ${temporadaId} and proposta = 'acordo_comercial' and pacto_ate > ${new Date(agora)}
       and (remetente_id = ${jogadorId} or destinatario_id = ${jogadorId})`;
  return linha?.n ?? 0;
}

/** Ouro por hora dos acordos em vigor do jogador com a rota aberta (entra na produção fixa da cidade). */
export async function rendaDosAcordos(tx: Transacao, temporadaId: string, jogadorId: string, agora: number): Promise<number> {
  const [linha] = await tx<{ renda: number }[]>`
    select coalesce(sum(renda_hora), 0)::float as renda from cartas
     where temporada_id = ${temporadaId} and proposta = 'acordo_comercial' and pacto_ate > ${new Date(agora)} and rota_ativa
       and (remetente_id = ${jogadorId} or destinatario_id = ${jogadorId})`;
  return linha?.renda ?? 0;
}

/** Quem ataca o parceiro rompe o acordo na hora (os dois perdem a renda; o atacado recebe aviso). */
export async function romperAcordos(tx: Transacao, temporadaId: string, atacanteId: string, alvoId: string, agora: number) {
  await tx`
    update cartas set pacto_ate = ${new Date(agora)}, rompido_por = ${atacanteId}
     where temporada_id = ${temporadaId} and proposta = 'acordo_comercial' and pacto_ate > ${new Date(agora)}
       and ((remetente_id = ${atacanteId} and destinatario_id = ${alvoId}) or (remetente_id = ${alvoId} and destinatario_id = ${atacanteId}))`;
}

/**
 * A cada minuto, antes do placar (que avança as cidades): confere a rota de cada acordo em vigor. Rota cortada para
 * a renda; reconectada, ela volta. O acordo continua até o prazo ou um ataque entre os dois.
 */
export async function atualizarRotasComerciais(temporadaId: string, erros: string[]): Promise<void> {
  try {
    await sql.begin(async (tx) => {
      const acordos = await tx<{ id: string; remetente_id: string; destinatario_id: string; rota_ativa: boolean }[]>`
        select id, remetente_id, destinatario_id, rota_ativa from cartas
         where temporada_id = ${temporadaId} and proposta = 'acordo_comercial' and pacto_ate > now()
           for update skip locked`;
      for (const a of acordos) {
        const rota = await rotaEntreCidades(tx, temporadaId, a.remetente_id, a.destinatario_id);
        if (rota !== a.rota_ativa) await tx`update cartas set rota_ativa = ${rota} where id = ${a.id}`;
      }
    });
  } catch (erro) {
    console.error('rotas comerciais', temporadaId, erro);
    erros.push(`rotas ${temporadaId}`);
  }
}
