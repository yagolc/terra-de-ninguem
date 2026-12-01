import {
  MENSAGENS_MOVIMENTO,
  MENSAGENS_REFORCO,
  alcancaOReforco,
  TIPOS_UNIDADE,
  qualidadeDaUnidade,
  bonusHeroi,
  duracaoMarchaMs,
  efeitosRaca,
  efeitosGlobaisAgora,
  estradaPronta,
  exercito,
  ligadosPorTerritoriosProprios,
  mapearExercito,
  multiplicadorEstrada,
  totalUnidades,
  verificarMovimento,
  verificarReforco,
  type Exercito,
} from '@terra/regras';
import { useState } from 'react';
import { terrasParaMarchar } from '../lib/corredor';
import { chamarFuncao } from '../lib/funcoes';
import { temporadaEmAndamento } from '../lib/salas';
import OpcaoHeroi from './OpcaoHeroi';
import type { DadosMapa } from '../lib/useMapa';
import { UNIDADES_INFO, formatarDuracao } from '../lib/textos';
import Icone from './Icone';

type Props = {
  dados: DadosMapa;
  origemId: string;
  meuId: string;
  agora: number;
  onVoltar: () => void;
  onEnviado: (mensagem: string) => void;
};

const horario = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * Move tropas de um território próprio para outro, andando só por territórios próprios (ou de quem deu acesso militar),
 * ou manda reforço para defender um território de quem tem acesso militar com o jogador.
 */
export default function PainelMovimento({ dados, origemId, meuId, agora, onVoltar, onEnviado }: Props) {
  const origem = dados.territorios.find((t) => t.id === origemId)!;
  const terras = terrasParaMarchar(dados, meuId, agora);
  const destinos = dados.territorios.filter(
    (t) =>
      t.id !== origemId &&
      ((t.dono_id === meuId && ligadosPorTerritoriosProprios({ ...terras, origem: origemId, destino: t.id })) ||
        (t.dono_id !== meuId && alcancaOReforco({ ...terras, origem: origemId, destino: t.id }))),
  );
  const nomeDoDono = (id: string | null) => (id ? dados.jogadores.get(id)?.nome : undefined) ?? 'aliado';
  const [destinoId, setDestinoId] = useState(destinos.find((t) => t.cidade_principal)?.id ?? destinos[0]?.id ?? '');
  const [enviar, setEnviar] = useState<Exercito>(exercito());
  const [enviando, setEnviando] = useState(false);
  const [heroiId, setHeroiId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const destino = dados.territorios.find((t) => t.id === destinoId);
  const disponiveis = dados.minhasTropas.get(origemId) ?? exercito();
  // Destino de outro jogador: é reforço (ele precisa ter acesso militar com você).
  const reforco = !!destino && destino.dono_id !== meuId;
  const verificacao = reforco
    ? verificarReforco({
        enviar,
        disponiveis,
        origemDoJogador: origem.dono_id === meuId,
        alcanca: alcancaOReforco({ ...terras, origem: origemId, destino: destinoId }),
      })
    : verificarMovimento({
        enviar,
        disponiveis,
        origemDoJogador: origem.dono_id === meuId,
        destinoDoJogador: destino?.dono_id === meuId,
        mesmoTerritorio: destinoId === origemId,
        ligados: !!destino && ligadosPorTerritoriosProprios({ ...terras, origem: origemId, destino: destinoId }),
      });
  const mensagemDeRecusa = verificacao.ok
    ? null
    : reforco
      ? MENSAGENS_REFORCO[verificacao.motivo as keyof typeof MENSAGENS_REFORCO]
      : MENSAGENS_MOVIMENTO[verificacao.motivo as keyof typeof MENSAGENS_MOVIMENTO];
  const heroi = dados.herois.find((h) => h.id === heroiId && h.territorioId === origemId) ?? null;
  const comHeroi = !reforco && !!heroi;
  // Raça (o anão anda mais devagar) mais o herói desbravador.
  const bonusVelocidade =
    efeitosRaca(dados.racas.get(meuId)).velocidade +
    (comHeroi && heroi ? bonusHeroi(heroi, 'desbravador') : 0) +
    efeitosGlobaisAgora(temporadaEmAndamento()?.id ?? '', temporadaEmAndamento()?.inicio ?? 0, agora).velocidade;
  // Estrada pronta na saída e na chegada: o reforço anda mais rápido.
  const pelaEstrada = reforco
    ? 1
    : multiplicadorEstrada(estradaPronta(dados.estradas.get(origemId), agora), estradaPronta(dados.estradas.get(destinoId), agora));
  const duracao =
    destino && totalUnidades(enviar) > 0 ? duracaoMarchaMs(origem, destino, enviar, bonusVelocidade, pelaEstrada) : null;

  async function confirmar() {
    setEnviando(true);
    setErro(null);
    try {
      await chamarFuncao('cidade', {
        acao: 'enviar_marcha',
        origem_id: origemId,
        destino_id: destinoId,
        tipo: reforco ? 'reforco' : 'movimento',
        tropas: enviar,
        com_heroi: comHeroi,
        heroi_id: comHeroi ? heroi?.id : undefined,
      });
      onEnviado(reforco ? `Reforço a caminho de ${destino?.nome}, para defender ao lado de ${nomeDoDono(destino?.dono_id ?? null)}.` : `Tropas a caminho de ${destino?.nome}.`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível mover as tropas.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-pergaminho-escuro">Mover tropas de</p>
          <h2 className="font-titulo text-xl text-ouro">{origem.nome}</h2>
        </div>
        <button onClick={onVoltar} className="rounded-md px-2 text-sm text-pergaminho-escuro hover:text-pergaminho">
          ← Voltar
        </button>
      </header>

      {destinos.length === 0 ? (
        <p className="text-sm text-pergaminho-escuro">
          Nenhum outro território seu (nem de quem tem acesso militar com você) está ligado a este. Conquiste o caminho primeiro
          ou peça acesso militar a quem está no meio (numa carta).
        </p>
      ) : (
        <>
          <label className="block text-sm">
            <span className="mb-1 block text-pergaminho-escuro">Para</span>
            <select
              value={destinoId}
              onChange={(e) => setDestinoId(e.target.value)}
              className="w-full rounded-lg border border-couro bg-noite/70 px-3 py-2 focus:border-ouro focus:outline-none"
            >
              {destinos.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.dono_id !== meuId
                    ? `🛡️ ${d.nome} (reforço para ${nomeDoDono(d.dono_id)})`
                    : d.cidade_principal
                      ? `🏰 ${d.nome} (sua cidade)`
                      : d.nome}
                </option>
              ))}
            </select>
          </label>

          <ul className="space-y-2">
            {TIPOS_UNIDADE.filter((t) => disponiveis[t] > 0 || qualidadeDaUnidade(t) === 'soldado').map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="w-28 text-sm">
                  <Icone de={UNIDADES_INFO[t].icone} /> {UNIDADES_INFO[t].plural}
                </span>
                <input
                  type="number"
                  min={0}
                  max={disponiveis[t]}
                  inputMode="numeric"
                  value={enviar[t]}
                  disabled={disponiveis[t] === 0}
                  onChange={(e) =>
                    setEnviar((atual) => ({
                      ...atual,
                      [t]: Math.max(0, Math.min(disponiveis[t], Math.floor(Number(e.target.value) || 0))),
                    }))
                  }
                  className="w-16 rounded-md border border-couro bg-noite/70 px-2 py-1 text-center tabular-nums focus:border-ouro focus:outline-none disabled:opacity-40"
                  aria-label={`${UNIDADES_INFO[t].plural} para mover`}
                />
                <button
                  onClick={() => setEnviar((atual) => ({ ...atual, [t]: disponiveis[t] }))}
                  disabled={disponiveis[t] === 0}
                  className="text-xs text-pergaminho-escuro hover:text-pergaminho disabled:opacity-40"
                >
                  de {disponiveis[t]}
                </button>
              </li>
            ))}
          </ul>
          <button
            onClick={() => setEnviar(mapearExercito((t) => disponiveis[t]))}
            className="text-xs text-pergaminho-escuro underline-offset-4 hover:text-pergaminho hover:underline"
          >
            Mover todas
          </button>

          {reforco ? (
            <p className="rounded-lg bg-noite/60 px-3 py-2 text-xs text-pergaminho-escuro">
              <Icone de="🛡️" /> Reforço: as tropas ficam em {destino?.nome} defendendo junto com as de {nomeDoDono(destino?.dono_id ?? null)}{' '}
              e dividem as perdas. Continuam suas (comem e recebem soldo da sua cidade) e voltam sozinhas quando o acesso militar
              acabar. Dá para chamá-las de volta antes no painel do território. O herói não vai em reforço.
            </p>
          ) : (
            <OpcaoHeroi herois={dados.herois} origemId={origemId} agora={agora} escolhido={heroiId} onEscolher={setHeroiId} />
          )}

          {duracao !== null && (
            <p className="rounded-lg bg-noite/60 px-3 py-2 text-sm">
              <Icone de="⏱" /> {formatarDuracao(duracao)} de caminhada{pelaEstrada > 1 && ` pela estrada (${pelaEstrada}× mais rápido)`} · chegam{' '}
              {horario.format(new Date(agora + duracao))}
            </p>
          )}
          {!verificacao.ok && verificacao.motivo !== 'sem_tropas' && <p className="text-sm text-red-300">{mensagemDeRecusa}</p>}
          {erro && (
            <p role="alert" className="rounded-lg border border-sangue/60 bg-sangue/20 px-3 py-2 text-sm">
              {erro}
            </p>
          )}

          <button
            onClick={() => void confirmar()}
            disabled={!verificacao.ok || enviando}
            className="w-full rounded-lg bg-ouro px-3 py-2.5 font-semibold text-noite hover:bg-ouro-claro disabled:cursor-not-allowed disabled:bg-couro disabled:text-pergaminho-escuro"
          >
            {enviando ? (
              'Enviando…'
            ) : (
              <>
                <Icone de={reforco ? '🛡️' : '🚶'} />
                {reforco ? ' Reforçar com ' : ' Mover '}
                {totalUnidades(enviar)} {totalUnidades(enviar) === 1 ? 'soldado' : 'soldados'}
              </>
            )}
          </button>
          <p className="text-xs text-pergaminho-escuro">
            {reforco
              ? 'Se o acesso militar acabar ou o território mudar de dono antes de chegarem, elas voltam para casa.'
              : 'Se o destino for tomado enquanto as tropas andam, elas seguem para a sua cidade.'}
          </p>
        </>
      )}
    </div>
  );
}
