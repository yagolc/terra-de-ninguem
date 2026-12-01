import { TIPOS_UNIDADE, monopolioComercial, totalUnidades } from '@terra/regras';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import PainelAtaque from '../componentes/PainelAtaque';
import AvisoEvento from '../componentes/AvisoEvento';
import OrdemDaMarcha from '../componentes/OrdemDaMarcha';
import PainelMovimento from '../componentes/PainelMovimento';
import PainelTerritorio from '../componentes/PainelTerritorio';
import CanvasMapa from '../mapa/CanvasMapa';
import { resultadoDaHorda } from '../lib/hordas';
import { COR_NEUTRA, corDoJogador, useMapa } from '../lib/useMapa';
import { UNIDADES_INFO, formatarDuracao } from '../lib/textos';
import Icone from '../componentes/Icone';

type Etiqueta = 'legenda' | 'marchas' | 'ameacas';

/** Tela Mapa: carregada sob demanda (o Phaser só baixa quando o jogador abre a aba). */
export default function Mapa({ sessao }: { sessao: Session }) {
  const { dados, erro, recarregar } = useMapa();
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [modo, setModo] = useState<'detalhe' | 'ataque' | 'movimento'>('detalhe');
  const [aviso, setAviso] = useState<string | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  // No celular, legenda, marchas e ameaças ficam recolhidas em etiquetas para não tampar o mapa.
  const [aberto, setAberto] = useState<Etiqueta | null>(null);
  const meuId = sessao.user.id;

  useEffect(() => {
    const relogio = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(relogio);
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  if (erro) return <Aviso texto={erro} />;
  if (dados === undefined) return <Aviso texto="Desenrolando o mapa…" />;
  if (dados === null) return <Aviso texto="Esta temporada ainda não tem mapa. Ele aparece quando a próxima temporada começar." />;

  // Legenda: só quem tem território (ou reserva) nesta temporada.
  const presentes = new Set(dados.territorios.flatMap((t) => [t.dono_id, t.reservado_para]).filter((id): id is string => !!id));
  const legenda = [...presentes].map((id) => dados.jogadores.get(id)).filter((j) => !!j);
  const nomeDe = (id: string) => dados.territorios.find((t) => t.id === id)?.nome ?? '?';
  const proximaChegada = Math.min(...dados.marchas.map((m) => m.chegadaEm));
  const alternar = (qual: Etiqueta) => setAberto((atual) => (atual === qual ? null : qual));
  const ameacas = dados.marchasVistas;
  // Monopólio comercial (aberto a todos): todo mundo vê quem tem todas as cidades livres e quando vence.
  const monopolio = monopolioComercial(
    [...dados.povoados.values()]
      .filter((p) => p.tipo === 'cidade_livre')
      .map((p) => ({ donoId: dados.territorios.find((t) => t.id === p.territorioId)?.dono_id ?? null, posseDesde: p.posseDesde })),
    agora,
  );

  // Horda bárbara: a que vem (todos veem) ou, por 12 h, como terminou a última.
  const horda = dados.hordas[0];
  const recente = horda && (horda.aCaminho || agora - horda.chegadaEm < 12 * 60 * 60 * 1000) ? horda : null;
  const nomeJogador = (id: string | null) => (id === meuId ? 'Você' : id ? (dados.jogadores.get(id)?.nome ?? 'Alguém') : 'ninguém');

  function selecionar(id: string | null) {
    setSelecionado(id);
    setModo('detalhe');
    setAberto(null);
  }

  return (
    <div className="relative h-full overflow-hidden">
      <CanvasMapa dados={dados} meuId={meuId} selecionado={selecionado} onSelecionar={selecionar} />

      <div className="pointer-events-none absolute left-3 top-3 max-w-[calc(100%-1.5rem)] space-y-2 md:max-w-[60%]">
        {dados.arautos
          .filter((a) => a.ate > agora)
          .map((a) => {
            const jogador = dados.jogadores.get(a.jogadorId);
            return (
              <p
                key={a.id}
                className="break-words rounded-lg border-2 bg-noite/90 px-3 py-1.5 text-xs backdrop-blur"
                style={{ borderColor: jogador ? corDoJogador(jogador) : undefined }}
              >
                <Icone de="📯" /> <b className="text-ouro-claro">{a.jogadorId === meuId ? 'Seu arauto' : `Arauto de ${jogador?.nome ?? 'alguém'}`}:</b> {a.texto}
              </p>
            );
          })}
        {monopolio && (
          <p
            role="status"
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur ${monopolio.donoId === meuId ? 'border-ouro bg-noite/90 text-ouro' : 'border-sangue bg-sangue/85 text-pergaminho'}`}
          >
            <Icone de="⚖️" /> {monopolio.donoId === meuId ? 'Você tem' : `${dados.jogadores.get(monopolio.donoId)?.nome ?? 'Alguém'} tem`} todas as cidades
            livres: vence em{' '}
            <span className="tabular-nums">{monopolio.venceEm > agora ? formatarDuracao(monopolio.venceEm - agora) : 'instantes'}</span>
          </p>
        )}
        {dados.objetivosCumpridos.map((c) => (
          <p
            key={c.jogadorId}
            role="status"
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur ${c.jogadorId === meuId ? 'border-ouro bg-noite/90 text-ouro' : 'border-sangue bg-sangue/85 text-pergaminho'}`}
          >
            <Icone de="🏆" /> {c.jogadorId === meuId ? 'Você cumpriu' : `${dados.jogadores.get(c.jogadorId)?.nome ?? 'Alguém'} cumpriu`} o objetivo secreto: vence
            em <span className="tabular-nums">{c.venceEm > agora ? formatarDuracao(c.venceEm - agora) : 'instantes'}</span> se mantiver
            {c.jogadorId === meuId ? ' (você está sem escudo)' : ' (está sem escudo)'}
          </p>
        ))}
        <AvisoEvento agora={agora} />
        {recente && (
          <p
            role="status"
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur ${recente.aCaminho ? 'border-[#9b1b30] bg-[#9b1b30]/85 text-pergaminho' : 'border-couro bg-noite/85 text-pergaminho'}`}
          >
            <Icone de="☠️" />{' '}
            {recente.aCaminho ? (
              <>
                Horda bárbara ({totalUnidades(recente.tropas)} soldados) a caminho de {nomeDe(recente.territorioId)}
                {(() => {
                  const dono = dados.territorios.find((t) => t.id === recente.territorioId)?.dono_id ?? null;
                  return dono === meuId ? ' (seu)' : dono ? `, de ${nomeJogador(dono)}` : '';
                })()}
                : chega em{' '}
                <span className="tabular-nums">{recente.chegadaEm > agora ? formatarDuracao(recente.chegadaEm - agora) : 'instantes'}</span>
              </>
            ) : (
              resultadoDaHorda(recente, nomeJogador(recente.defensorId), nomeDe(recente.territorioId))
            )}
          </p>
        )}
        <div className="pointer-events-auto flex flex-wrap gap-2 md:hidden">
          {ameacas.length > 0 && (
            <button
              onClick={() => alternar('ameacas')}
              aria-expanded={aberto === 'ameacas'}
              className={`rounded-full border bg-sangue/85 px-3 py-1.5 text-xs font-semibold text-pergaminho backdrop-blur ${aberto === 'ameacas' ? 'border-ouro' : 'border-sangue'}`}
            >
              <Icone de="⚠️" /> {ameacas.length} vindo ·{' '}
              <span className="tabular-nums">{ameacas[0]!.chegadaEm > agora ? formatarDuracao(ameacas[0]!.chegadaEm - agora) : 'chegando…'}</span>
            </button>
          )}
          <button
            onClick={() => alternar('legenda')}
            aria-expanded={aberto === 'legenda'}
            className={`flex items-center gap-1.5 rounded-full border bg-noite/85 px-3 py-1.5 text-xs backdrop-blur ${aberto === 'legenda' ? 'border-ouro text-ouro' : 'border-couro'}`}
          >
            <span className="flex -space-x-1">
              {legenda.map((j) => (
                <span key={j.id} className="size-2.5 rounded-full ring-1 ring-noite" style={{ background: corDoJogador(j) }} />
              ))}
            </span>
            Jogadores
          </button>
          {dados.marchas.length > 0 && (
            <button
              onClick={() => alternar('marchas')}
              aria-expanded={aberto === 'marchas'}
              className={`rounded-full border bg-noite/85 px-3 py-1.5 text-xs backdrop-blur ${aberto === 'marchas' ? 'border-ouro text-ouro' : 'border-couro'}`}
            >
              <Icone de="🚩" /> {dados.marchas.length} {dados.marchas.length === 1 ? 'marcha' : 'marchas'} ·{' '}
              <span className="tabular-nums">{proximaChegada > agora ? formatarDuracao(proximaChegada - agora) : 'chegando…'}</span>
            </button>
          )}
        </div>

        {ameacas.length > 0 && (
          <div
            className={`rounded-lg border border-sangue bg-noite/90 px-3 py-2 text-xs backdrop-blur md:block ${aberto === 'ameacas' ? 'block' : 'hidden'}`}
          >
            <p className="mb-1 font-semibold text-red-300"><Icone de="⚠️" /> Suas torres avistam</p>
            <ul className="space-y-1">
              {ameacas.map((m) => (
                <li key={m.id}>
                  {dados.jogadores.get(m.jogadorId)?.nome ?? 'Alguém'}:{' '}
                  {m.tipo === 'reconhecimento' ? <><Icone de="🔭" />{' batedor'}</> : <><Icone de={m.tipo === 'saque' ? '💰' : '🚩'} /> {m.soldados} soldados</>} → {nomeDe(m.destinoId)}
                  {' · '}
                  <span className="tabular-nums">{m.chegadaEm > agora ? formatarDuracao(m.chegadaEm - agora) : 'chegando…'}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div
          className={`rounded-lg border border-couro bg-noite/85 px-3 py-2 text-xs backdrop-blur md:block ${aberto === 'legenda' ? 'block' : 'hidden'}`}
        >
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {legenda.map((j) => (
              <li key={j.id} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: corDoJogador(j) }} />
                {j.nome}
                {j.id === meuId && ' (você)'}
                {dados.ausentes.has(j.id) && (
                  <span title="Ausente: dias sem abrir o jogo. Os territórios dele se rebelam aos poucos"><Icone de="💤" /></span>
                )}
                {(() => {
                  // Acordos comerciais são públicos: 💰 com os parceiros de cada um.
                  const parceiros = dados.acordosComerciais
                    .filter((a) => a.ate > Date.now() && a.jogadores.includes(j.id))
                    .map((a) => dados.jogadores.get(a.jogadores[0] === j.id ? a.jogadores[1] : a.jogadores[0])?.nome ?? '?');
                  return parceiros.length > 0 ? (
                    <span title={`Acordo comercial com ${parceiros.join(' e ')}`} className="text-ouro">
                      <Icone de="💰" />
                    </span>
                  ) : null;
                })()}
                {(dados.cercos.get(j.id) ?? 0) > Date.now() && (
                  <span title="Sitiado: atacado por vários jogadores em pouco tempo, defende melhor por algumas horas" className="text-ouro">
                    <Icone de="⚔️" />
                  </span>
                )}
              </li>
            ))}
            <li className="flex items-center gap-1.5 text-pergaminho-escuro">
              <span className="size-2.5 rounded-full" style={{ background: COR_NEUTRA }} />
              Neutro
            </li>
            {dados.barreiras.length > 0 && (
              <>
                <li className="flex items-center gap-1.5 text-pergaminho-escuro">
                  <svg viewBox="0 0 24 10" className="h-2.5 w-6" aria-hidden>
                    <path d="M1 5 Q4 1 7 5 T13 5 T19 5 T23 5" fill="none" stroke="#10243d" strokeWidth="4" strokeLinecap="round" />
                    <path d="M1 5 Q4 1 7 5 T13 5 T19 5 T23 5" fill="none" stroke="#3a7bd5" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  Rio
                </li>
                <li className="flex items-center gap-1.5 text-pergaminho-escuro">
                  <svg viewBox="0 0 24 12" className="h-3 w-6" aria-hidden>
                    <path d="M1 11 L6 2 L11 11 Z M10 11 L15 4 L20 11 Z" fill="#8a7866" stroke="#1c1410" strokeWidth="1" />
                    <path d="M4.6 4.5 L6 2 L7.4 4.5 Z M13.9 5.6 L15 4 L16.1 5.6 Z" fill="#f1e6cf" />
                  </svg>
                  Cordilheira
                </li>
                <li className="text-pergaminho-escuro/80">não dá para passar</li>
              </>
            )}
          </ul>
          <p className="mt-1 text-pergaminho-escuro/80">Arraste para mover · role ou pince para zoom</p>
        </div>

        {dados.marchas.length > 0 && (
          <div
            className={`rounded-lg border border-couro bg-noite/85 px-3 py-2 text-xs backdrop-blur md:block ${aberto === 'marchas' ? 'block' : 'hidden'}`}
          >
            <p className="mb-1 font-semibold text-ouro">Suas marchas</p>
            <ul className="space-y-1">
              {dados.marchas.map((m) => {
                const falta = m.chegadaEm - agora;
                return (
                  <li key={m.id}>
                    {m.tipo === 'reconhecimento' || (m.tipo === 'retorno' && totalUnidades(m.tropas) === 0)
                      ? <Icone de="🔭" />
                      : m.tipo === 'retorno'
                        ? <Icone de="↩️" />
                        : m.tipo === 'movimento'
                          ? <Icone de="🚶" />
                          : m.tipo === 'reforco'
                            ? <Icone de="🛡️" />
                            : m.tipo === 'caravana'
                              ? <Icone de="📦" />
                          : m.tipo === 'saque'
                            ? <Icone de="💰" />
                            : <Icone de="🚩" />}{' '}
                    {m.tipo === 'reconhecimento'
                      ? `Batedor indo a ${nomeDe(m.destinoId)}`
                      : m.tipo === 'retorno' && totalUnidades(m.tropas) === 0
                        ? `Batedor voltando de ${nomeDe(m.origemId)}`
                        : m.tipo === 'retorno'
                          ? `Voltando de ${nomeDe(m.origemId)}`
                          : m.tipo === 'reforco'
                            ? `Reforço para ${nomeDe(m.destinoId)}`
                            : m.tipo === 'caravana'
                              ? `Caravana para ${nomeDe(m.destinoId)}`
                            : `${nomeDe(m.origemId)} → ${nomeDe(m.destinoId)}`}
                    {' · '}
                    {TIPOS_UNIDADE.filter((t) => m.tropas[t] > 0)
                      .map((t) => `${m.tropas[t]}${UNIDADES_INFO[t].icone}${UNIDADES_INFO[t].marca}`)
                      .join(' ')}
                    {' · '}
                    <span className="tabular-nums">{falta > 0 ? formatarDuracao(falta) : 'chegando…'}</span>
                    <OrdemDaMarcha
                      dados={dados}
                      marcha={m}
                      meuId={meuId}
                      agora={agora}
                      onEnviada={(mensagem) => {
                        setAviso(mensagem);
                        void recarregar();
                      }}
                    />
                  </li>
                );
              })}
            </ul>
            <p className="mt-1 text-pergaminho-escuro/80">
              {dados.marchas.reduce((soma, m) => soma + totalUnidades(m.tropas), 0)} soldados fora de casa
            </p>
          </div>
        )}
      </div>

      {aviso && (
        <div role="status" className="absolute inset-x-4 top-4 z-10 mx-auto max-w-md rounded-lg border border-musgo bg-[#1f2a17] px-4 py-3 text-sm shadow-xl">
          {aviso}
        </div>
      )}

      {selecionado && (
        <aside className="absolute inset-x-0 bottom-0 max-h-[60%] overflow-y-auto rounded-t-2xl border-t border-couro bg-carvao/95 p-4 backdrop-blur md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:max-h-none md:w-80 md:rounded-2xl md:border">
          {modo === 'movimento' ? (
            <PainelMovimento
              dados={dados}
              origemId={selecionado}
              meuId={meuId}
              agora={agora}
              onVoltar={() => setModo('detalhe')}
              onEnviado={(mensagem) => {
                setAviso(mensagem);
                selecionar(null);
                void recarregar();
              }}
            />
          ) : modo === 'ataque' ? (
            <PainelAtaque
              dados={dados}
              alvoId={selecionado}
              meuId={meuId}
              agora={agora}
              onVoltar={() => setModo('detalhe')}
              onEnviado={(mensagem) => {
                setAviso(mensagem);
                selecionar(null);
                void recarregar();
              }}
            />
          ) : (
            <PainelTerritorio
              dados={dados}
              id={selecionado}
              meuId={meuId}
              agora={agora}
              onSelecionar={selecionar}
              onAtacar={() => setModo('ataque')}
              onMover={() => setModo('movimento')}
              onBatedorEnviado={(mensagem) => {
                setAviso(mensagem);
                void recarregar();
              }}
              onConstruido={(mensagem) => {
                setAviso(mensagem);
                void recarregar();
              }}
            />
          )}
        </aside>
      )}
    </div>
  );
}

function Aviso({ texto }: { texto: string }) {
  return <div className="grid h-full place-items-center px-6 text-center text-pergaminho-escuro">{texto}</div>;
}
