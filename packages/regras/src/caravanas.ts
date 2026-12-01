// Caravanas (temporada 6): recursos de um jogador para outro, andando de cidade a cidade, com taxa.
import { BALANCEAMENTO } from './balanceamento.ts';
import { distancia } from './marcha.ts';
import { RECURSOS, type Ponto, type Recursos, type Verificacao } from './tipos.ts';
import { HORA_MS, MINUTO_MS, mapearRecursos, temRecursos } from './util.ts';

/** Quanto tempo a caravana leva da cidade de quem manda à de quem recebe (ms, arredondado ao segundo). */
export function duracaoCaravanaMs(origem: Ponto, destino: Ponto): number {
  const C = BALANCEAMENTO.caravana;
  const ms = Math.max((distancia(origem, destino) / C.velocidade) * HORA_MS, C.duracaoMinimaMin * MINUTO_MS);
  return Math.round(ms / 1000) * 1000;
}

/** O que chega depois da taxa (arredondado para baixo). */
export function entregaDaCaravana(enviar: Recursos): Recursos {
  return mapearRecursos((r) => Math.floor(enviar[r] * (1 - BALANCEAMENTO.caravana.taxa)));
}

export type MotivoRecusaCaravana = 'sem_mercado' | 'destinatario_invalido' | 'quantidade_invalida' | 'recursos_insuficientes' | 'caravanas_demais';

/** Confere uma caravana antes de sair: Mercado, quem recebe, quantidades inteiras, estoque e caravanas a caminho. */
export function verificarCaravana(entrada: {
  nivelMercado: number;
  destinatarioValido: boolean;
  estoque: Recursos;
  enviar: Recursos;
  emCaminho: number;
}): Verificacao<{ entrega: Recursos }, MotivoRecusaCaravana> {
  const { enviar } = entrada;
  if (entrada.nivelMercado < 1) return { ok: false, motivo: 'sem_mercado' };
  if (!entrada.destinatarioValido) return { ok: false, motivo: 'destinatario_invalido' };
  if (RECURSOS.some((r) => !Number.isInteger(enviar[r]) || enviar[r] < 0)) return { ok: false, motivo: 'quantidade_invalida' };
  if (RECURSOS.reduce((s, r) => s + enviar[r], 0) < BALANCEAMENTO.caravana.minimo) return { ok: false, motivo: 'quantidade_invalida' };
  if (!temRecursos(entrada.estoque, enviar)) return { ok: false, motivo: 'recursos_insuficientes' };
  if (entrada.emCaminho >= BALANCEAMENTO.caravana.emCaminhoMaximo) return { ok: false, motivo: 'caravanas_demais' };
  return { ok: true, entrega: entregaDaCaravana(enviar) };
}
