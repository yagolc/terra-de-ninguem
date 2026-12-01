import type { Session } from '@supabase/supabase-js';
import { BALANCEAMENTO } from '@terra/regras';
import { useRef, useState } from 'react';
import DetalheRelatorio from '../componentes/DetalheRelatorio';
import InfoReconhecimento from '../componentes/InfoReconhecimento';
import Ilustracao from '../componentes/Ilustracao';
import { imagemDaHorda } from '../lib/arte';
import { resultadoDaHorda } from '../lib/hordas';
import { musica } from '../lib/musica';
import { useRelatorios, type Relatorio } from '../lib/useRelatorios';
import Icone from '../componentes/Icone';

const quando = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Tela Relatórios: batalhas em que o jogador atacou ou foi atacado, da mais recente para a mais antiga. */
export default function Relatorios({ sessao }: { sessao: Session }) {
  const { estado, erro } = useRelatorios();
  const [aberto, setAberto] = useState<string | null>(null);
  // Relatórios novos que já tocaram o tema de vitória ou derrota (uma vez cada).
  const tocados = useRef(new Set<string>());
  const meuId = sessao.user.id;

  if (erro) return <p className="p-6 text-center text-pergaminho-escuro">{erro}</p>;
  if (!estado) return <p className="p-6 text-center text-pergaminho-escuro">Buscando os relatórios…</p>;

  const { relatorios, nomesTerritorios, nomesJogadores, reconhecimentos, hordas, devolvidas, rebelioes, cidadesLivres, racas } = estado;
  // Batalhas, batedores e hordas bárbaras contra o jogador numa lista só, do mais recente para o mais antigo.
  const itens = [
    ...relatorios.map((r) => ({ tipo: 'batalha' as const, quando: Date.parse(r.criado_em), r })),
    ...reconhecimentos.map((rec) => ({ tipo: 'batedor' as const, quando: rec.disponivelEm, rec })),
    ...hordas.filter((h) => h.defensorId === meuId).map((h) => ({ tipo: 'horda' as const, quando: h.chegadaEm, h })),
    ...devolvidas.map((d) => ({ tipo: 'devolvida' as const, quando: d.criadoEm, d })),
    ...rebelioes.map((rb) => ({ tipo: 'rebeliao' as const, quando: rb.criadoEm, rb })),
  ].sort((a, b) => b.quando - a.quando);
  const nomeTerritorio = (id: string) => nomesTerritorios.get(id) ?? 'território desconhecido';
  const nomeDefensor = (r: Relatorio) => (r.defensor_id ? (nomesJogadores.get(r.defensor_id) ?? 'Defensor') : 'Bárbaros');

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h2 className="mb-4 font-titulo text-lg text-ouro">Relatórios de batalha</h2>
      {itens.length === 0 ? (
        <p className="rounded-xl border border-couro bg-carvao/90 p-4 text-sm text-pergaminho-escuro">
          Nenhuma batalha ainda. Quando você atacar, for atacado ou mandar um batedor, o resultado aparece aqui.
        </p>
      ) : (
        <ul className="space-y-2">
          {itens.map((item) => {
            if (item.tipo === 'rebeliao') {
              const { rb } = item;
              return (
                <li key={`rebeliao-${rb.id}`} className={`rounded-xl border bg-carvao/90 p-4 ${rb.lido ? 'border-couro' : 'border-ouro/60'}`}>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl leading-none" aria-hidden>
                      <Icone de="🏴" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {nomeTerritorio(rb.territorioId)} se rebelou
                        {!rb.lido && <span className="ml-2 rounded bg-ouro px-1.5 py-0.5 text-[10px] font-bold text-noite">NOVO</span>}
                      </span>
                      <span className="block text-sm text-pergaminho-escuro">
                        Você ficou {BALANCEAMENTO.ausencia.diasParaAusente} dias sem aparecer e o território passou para os bárbaros,
                        com as tropas que estavam lá e mais rebeldes. Para tê-lo de volta, só conquistando de novo.
                      </span>
                      <span className="block text-xs text-pergaminho-escuro">{quando.format(new Date(rb.criadoEm))}</span>
                    </span>
                  </div>
                </li>
              );
            }
            if (item.tipo === 'devolvida') {
              const { d } = item;
              const novoDono = d.novoDonoId ? (nomesJogadores.get(d.novoDonoId) ?? 'outro jogador') : 'outro jogador';
              const total = d.tropas.lanceiro + d.tropas.arqueiro + d.tropas.cavalaria;
              return (
                <li key={`devolvida-${d.id}`} className={`rounded-xl border bg-carvao/90 p-4 ${d.lido ? 'border-couro' : 'border-ouro/60'}`}>
                  <div className="flex items-start gap-3">
                    <span className="text-2xl leading-none" aria-hidden>
                      <Icone de="↩️" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        Tropas voltaram de {nomeTerritorio(d.territorioId)} sem lutar
                        {!d.lido && <span className="ml-2 rounded bg-ouro px-1.5 py-0.5 text-[10px] font-bold text-noite">NOVO</span>}
                      </span>
                      <span className="block text-sm text-pergaminho-escuro">
                        {d.motivo === 'pacto'
                          ? `Enquanto marchavam, você fez um pacto de não agressão com ${novoDono}.`
                          : `Enquanto marchavam, o território virou de ${novoDono}, e na proteção de iniciante ninguém ataca jogadores.`}{' '}
                        Os {total} soldados voltam para {nomeTerritorio(d.origemId)}.
                      </span>
                      <span className="block text-xs text-pergaminho-escuro">{quando.format(new Date(d.criadoEm))}</span>
                    </span>
                  </div>
                </li>
              );
            }
            if (item.tipo === 'horda') {
              const { h } = item;
              const venci = h.vencedor === 'defensor';
              return (
                <li key={`horda-${h.id}`} className="rounded-xl border border-[#9b1b30]/70 bg-carvao/90 p-4">
                  <div className="flex items-start gap-3">
                    {imagemDaHorda() ? (
                      <Ilustracao src={imagemDaHorda()!} className="size-16 shrink-0" />
                    ) : (
                      <span className="text-2xl leading-none" aria-hidden>
                        <Icone de="☠️" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">Horda bárbara em {nomeTerritorio(h.territorioId)}</span>
                      <span className={`block text-sm ${venci ? 'text-[#9fd39a]' : 'text-red-300'}`}>
                        {resultadoDaHorda(h, 'Você', nomeTerritorio(h.territorioId))}
                      </span>
                      <span className="block text-xs text-pergaminho-escuro">
                        {quando.format(new Date(h.chegadaEm))} · {h.tropas.lanceiro + h.tropas.arqueiro + h.tropas.cavalaria} bárbaros
                        {h.resultado?.saque &&
                          h.resultado.saque.comida + h.resultado.saque.madeira + h.resultado.saque.ouro > 0 &&
                          <>{' · levaram '}{h.resultado.saque.comida}{' '}<Icone de="🌾" />{' '}{h.resultado.saque.madeira}{' '}<Icone de="🪵" />{' '}{h.resultado.saque.ouro}{' '}<Icone de="🪙" /></>}
                      </span>
                    </span>
                  </div>
                </li>
              );
            }
            if (item.tipo === 'batedor') {
              const { rec } = item;
              const chave = `batedor-${rec.territorioId}-${rec.observadoEm}`;
              const dono = rec.donoId ? (nomesJogadores.get(rec.donoId) ?? 'Defensor') : 'Bárbaros';
              return (
                <li key={chave} className={`rounded-xl border bg-carvao/90 ${rec.lido ? 'border-couro' : 'border-[#c39bd3]/70'}`}>
                  <button onClick={() => setAberto(aberto === chave ? null : chave)} className="flex w-full items-start gap-3 p-4 text-left">
                    <span className="text-2xl leading-none" aria-hidden>
                      <Icone de="🔭" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        Reconhecimento de {nomeTerritorio(rec.territorioId)}
                        {!rec.lido && <span className="ml-2 rounded bg-[#c39bd3] px-1.5 py-0.5 text-[10px] font-bold text-noite">NOVO</span>}
                      </span>
                      <span className="block text-sm text-pergaminho-escuro">
                        {dono}: {rec.tropas.lanceiro + rec.tropas.arqueiro + rec.tropas.cavalaria} tropas
                      </span>
                      <span className="block text-xs text-pergaminho-escuro">{quando.format(new Date(rec.disponivelEm))}</span>
                    </span>
                    <span className="text-pergaminho-escuro">{aberto === chave ? '▲' : '▼'}</span>
                  </button>
                  {aberto === chave && (
                    <div className="border-t border-couro px-4 pb-4 pt-3">
                      <InfoReconhecimento
                        reconhecimento={rec}
                        agora={Date.now()}
                        nomeDono={dono}
                        cidadeLivre={cidadesLivres.has(rec.territorioId)}
                        racaDono={rec.donoId ? racas.get(rec.donoId) : undefined}
                      />
                    </div>
                  )}
                </li>
              );
            }
            const { r } = item;
            const souAtacante = r.atacante_id === meuId;
            const venci = (r.vencedor === 'atacante') === souAtacante;
            const naoLido = souAtacante ? !r.lido_atacante : !r.lido_defensor;
            const encontro = r.tipo === 'encontro';
            const outro = nomesJogadores.get(souAtacante ? (r.defensor_id ?? '') : r.atacante_id) ?? 'um inimigo';
            const titulo = encontro
              ? `Encontro na estrada com ${outro}`
              : souAtacante
                ? `${r.tipo === 'saque' ? 'Saque' : 'Ataque'} a ${nomeTerritorio(r.territorio_id)}`
                : `${nomesJogadores.get(r.atacante_id) ?? 'Alguém'} atacou ${nomeTerritorio(r.territorio_id)}`;
            const resumo = encontro
              ? venci
                ? 'Vitória em campo aberto: seu exército segue em frente.'
                : 'Derrota em campo aberto: os sobreviventes voltam para onde saíram.'
              : r.conquistou
              ? souAtacante
                ? 'Território conquistado!'
                : 'Você perdeu o território.'
              : venci
                ? souAtacante
                  ? r.tipo === 'conquista'
                    ? 'Vitória, mas sem folga para conquistar.'
                    : 'Vitória.'
                  : 'Defesa vitoriosa.'
                : souAtacante
                  ? 'Derrota: os sobreviventes voltam para casa.'
                  : 'Defesa derrotada. Você ganhou um escudo.';
            return (
              <li key={r.id} className={`rounded-xl border bg-carvao/90 ${naoLido ? 'border-ouro/60' : 'border-couro'}`}>
                <button
                  onClick={() => {
                    setAberto(aberto === r.id ? null : r.id);
                    if (naoLido && !tocados.current.has(r.id)) {
                      tocados.current.add(r.id);
                      musica.tocarTema(venci ? 'vitoria' : 'derrota');
                    }
                  }}
                  className="flex w-full items-start gap-3 p-4 text-left"
                >
                  <span className="text-2xl leading-none" aria-hidden>
                    {souAtacante || encontro ? <Icone de="⚔️" /> : <Icone de="🛡️" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {titulo}
                      {naoLido && <span className="ml-2 rounded bg-ouro px-1.5 py-0.5 text-[10px] font-bold text-noite">NOVO</span>}
                    </span>
                    <span className={`block text-sm ${venci ? 'text-[#9fd39a]' : 'text-red-300'}`}>{resumo}</span>
                    <span className="block text-xs text-pergaminho-escuro">
                      {quando.format(new Date(r.criado_em))} ·{' '}
                      {encontro
                        ? `você ia para ${nomeTerritorio(souAtacante ? r.territorio_id : (r.dados.destinoDefensor ?? r.origem_id))}`
                        : `saindo de ${nomeTerritorio(r.origem_id)}`}
                    </span>
                  </span>
                  <span className="text-pergaminho-escuro">{aberto === r.id ? '▲' : '▼'}</span>
                </button>
                {aberto === r.id && (
                  <div className="border-t border-couro px-4 pb-4 pt-3">
                    <DetalheRelatorio relatorio={r} nomeDefensor={nomeDefensor(r)} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
