import {
  BALANCEAMENTO,
  MENSAGENS_ATAQUE,
  TIPOS_UNIDADE,
  qualidadeDaUnidade,
  bonusHeroi,
  duracaoMarchaMs,
  efeitosRaca,
  efeitosGlobaisAgora,
  exercito,
  fimProtecaoIniciante,
  mapearExercito,
  totalUnidades,
  verificarAtaque,
  type Exercito,
  type TipoAtaque,
} from '@terra/regras';
import { useState } from 'react';
import { origensQueAlcancam, quemDaPassagem } from '../lib/corredor';
import { chamarFuncao } from '../lib/funcoes';
import { temporadaEmAndamento } from '../lib/salas';
import OpcaoHeroi from './OpcaoHeroi';
import InfoReconhecimento from './InfoReconhecimento';
import type { DadosMapa } from '../lib/useMapa';
import { UNIDADES_INFO, formatarDuracao } from '../lib/textos';
import Icone from './Icone';

type Props = {
  dados: DadosMapa;
  alvoId: string;
  meuId: string;
  agora: number;
  onVoltar: () => void;
  onEnviado: (mensagem: string) => void;
};

/**
 * Territórios do jogador com tropas paradas de onde o ataque pode sair: os vizinhos do alvo e, com acesso militar,
 * os que chegam até ele pelas terras de quem deu o acesso.
 */
export function origensPossiveis(dados: DadosMapa, alvoId: string, meuId: string, agora: number) {
  return origensQueAlcancam(dados, alvoId, meuId, agora).filter((t) => totalUnidades(dados.minhasTropas.get(t.id) ?? exercito()) > 0);
}

/** Um dos dois botões de envio (saquear ou conquistar), com o que ele faz logo abaixo do rótulo. */
function BotaoAtaque(props: {
  icone: string;
  rotulo: string;
  explicacao: string;
  enviando: boolean;
  disabled: boolean;
  onClick: () => void;
  className: string;
}) {
  return (
    <button
      onClick={props.onClick}
      disabled={props.disabled}
      className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100 ${props.className}`}
    >
      <span aria-hidden className="text-xl leading-none">
        <Icone de={props.icone} />
      </span>
      <span className="font-semibold">{props.enviando ? 'Enviando…' : props.rotulo}</span>
      <span className="text-[11px] leading-tight opacity-80">{props.explicacao}</span>
    </button>
  );
}

const horario = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

export default function PainelAtaque({ dados, alvoId, meuId, agora, onVoltar, onEnviado }: Props) {
  const alvo = dados.territorios.find((t) => t.id === alvoId)!;
  const origens = origensPossiveis(dados, alvoId, meuId, agora);
  const vizinhosDoAlvo = dados.vizinhos.get(alvoId) ?? [];
  const [origemId, setOrigemId] = useState(origens[0]?.id ?? '');
  const [enviar, setEnviar] = useState<Exercito>(exercito());
  const [enviando, setEnviando] = useState<TipoAtaque | null>(null);
  const [heroiId, setHeroiId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const origem = dados.territorios.find((t) => t.id === origemId);
  const disponiveis = dados.minhasTropas.get(origemId) ?? exercito();
  const dono = alvo.dono_id ? dados.jogadores.get(alvo.dono_id) : null;
  // Estrutura secreta que o batedor ainda não viu (ou que apareceu depois que ele passou).
  const estruturaDesconhecida = !!dados.estruturas.get(alvoId) && !dados.reconhecimentos.get(alvoId)?.estrutura;
  const fimMeuEscudo = dados.escudos.get(meuId);
  const fimCercoAlvo = alvo.dono_id ? dados.cercos.get(alvo.dono_id) : undefined;
  const cercoDoAlvo = fimCercoAlvo && fimCercoAlvo > agora ? fimCercoAlvo : null;
  const meuEscudo = fimMeuEscudo !== undefined && fimMeuEscudo > agora ? fimMeuEscudo : null;
  // Saque e conquista têm as mesmas regras, menos a cidade principal (só saque): a de saque vale para os dois botões.
  const verificacao = verificarAtaque({
    tipo: 'saque',
    enviar,
    disponiveis,
    origemDoJogador: origem?.dono_id === meuId,
    vizinhos: origens.some((o) => o.id === origemId),
    alvo: { donoId: alvo.dono_id, cidadePrincipal: alvo.cidade_principal },
    jogadorId: meuId,
    inicioTemporada: dados.temporada.inicio,
    escudoDoAlvoAte: alvo.dono_id ? (dados.escudos.get(alvo.dono_id) ?? null) : null,
    agora,
  });
  const heroi = dados.herois.find((h) => h.id === heroiId && h.territorioId === origemId) ?? null;
  const comHeroi = !!heroi;
  // Raça (o anão anda mais devagar) mais o herói desbravador.
  const bonusVelocidade =
    efeitosRaca(dados.racas.get(meuId)).velocidade +
    (comHeroi && heroi ? bonusHeroi(heroi, 'desbravador') : 0) +
    efeitosGlobaisAgora(temporadaEmAndamento()?.id ?? '', temporadaEmAndamento()?.inicio ?? 0, agora).velocidade;
  const duracao = origem && totalUnidades(enviar) > 0 ? duracaoMarchaMs(origem, alvo, enviar, bonusVelocidade) : null;

  const povoado = dados.povoados.get(alvoId);
  const textoSaque = alvo.cidade_principal
    ? 'Leva até 30% do estoque desprotegido da cidade, até o que as tropas carregam.'
    : povoado?.tipo === 'vila'
      ? alvo.dono_id
        ? 'Leva parte do que foi investido na vila e a derruba ao nível 0.'
        : 'Leva o estoque da vila, até o que as tropas carregam.'
      : 'Aqui não há o que levar: só derrota os defensores.';
  const soldados = totalUnidades(enviar);
  const pelaPassagem = !!origem && !vizinhosDoAlvo.includes(origemId);
  const nomesDaPassagem = pelaPassagem
    ? quemDaPassagem(dados, alvoId, meuId, agora).map((id) => dados.jogadores.get(id)?.nome ?? 'aliado')
    : [];

  async function confirmar(tipo: TipoAtaque) {
    setEnviando(tipo);
    setErro(null);
    try {
      await chamarFuncao('cidade', {
        acao: 'enviar_marcha',
        origem_id: origemId,
        destino_id: alvoId,
        tipo,
        tropas: enviar,
        com_heroi: comHeroi,
        heroi_id: comHeroi ? heroi?.id : undefined,
      });
      onEnviado(
        `${tipo === 'saque' ? '💰 Saque' : '🚩 Conquista'}: tropas a caminho de ${alvo.nome}. O relatório chega quando a batalha acontecer.`,
      );
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar o ataque.');
    } finally {
      setEnviando(null);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-pergaminho-escuro">Atacar</p>
          <h2 className="font-titulo text-xl text-ouro">{alvo.nome}</h2>
          <p className="text-sm text-pergaminho-escuro">
            {dono ? `de ${dono.nome}` : dados.reconhecimentos.has(alvoId) ? 'Neutro, guardado por bárbaros' : 'Neutro, guardado por bárbaros de força desconhecida (mande um batedor)'}
          </p>
        </div>
        <button onClick={onVoltar} className="rounded-md px-2 text-sm text-pergaminho-escuro hover:text-pergaminho">
          ← Voltar
        </button>
      </header>

      {dados.reconhecimentos.get(alvoId) && (
        <InfoReconhecimento
          reconhecimento={dados.reconhecimentos.get(alvoId)!}
          agora={agora}
          nomeDono={dono ? dono.nome : 'Bárbaros'}
          cidadeLivre={dados.povoados.get(alvoId)?.tipo === 'cidade_livre'}
          racaDono={alvo.dono_id ? dados.racas.get(alvo.dono_id) : undefined}
        />
      )}
      {estruturaDesconhecida && (
        <p className="rounded-lg bg-noite/60 px-3 py-2 text-sm">
          <Icone de="❓" /> Este território tem uma estrutura que você não conhece. Se for uma paliçada, a defesa ganha +
          {Math.round(BALANCEAMENTO.bonusPalicada * 100)}%. Mande um batedor para descobrir.
        </p>
      )}

      {alvo.dono_id && (cercoDoAlvo || temporadaEmAndamento()?.cerco !== false) && (
        <p className={`rounded-lg px-3 py-2 text-sm ${cercoDoAlvo ? 'bg-ouro/10 text-ouro-claro' : 'bg-noite/60 text-pergaminho-escuro'}`}>
          <Icone de="⚔️" />{' '}
          {cercoDoAlvo
            ? `${dono?.nome ?? 'O dono'} está sitiado: +${Math.round(BALANCEAMENTO.cerco.bonusDefesa * 100)}% de defesa por mais ${formatarDuracao(cercoDoAlvo - agora)}.`
            : `Se outro jogador atacou ${dono?.nome ?? 'o dono'} nas últimas ${BALANCEAMENTO.cerco.janelaHoras} h, seu ataque abre um cerco: ele defende com +${Math.round(BALANCEAMENTO.cerco.bonusDefesa * 100)}% já nesta batalha.`}
        </p>
      )}

      {origens.length === 0 ? (
        <p className="text-sm text-pergaminho-escuro">
          Você não tem tropas em nenhum território vizinho (nem que chegue até aqui pelo acesso militar). Treine tropas no
          Quartel da sua cidade.
        </p>
      ) : (
        <>
          <label className="block text-sm">
            <span className="mb-1 block text-pergaminho-escuro">Sair de</span>
            <select
              value={origemId}
              onChange={(e) => {
                setOrigemId(e.target.value);
                setEnviar(exercito());
              }}
              className="w-full rounded-lg border border-couro bg-noite/70 px-3 py-2 focus:border-ouro focus:outline-none"
            >
              {origens.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                  {vizinhosDoAlvo.includes(o.id) ? '' : ' (pelo acesso militar)'}
                </option>
              ))}
            </select>
          </label>
          {pelaPassagem && (
            <p className="rounded-lg bg-noite/60 px-3 py-2 text-sm">
              <Icone de="🚪" /> Pelo acesso militar: as tropas atravessam as terras de {nomesDaPassagem.join(' e ')} até o alvo. A marcha leva o
              tempo da distância toda.
            </p>
          )}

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
                  aria-label={`${UNIDADES_INFO[t].plural} para enviar`}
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
            Mandar todas
          </button>

          <OpcaoHeroi herois={dados.herois} origemId={origemId} agora={agora} escolhido={heroiId} onEscolher={setHeroiId} />

          {duracao !== null && (
            <p className="rounded-lg bg-noite/60 px-3 py-2 text-sm">
              <Icone de="⏱" /> Marcha de {formatarDuracao(duracao)} · chega {horario.format(new Date(agora + duracao))}
            </p>
          )}

          {meuEscudo !== null && (
            <p className="rounded-lg border border-ouro/40 bg-ouro/10 px-3 py-2 text-sm text-ouro-claro">
              <Icone de="🛡️" /> Você está com escudo por mais {formatarDuracao(meuEscudo - agora)}. Atacar quebra o seu escudo.
            </p>
          )}

          {!verificacao.ok && verificacao.motivo !== 'sem_tropas' && (
            <p className="text-sm text-red-300">
              {MENSAGENS_ATAQUE[verificacao.motivo]}
              {verificacao.motivo === 'protecao_iniciante' &&
                ` Libera ${horario.format(new Date(fimProtecaoIniciante(dados.temporada.inicio)))}.`}
            </p>
          )}
          {erro && (
            <p role="alert" className="rounded-lg border border-sangue/60 bg-sangue/20 px-3 py-2 text-sm">
              {erro}
            </p>
          )}

          <p className="text-xs text-pergaminho-escuro">
            Mandando {soldados} {soldados === 1 ? 'soldado' : 'soldados'}. Escolha o que eles vão fazer:
          </p>
          <div className="grid grid-cols-2 gap-2">
            <BotaoAtaque
              icone="💰"
              rotulo="Saquear"
              explicacao={`${textoSaque} As tropas voltam para casa.`}
              enviando={enviando === 'saque'}
              disabled={!verificacao.ok || enviando !== null}
              onClick={() => void confirmar('saque')}
              className="bg-couro text-ouro-claro"
            />
            <BotaoAtaque
              icone="🚩"
              rotulo="Conquistar"
              explicacao={
                alvo.cidade_principal
                  ? 'Cidade principal nunca é conquistada.'
                  : 'Toma o território se vencer com folga (1,5×). Sem folga, só derrota os defensores e volta.'
              }
              enviando={enviando === 'conquista'}
              disabled={!verificacao.ok || enviando !== null || alvo.cidade_principal}
              onClick={() => void confirmar('conquista')}
              className="bg-sangue text-pergaminho"
            />
          </div>
        </>
      )}
    </div>
  );
}
