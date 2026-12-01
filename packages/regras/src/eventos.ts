// Eventos globais (temporada 6): um por semana, iguais para todos e anunciados antes (colheita farta, febre do ouro,
// peste, inverno). Sorteados pela temporada: servidor e site chegam aos mesmos eventos sem guardar nada no banco.
import { geradorComSemente, sementeDeTexto } from './aleatorio.ts';
import { BALANCEAMENTO } from './balanceamento.ts';
import type { Recursos } from './tipos.ts';
import { HORA_MS, recursos } from './util.ts';

export const TIPOS_EVENTO = ['colheita', 'febre_do_ouro', 'peste', 'inverno'] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export type EventoGlobal = { tipo: TipoEvento; inicio: number; fim: number };

const DIA_MS = 24 * HORA_MS;

/** Os eventos da temporada, em ordem, sem repetir o tipo. */
export function eventosDaTemporada(temporadaId: string, inicioTemporada: number): EventoGlobal[] {
  const E = BALANCEAMENTO.eventos;
  const sorte = geradorComSemente(sementeDeTexto(`eventos:${temporadaId}`));
  const tipos = [...TIPOS_EVENTO];
  // Embaralha (Fisher-Yates) e pega os primeiros.
  for (let i = tipos.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1));
    [tipos[i], tipos[j]] = [tipos[j]!, tipos[i]!];
  }
  return tipos.slice(0, E.quantos).map((tipo, i) => {
    const inicio = inicioTemporada + (E.primeiroDia + i * E.intervaloDias) * DIA_MS;
    return { tipo, inicio, fim: inicio + E.duracaoHoras * HORA_MS };
  });
}

/** O evento valendo agora, se houver. */
export function eventoEmVigor(eventos: readonly EventoGlobal[], agora: number): EventoGlobal | null {
  return eventos.find((e) => e.inicio <= agora && agora < e.fim) ?? null;
}

/** O próximo evento já anunciado (até `avisoHoras` antes), se houver. */
export function eventoAnunciado(eventos: readonly EventoGlobal[], agora: number): EventoGlobal | null {
  return eventos.find((e) => agora < e.inicio && e.inicio - agora <= BALANCEAMENTO.eventos.avisoHoras * HORA_MS) ?? null;
}

/** Efeitos do evento: produção a mais (fração por recurso), crescimento e velocidade das marchas (frações somadas). */
export function efeitosDoEvento(evento: EventoGlobal | null): { producao: Recursos; crescimento: number; velocidade: number } {
  const efeito = evento ? (BALANCEAMENTO.eventos.efeitos[evento.tipo] as { producao?: Partial<Recursos>; crescimento?: number; velocidade?: number }) : {};
  return { producao: recursos(efeito.producao ?? {}), crescimento: efeito.crescimento ?? 0, velocidade: efeito.velocidade ?? 0 };
}

/** Atalho: os efeitos do evento em vigor na temporada agora. */
export function efeitosGlobaisAgora(temporadaId: string, inicioTemporada: number, agora: number) {
  return efeitosDoEvento(eventoEmVigor(eventosDaTemporada(temporadaId, inicioTemporada), agora));
}
