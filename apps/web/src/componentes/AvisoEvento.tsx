import { BALANCEAMENTO, eventoAnunciado, eventoEmVigor, eventosDaTemporada, type TipoEvento } from '@terra/regras';
import { temporadaEmAndamento } from '../lib/salas';
import { formatarDuracao } from '../lib/textos';
import Icone from './Icone';

const E = BALANCEAMENTO.eventos;
const pct = (f: number) => `${Math.round(Math.abs(f) * 100)}%`;

/** Como cada evento global aparece: ícone, nome e o efeito. */
export const EVENTOS_INFO: Record<TipoEvento, { icone: string; nome: string; efeito: string }> = {
  colheita: { icone: '🌾', nome: 'Colheita farta', efeito: `+${pct(E.efeitos.colheita.producao.comida)} de comida para todos` },
  febre_do_ouro: { icone: '🪙', nome: 'Febre do ouro', efeito: `+${pct(E.efeitos.febre_do_ouro.producao.ouro)} de ouro para todos` },
  peste: { icone: '☠️', nome: 'Peste', efeito: `a população cresce ${pct(E.efeitos.peste.crescimento)} mais devagar` },
  inverno: { icone: '❄️', nome: 'Inverno', efeito: `marchas que saem ficam ${pct(E.efeitos.inverno.velocidade)} mais lentas` },
};

/** Faixa do evento global: o que está valendo (e até quando) ou o que foi anunciado (e quando começa). */
export default function AvisoEvento({ agora, className = '' }: { agora: number; className?: string }) {
  const temporada = temporadaEmAndamento();
  if (!temporada) return null;
  const eventos = eventosDaTemporada(temporada.id, temporada.inicio);
  const agoraVale = eventoEmVigor(eventos, agora);
  const proximo = agoraVale ? null : eventoAnunciado(eventos, agora);
  const evento = agoraVale ?? proximo;
  if (!evento) return null;
  const info = EVENTOS_INFO[evento.tipo];
  return (
    <p role="status" className={`rounded-lg border border-[#c39bd3]/60 bg-noite/90 px-3 py-1.5 text-xs font-semibold text-pergaminho backdrop-blur ${className}`}>
      <Icone de={info.icone} /> {info.nome}: {info.efeito}{' '}
      {agoraVale ? (
        <span className="tabular-nums text-pergaminho-escuro">· acaba em {formatarDuracao(evento.fim - agora)}</span>
      ) : (
        <span className="tabular-nums text-pergaminho-escuro">
          · começa em {formatarDuracao(evento.inicio - agora)} e dura {E.duracaoHoras} h
        </span>
      )}
    </p>
  );
}
