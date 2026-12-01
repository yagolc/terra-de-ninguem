import { BALANCEAMENTO, encontroDoPombo } from '@terra/regras';
import { useState } from 'react';
import { chamarFuncao } from '../lib/funcoes';
import { formatarDuracao } from '../lib/textos';
import type { DadosMapa, MarchaMapa } from '../lib/useMapa';
import Icone from './Icone';

type Props = {
  dados: DadosMapa;
  marcha: MarchaMapa;
  meuId: string;
  agora: number;
  onEnviada: (mensagem: string) => void;
};

/**
 * Ordens por pombo para uma marcha do jogador: recuar ou desviar para um vizinho do destino. Mostra quando o pombo
 * alcança as tropas (ou que não alcança a tempo) e a ordem que já está a caminho.
 */
export default function OrdemDaMarcha({ dados, marcha, meuId, agora, onEnviada }: Props) {
  const [desviando, setDesviando] = useState(false);
  const [destinoId, setDestinoId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const ataque = marcha.tipo === 'saque' || marcha.tipo === 'conquista';
  if (!ataque && marcha.tipo !== 'movimento' && marcha.tipo !== 'reforco') return null;
  if (marcha.chegadaEm <= agora) return null;
  if (marcha.ordem) {
    return (
      <span className="block pl-5 text-xs text-[#c39bd3]">
        <Icone de="🕊️" /> Pombo levando a ordem de {marcha.ordem.tipo === 'recuar' ? 'recuar' : 'desviar'}:{' '}
        {marcha.ordem.chegaEm > agora ? `alcança em ${formatarDuracao(marcha.ordem.chegaEm - agora)}` : 'entregando…'}
      </span>
    );
  }
  if (dados.nivelPombal < BALANCEAMENTO.pombos.ordens.recuarDesdeNivel) return null;

  const cidade = dados.territorios.find((t) => t.id === dados.minhaCidadeId);
  const origem = dados.territorios.find((t) => t.id === marcha.origemId);
  const destino = dados.territorios.find((t) => t.id === marcha.destinoId);
  const alcancaEm =
    cidade && origem && destino
      ? encontroDoPombo({
          cidade,
          envio: agora,
          nivelPombal: dados.nivelPombal,
          saida: marcha.partida ?? origem,
          destino,
          trajeto: { partida: marcha.partidaEm, chegada: marcha.chegadaEm },
        })
      : null;
  const podeDesviar = ataque && dados.nivelPombal >= BALANCEAMENTO.pombos.ordens.desviarDesdeNivel;
  const vizinhos = (dados.vizinhos.get(marcha.destinoId) ?? [])
    .map((id) => dados.territorios.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => !!t && t.dono_id !== meuId);

  async function mandar(ordem: 'recuar' | 'desviar') {
    setEnviando(true);
    setErro(null);
    try {
      await chamarFuncao('cidade', { acao: 'ordenar_marcha', marcha_id: marcha.id, ordem, ...(ordem === 'desviar' ? { destino_id: destinoId } : {}) });
      setDesviando(false);
      onEnviada(ordem === 'recuar' ? 'Pombo a caminho: as tropas vão recuar quando ele chegar.' : 'Pombo a caminho com a ordem de desviar.');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível mandar a ordem.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <span className="block space-y-1 pl-5 text-xs">
      {alcancaEm === null ? (
        <span className="block text-pergaminho-escuro">
          <Icone de="🕊️" /> Um pombo não alcança essas tropas antes de chegarem.
        </span>
      ) : (
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-pergaminho-escuro">
            <Icone de="🕊️" /> pombo alcança em {formatarDuracao(Math.max(0, alcancaEm - agora))}:
          </span>
          <button
            onClick={() => void mandar('recuar')}
            disabled={enviando}
            className="rounded border border-couro px-1.5 py-0.5 text-pergaminho hover:border-ouro disabled:opacity-50"
          >
            Recuar
          </button>
          {podeDesviar && (
            <button
              onClick={() => setDesviando(!desviando)}
              disabled={enviando}
              className="rounded border border-couro px-1.5 py-0.5 text-pergaminho hover:border-ouro disabled:opacity-50"
            >
              Desviar…
            </button>
          )}
        </span>
      )}
      {desviando && alcancaEm !== null && (
        <span className="flex flex-wrap items-center gap-1.5">
          <select
            value={destinoId}
            onChange={(e) => setDestinoId(e.target.value)}
            className="rounded border border-couro bg-noite px-1.5 py-0.5 text-pergaminho"
            aria-label="Novo alvo"
          >
            <option value="">Novo alvo (vizinho de {destino?.nome})</option>
            {vizinhos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
          <button
            onClick={() => void mandar('desviar')}
            disabled={enviando || !destinoId}
            className="rounded bg-ouro px-1.5 py-0.5 font-semibold text-noite disabled:opacity-50"
          >
            Mandar
          </button>
        </span>
      )}
      {erro && <span className="block text-red-300">{erro}</span>}
    </span>
  );
}
