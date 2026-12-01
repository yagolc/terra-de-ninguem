import { BALANCEAMENTO, TIPOS_UNIDADE, estruturaAtiva, miliciaLocalAgora, proximoLanceiroDaMilicia, totalUnidades } from '@terra/regras';
import { COR_NEUTRA, corDoJogador, type DadosMapa } from '../lib/useMapa';
import { imagemDaEstrutura } from '../lib/arte';
import { ESTRUTURAS_INFO, RACAS_INFO, RECURSOS_INFO, TERRENOS_INFO, TITULO_HERDEIRO, UNIDADES_INFO, formatarDuracao } from '../lib/textos';
import { useState } from 'react';
import { origensQueAlcancam } from '../lib/corredor';
import { chamarFuncao } from '../lib/funcoes';
import InfoReconhecimento from './InfoReconhecimento';
import DestruirEstrutura from './DestruirEstrutura';
import PainelConstrucao from './PainelConstrucao';
import PainelEstrada from './PainelEstrada';
import PainelPovoado from './PainelPovoado';
import { origensPossiveis } from './PainelAtaque';
import Ilustracao from './Ilustracao';
import Icone from './Icone';

type Props = {
  dados: DadosMapa;
  id: string;
  meuId: string;
  onSelecionar: (id: string | null) => void;
  onAtacar: () => void;
  onMover: () => void;
  /** Batedor enviado: mostra o aviso e relê o mapa. */
  onBatedorEnviado: (mensagem: string) => void;
  /** Estrutura em construção: mostra o aviso e relê o mapa. */
  onConstruido: (mensagem: string) => void;
  agora: number;
};

/** Detalhes do território tocado no mapa. */
export default function PainelTerritorio({
  dados,
  id,
  meuId,
  onSelecionar,
  onAtacar,
  onMover,
  onBatedorEnviado,
  onConstruido,
  agora,
}: Props) {
  const [enviandoBatedor, setEnviandoBatedor] = useState(false);
  const [erroBatedor, setErroBatedor] = useState<string | null>(null);
  const [chamando, setChamando] = useState(false);
  const [erroChamada, setErroChamada] = useState<string | null>(null);
  const t = dados.territorios.find((x) => x.id === id);
  if (!t) return null;

  const dono = t.dono_id ? dados.jogadores.get(t.dono_id) : null;
  const reservadoPara = !dono && t.reservado_para ? dados.jogadores.get(t.reservado_para) : null;
  const vizinhos = (dados.vizinhos.get(t.id) ?? []).map((v) => dados.territorios.find((x) => x.id === v)!).filter(Boolean);
  const meu = t.dono_id === meuId;
  const vizinhoDoMeu = !meu && vizinhos.some((v) => v.dono_id === meuId);
  const terreno = TERRENOS_INFO[t.terreno];
  const bonus = Math.round(BALANCEAMENTO.mapa.bonusTerritorio * 100);
  const minhas = dados.minhasTropas.get(t.id);
  // De onde um ataque ou batedor chega: vizinhos e, com acesso militar, pelas terras de quem deu o acesso.
  const alcancam = meu ? [] : origensQueAlcancam(dados, t.id, meuId, agora);
  const alcancavel = alcancam.length > 0;
  const podeAtacar = !meu && origensPossiveis(dados, t.id, meuId, agora).length > 0;
  const fimEscudo = t.dono_id ? dados.escudos.get(t.dono_id) : undefined;
  const fimCerco = t.dono_id ? dados.cercos.get(t.dono_id) : undefined;
  const cerco = fimCerco && fimCerco > agora ? fimCerco : null;
  const escudo = fimEscudo && fimEscudo > agora ? fimEscudo : null;
  const reconhecimento = dados.reconhecimentos.get(t.id);
  const batedorACaminho = dados.marchas.some((m) => m.tipo === 'reconhecimento' && m.destinoId === t.id);
  const estrutura = dados.estruturas.get(t.id);
  const povoado = dados.povoados.get(t.id);
  const racaDono = t.dono_id ? dados.racas.get(t.dono_id) : undefined;
  const torre = meu && estruturaAtiva(estrutura, 'torre', agora);
  const vindo = torre ? dados.marchasVistas.filter((m) => m.destinoId === t.id) : [];
  const miliciaSalva = { base: t.milicia_local, desde: t.milicia_local_desde ? Date.parse(t.milicia_local_desde) : null };
  const milicia = miliciaLocalAgora(miliciaSalva, agora);
  const proximoMiliciano = proximoLanceiroDaMilicia(miliciaSalva, agora);

  async function chamarDeVolta() {
    setChamando(true);
    setErroChamada(null);
    try {
      await chamarFuncao('cidade', { acao: 'retirar_reforco', territorio_id: t!.id });
      onBatedorEnviado(`Suas tropas estão voltando de ${t!.nome}.`);
    } catch (e) {
      setErroChamada(e instanceof Error ? e.message : 'Não foi possível chamar as tropas de volta.');
    } finally {
      setChamando(false);
    }
  }

  async function enviarBatedor() {
    // Sai do território próprio vizinho mais perto do alvo (ou, sem vizinho, do mais perto pelo acesso militar).
    const origem = alcancam[0];
    if (!origem) return;
    setEnviandoBatedor(true);
    setErroBatedor(null);
    try {
      await chamarFuncao('cidade', { acao: 'enviar_reconhecimento', origem_id: origem.id, destino_id: t!.id });
      onBatedorEnviado(`Batedor a caminho de ${t!.nome}. As informações chegam quando ele voltar.`);
    } catch (e) {
      setErroBatedor(e instanceof Error ? e.message : 'Não foi possível enviar o batedor.');
    } finally {
      setEnviandoBatedor(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-titulo text-xl text-ouro">{t.nome}</h2>
          <p className="text-sm text-pergaminho-escuro">{dados.regioes.get(t.regiao_id)?.nome}</p>
        </div>
        <button
          onClick={() => onSelecionar(null)}
          aria-label="Fechar"
          className="rounded-md px-2 text-xl leading-none text-pergaminho-escuro hover:text-pergaminho"
        >
          ×
        </button>
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-pergaminho-escuro">Dono</dt>
        <dd className="flex items-center gap-2">
          <span className="size-3 rounded-full" style={{ background: dono ? corDoJogador(dono) : COR_NEUTRA }} />
          <span>
            {dono ? `${dono.nome}${meu ? ' (você)' : ''}` : 'Neutro, guardado por bárbaros'}
            {dono && racaDono && (
              <span className="text-pergaminho-escuro">
                {' '}
                · <Icone de={RACAS_INFO[racaDono].icone} /> {RACAS_INFO[racaDono].nome}
              </span>
            )}
            {dono && dono.id === dados.herdeiroId && <span className="block text-xs text-ouro-claro"><Icone de="👑" /> {TITULO_HERDEIRO}</span>}
            {cerco && (
              <span className="block text-xs text-ouro-claro">
                <Icone de="⚔️" /> Sitiado: +{Math.round(BALANCEAMENTO.cerco.bonusDefesa * 100)}% de defesa por mais {formatarDuracao(cerco - agora)}
              </span>
            )}
          </span>
        </dd>
        {(t.cidade_principal || reservadoPara) && (
          <>
            <dt className="text-pergaminho-escuro">Cidade</dt>
            <dd>
              {t.cidade_principal
                ? <><Icone de="🏰" />{' Cidade principal: pode ser saqueada, nunca conquistada'}</>
                : `Reservado para ${reservadoPara!.nome}, que ainda não entrou`}
            </dd>
          </>
        )}
        <dt className="text-pergaminho-escuro">Terreno</dt>
        <dd>
          <Icone de={terreno.icone} /> {terreno.nome}: {terreno.efeito}
        </dd>
        <dt className="text-pergaminho-escuro">Bônus</dt>
        <dd>
          +{estruturaAtiva(estrutura, 'entreposto', agora) ? bonus * BALANCEAMENTO.multiplicadorEntreposto : bonus}% de{' '}
          {RECURSOS_INFO[t.bonus_recurso].nome.toLowerCase()} para o dono
        </dd>
        {t.dono_id && !t.cidade_principal && (
          <>
            <dt className="text-pergaminho-escuro">Milícia</dt>
            <dd>
              <Icone de="🛡️" /> {milicia} {milicia === 1 ? 'lanceiro' : 'lanceiros'} da milícia local
              <span className="block text-xs text-pergaminho-escuro">
                Defendem junto com as tropas do dono, sem ocupar população.{' '}
                {proximoMiliciano !== null
                  ? `Mais um em ${formatarDuracao(proximoMiliciano - agora)} (até ${BALANCEAMENTO.miliciaLocal.maximo}).`
                  : `No máximo (${BALANCEAMENTO.miliciaLocal.maximo}).`}
              </span>
            </dd>
          </>
        )}
        {estrutura && (
          <>
            <dt className="text-pergaminho-escuro">Estrutura</dt>
            {estrutura.tipo ? (
              <dd className="flex items-center gap-2">
                {imagemDaEstrutura(estrutura.tipo) && (
                  <Ilustracao
                    src={imagemDaEstrutura(estrutura.tipo)!}
                    className={`size-14 shrink-0 ${estrutura.prontoEm > agora ? 'opacity-50 grayscale' : ''}`}
                  />
                )}
                <span>
                  <Icone de={ESTRUTURAS_INFO[estrutura.tipo].icone} /> {ESTRUTURAS_INFO[estrutura.tipo].nome}
                  {estrutura.prontoEm > agora && (
                    <span className="text-pergaminho-escuro"> · em construção, pronta em {formatarDuracao(estrutura.prontoEm - agora)}</span>
                  )}
                  <span className="block text-xs text-pergaminho-escuro">{ESTRUTURAS_INFO[estrutura.tipo].descricao}</span>
                </span>
              </dd>
            ) : (
              <dd>
                <Icone de="❓" /> Desconhecida
                <span className="block text-xs text-pergaminho-escuro">
                  Pode ser torre, paliçada, entreposto ou acampamento militar. Mande um batedor para descobrir.
                </span>
              </dd>
            )}
          </>
        )}
      </dl>

      {dados.herois
        .filter((h) => h.territorioId === t.id)
        .map((h) => (
          <p key={h.id} className="rounded-lg border border-ouro/40 bg-ouro/5 px-3 py-2 text-sm">
            <Icone de="🎖️" /> {h.nome}, seu herói, está aqui. Para levá-lo, marque a opção ao mandar tropas daqui.
          </p>
        ))}

      {povoado && <PainelPovoado povoado={povoado} donoId={t.dono_id} meuId={meuId} onMelhorado={onConstruido} agora={agora} />}

      {torre && (
        <div className={`rounded-lg border px-3 py-2 text-sm ${vindo.length > 0 ? 'border-sangue/70 bg-sangue/15' : 'border-couro bg-noite/60'}`}>
          <p className="font-semibold">{vindo.length > 0 ? <><Icone de="⚠️" />{' A torre avista marchas vindo'}</> : <><Icone de="🗼" />{' A torre não avista ninguém vindo'}</>}</p>
          <ul className="mt-1 space-y-1">
            {vindo.map((m) => (
              <li key={m.id} className="text-xs">
                {dados.jogadores.get(m.jogadorId)?.nome ?? 'Alguém'}:{' '}
                {m.tipo === 'reconhecimento'
                  ? <><Icone de="🔭" />{' batedor'}</>
                  : <>
                      <Icone de={m.tipo === 'saque' ? '💰' : '🚩'} /> {m.tipo === 'saque' ? 'saque' : 'conquista'} com {m.soldados}{' '}
                      {m.soldados === 1 ? 'soldado' : 'soldados'}
                    </>}{' '}
                vindo de {dados.territorios.find((x) => x.id === m.origemId)?.nome ?? '?'} · chega em{' '}
                <span className="tabular-nums">{m.chegadaEm > agora ? formatarDuracao(m.chegadaEm - agora) : 'instantes'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {minhas && totalUnidades(minhas) > 0 && (
        <div className="rounded-lg bg-noite/60 px-3 py-2 text-sm">
          <span className="text-pergaminho-escuro">{meu ? 'Suas tropas aqui: ' : 'Suas tropas de reforço aqui: '}</span>
          {TIPOS_UNIDADE.filter((tipo) => minhas[tipo] > 0)
            .map((tipo) => `${UNIDADES_INFO[tipo].icone} ${minhas[tipo]} ${UNIDADES_INFO[tipo].plural.toLowerCase()}`)
            .join(' · ')}
          {meu ? (
            <button
              onClick={onMover}
              className="mt-2 w-full rounded-lg border border-ouro/60 px-3 py-1.5 text-sm font-semibold text-ouro hover:bg-ouro/10"
            >
              <Icone de="🚶" /> Mover tropas ou reforçar um aliado
            </button>
          ) : (
            <>
              <span className="mt-1 block text-xs text-pergaminho-escuro">
                Defendem junto com as de {dono?.nome ?? 'seu aliado'} e voltam sozinhas quando o acesso militar acabar.
              </span>
              <button
                onClick={() => void chamarDeVolta()}
                disabled={chamando}
                className="mt-2 w-full rounded-lg border border-ouro/60 px-3 py-1.5 text-sm font-semibold text-ouro hover:bg-ouro/10 disabled:opacity-50"
              >
                <Icone de="↩️" /> Chamar de volta
              </button>
              {erroChamada && <p className="mt-1 text-xs text-red-300">{erroChamada}</p>}
            </>
          )}
        </div>
      )}

      {meu && (dados.reforcosRecebidos.get(t.id) ?? []).length > 0 && (
        <div className="rounded-lg border border-ouro/40 bg-ouro/5 px-3 py-2 text-sm">
          <p className="font-semibold">
            <Icone de="🛡️" /> Reforços de aliados
          </p>
          <ul className="mt-1 space-y-0.5 text-xs">
            {dados.reforcosRecebidos.get(t.id)!.map((r) => (
              <li key={r.donoId}>
                {dados.jogadores.get(r.donoId)?.nome ?? 'Aliado'}:{' '}
                {TIPOS_UNIDADE.filter((tipo) => r.tropas[tipo] > 0)
                  .map((tipo) => `${UNIDADES_INFO[tipo].icone} ${r.tropas[tipo]} ${UNIDADES_INFO[tipo].plural.toLowerCase()}`)
                  .join(' · ')}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-pergaminho-escuro">Defendem junto com as suas e dividem as perdas. Voltam quando o acesso militar acabar.</p>
        </div>
      )}

      {meu && estrutura?.tipo && <DestruirEstrutura territorioId={t.id} tipo={estrutura.tipo} onDestruida={onConstruido} />}
      {meu && !estrutura && (
        <PainelConstrucao
          territorioId={t.id}
          meuId={meuId}
          cidadePrincipal={t.cidade_principal}
          // As estruturas dos outros chegam sem tipo: um acampamento com tipo é sempre do próprio jogador.
          temAcampamento={[...dados.estruturas.values()].some((e) => e.tipo === 'acampamento')}
          onConstruido={onConstruido}
        />
      )}

      <PainelEstrada territorioId={t.id} estrada={dados.estradas.get(t.id)} meu={meu} meuId={meuId} agora={agora} onConstruido={onConstruido} />

      {(() => {
        // Vizinhos do outro lado de um rio ou cordilheira: encostam no mapa, mas não fazem fronteira.
        const bloqueados = dados.barreiras.flatMap((b) => {
          const outro = b.a === t.id ? b.b : b.b === t.id ? b.a : null;
          const nome = outro ? dados.territorios.find((x) => x.id === outro)?.nome : undefined;
          return nome ? [{ nome, tipo: b.tipo }] : [];
        });
        if (bloqueados.length === 0) return null;
        return (
          <p className="rounded-lg bg-noite/60 px-3 py-2 text-xs text-pergaminho-escuro">
            <b className="text-pergaminho">Sem passagem:</b>{' '}
            {bloqueados.map((x) => `${x.tipo === 'rio' ? '🌊 rio' : '⛰️ cordilheira'} com ${x.nome}`).join(' · ')}. Tropas e batedores não
            atravessam por ali: precisam dar a volta.
          </p>
        );
      })()}

      <div>
        <h3 className="mb-1.5 text-sm text-pergaminho-escuro">Vizinhos ({vizinhos.length})</h3>
        <ul className="flex flex-wrap gap-1.5">
          {vizinhos.map((v) => {
            const donoVizinho = v.dono_id ? dados.jogadores.get(v.dono_id) : null;
            const corVizinho = donoVizinho ? corDoJogador(donoVizinho) : null;
            return (
              <li key={v.id}>
                <button
                  onClick={() => onSelecionar(v.id)}
                  className="flex items-center gap-1.5 rounded-md border border-couro px-2 py-1 text-xs hover:border-ouro/60"
                >
                  <span className="size-2 rounded-full" style={{ background: corVizinho ?? COR_NEUTRA }} />
                  {v.nome}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {!meu && reconhecimento && (
        <InfoReconhecimento
          reconhecimento={reconhecimento}
          agora={agora}
          nomeDono={reconhecimento.donoId ? (dados.jogadores.get(reconhecimento.donoId)?.nome ?? 'Defensor') : 'Bárbaros'}
          cidadeLivre={povoado?.tipo === 'cidade_livre'}
          racaDono={reconhecimento.donoId ? dados.racas.get(reconhecimento.donoId) : undefined}
        />
      )}

      {!meu && alcancavel && (
        <div>
          <button
            onClick={() => void enviarBatedor()}
            disabled={enviandoBatedor || batedorACaminho}
            className="w-full rounded-lg border border-[#c39bd3]/70 px-3 py-2 text-sm font-semibold text-[#d9b8e6] hover:bg-[#c39bd3]/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {batedorACaminho
              ? <><Icone de="🔭" />{' Batedor a caminho…'}</>
              : <><Icone de="🔭" />{' '}{reconhecimento ? 'Mandar outro batedor' : 'Enviar batedor'}{' ('}{BALANCEAMENTO.reconhecimento.custoOuro}{' '}<Icone de="🪙" />{')'}</>}
          </button>
          {erroBatedor && <p className="mt-1.5 text-xs text-red-300">{erroBatedor}</p>}
        </div>
      )}

      {!meu && (
        <div>
          <button
            onClick={onAtacar}
            disabled={!podeAtacar}
            className="w-full rounded-lg bg-sangue px-3 py-2 text-sm font-semibold text-pergaminho hover:brightness-110 disabled:cursor-not-allowed disabled:bg-couro disabled:text-pergaminho-escuro"
          >
            <Icone de="⚔️" /> Atacar
          </button>
          <p className="mt-1.5 text-xs text-pergaminho-escuro">
            {!alcancavel
              ? 'Só dá para atacar territórios vizinhos aos seus (ou às terras de quem te deu acesso militar).'
              : !podeAtacar
                ? vizinhoDoMeu
                  ? 'Faz fronteira com você, mas não há tropas suas nos territórios vizinhos.'
                  : 'Dá para chegar pelo acesso militar, mas não há tropas suas nos territórios de onde se chega.'
                : escudo
                  ? `${dono?.nome} está com escudo por mais ${formatarDuracao(escudo - agora)}.`
                  : vizinhoDoMeu
                    ? 'Faz fronteira com você.'
                    : <><Icone de="🚪" />{' Dá para chegar pelo acesso militar.'}</>}
          </p>
        </div>
      )}
    </div>
  );
}
