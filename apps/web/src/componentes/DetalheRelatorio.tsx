import { BALANCEAMENTO, RECURSOS, TIPOS_UNIDADE, bonusDefesaRaca, exercito, qualidadeDaUnidade, totalUnidades, type Exercito, type TipoUnidade } from '@terra/regras';
import type { HeroiNoRelatorio, Relatorio } from '../lib/useRelatorios';
import { PETS_INFO } from '../lib/pets';
import { ESPECIALIDADES_INFO, RACAS_INFO, RECURSOS_INFO, TERRENOS_INFO, UNIDADES_INFO, formatarNumero, resumoDoHeroi } from '../lib/textos';
import Icone from './Icone';

function LinhaExercito({ rotulo, exercito, perdas, tipos }: { rotulo: string; exercito: Exercito; perdas: Exercito; tipos: readonly TipoUnidade[] }) {
  return (
    <tr className="border-t border-couro/60">
      <th className="py-1.5 pr-2 text-left font-normal text-pergaminho-escuro">{rotulo}</th>
      {tipos.map((t) => (
        <td key={t} className="px-1 py-1.5 text-center tabular-nums">
          {exercito[t]}
          {perdas[t] > 0 && <span className="block text-xs text-red-300">−{perdas[t]}</span>}
        </td>
      ))}
    </tr>
  );
}

function LinhaHeroi({ lado, heroi }: { lado: string; heroi: HeroiNoRelatorio }) {
  // Desde a temporada 6, os pontos; nas antigas, a especialidade.
  const detalhe = heroi.pontos ? resumoDoHeroi(heroi.pontos) : heroi.especialidade ? ESPECIALIDADES_INFO[heroi.especialidade].nome : '';
  return (
    <p className="text-xs">
      <Icone de="🎖️" /> {lado}: {heroi.nome} (nível {heroi.nivel}{detalhe ? ` · ${detalhe}` : ''}){heroi.ferido && <span className="text-red-300"> · ferido</span>}
    </p>
  );
}

/** Detalhe de uma batalha: exércitos, perdas, forças, modificadores, heróis e saque. */
export default function DetalheRelatorio({ relatorio, nomeDefensor }: { relatorio: Relatorio; nomeDefensor: string }) {
  const d = relatorio.dados;
  // Relatórios antigos têm só os três tipos; os novos podem ter recrutas e elites. Mostra as colunas que aparecem.
  const atacante = exercito(d.atacante);
  const defensor = exercito(d.defensor);
  const tipos = TIPOS_UNIDADE.filter((t) => qualidadeDaUnidade(t) === 'soldado' || atacante[t] > 0 || defensor[t] > 0);
  const saqueTotal = RECURSOS.reduce((s, r) => s + d.saque[r], 0);
  const bonus: string[] = [];
  if (d.terreno !== 'planicie') bonus.push(`${TERRENOS_INFO[d.terreno].icone} ${TERRENOS_INFO[d.terreno].efeito}`);
  if (d.muralha > 0) bonus.push(`🧱 muralha nível ${d.muralha}`);
  if (d.palicada) bonus.push('🪵 paliçada');
  if (d.povoado?.tipo === 'cidade_livre') bonus.push('⚖️ muralha da cidade livre');
  if (d.guardaReal) bonus.push(`👑 ${d.guardaReal} da Guarda Real`);
  if (d.miliciaLocal) bonus.push(`🛡️ ${d.miliciaLocal} da milícia local`);
  const reforco = (d.reforcos ?? []).reduce((soma, r) => soma + totalUnidades(r.tropas), 0);
  if (reforco > 0) bonus.push(`🛡️ ${reforco} de reforço de ${d.reforcos!.length === 1 ? 'um aliado' : `${d.reforcos!.length} aliados`}`);
  if (d.cerco) bonus.push(`⚔️ sitiado (+${Math.round(BALANCEAMENTO.cerco.bonusDefesa * 100)}%)`);
  if (d.racaDefensor && bonusDefesaRaca(d.racaDefensor, d.terreno) !== 0) {
    bonus.push(`${RACAS_INFO[d.racaDefensor].icone} defesa ${RACAS_INFO[d.racaDefensor].nome.toLowerCase()}`);
  }

  return (
    <div className="space-y-3 text-sm">
      {d.retomada && (
        <p className="rounded-lg border border-couro bg-noite/60 px-3 py-2">
          <Icone de="🔁" /> As tropas iam como reforço, mas o território caiu enquanto marchavam. Ao chegar, lutaram para retomá-lo.
        </p>
      )}
      <table className="w-full">
        <thead>
          <tr className="text-xs text-pergaminho-escuro">
            <th />
            {tipos.map((t) => (
              <th key={t} className="px-1 font-normal" title={UNIDADES_INFO[t].plural}>
                <Icone de={UNIDADES_INFO[t].icone} />
                {UNIDADES_INFO[t].marca}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <LinhaExercito rotulo="Atacante" exercito={atacante} perdas={exercito(d.perdasAtacante)} tipos={tipos} />
          <LinhaExercito rotulo={nomeDefensor} exercito={defensor} perdas={exercito(d.perdasDefensor)} tipos={tipos} />
        </tbody>
      </table>

      <p className="text-pergaminho-escuro">
        Força de ataque <span className="text-pergaminho">{formatarNumero(d.forcaAtaque)}</span> contra defesa{' '}
        <span className="text-pergaminho">{formatarNumero(d.forcaDefesa)}</span>
        {d.margem !== null && ` (${d.margem.toFixed(2).replace('.', ',')}×)`}
        {totalUnidades(d.defensor) === 0 && ' · ninguém defendia'}
        {bonus.length > 0 && ` · defesa com ${bonus.join(', ')}`}.
      </p>
      {d.heroiAtacante && <LinhaHeroi lado="Herói do atacante" heroi={d.heroiAtacante} />}
      {d.heroiDefensor && <LinhaHeroi lado={`Herói de ${nomeDefensor}`} heroi={d.heroiDefensor} />}

      {saqueTotal > 0 && (
        <p>
          <Icone de="💰" /> Saque:{' '}
          {RECURSOS.filter((r) => d.saque[r] > 0)
            .map((r) => `${RECURSOS_INFO[r].icone} ${formatarNumero(d.saque[r])}`)
            .join(' · ')}
          {d.povoado?.tipo === 'vila' && (d.vilaZerada ? ' · a vila foi saqueada e voltou ao nível 0' : ' · do estoque da vila')}
        </p>
      )}
      {d.vilaZerada && saqueTotal === 0 && <p><Icone de="🏘️" /> A vila foi saqueada e voltou ao nível 0.</p>}
      {d.pet && (
        <p>
          <Icone de={PETS_INFO[d.pet.tipo].icone} />{' '}
          {d.pet.acao === 'resgatou'
            ? `O atacante resgatou o próprio ${PETS_INFO[d.pet.tipo].nome.toLowerCase()}, que estava refém aqui.`
            : `O ${PETS_INFO[d.pet.tipo].nome.toLowerCase()} do defensor foi levado como refém.`}
        </p>
      )}
      {d.milicia && (
        <p>
          <Icone de="⚖️" /> A cidade livre jurou lealdade: {BALANCEAMENTO.povoados.cidadeLivre.milicia} lanceiros de milícia passam a defendê-la para o
          conquistador, sem ocupar população.
        </p>
      )}
    </div>
  );
}
