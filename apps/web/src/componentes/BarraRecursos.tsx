import {
  RECURSOS,
  capacidadeArmazem,
  gastosHora,
  habitantesLivres,
  limitePopulacaoCidade,
  producaoHora,
  tempoProximoHabitanteMs,
  type EstadoCidade,
  type Exercito,
  type Recursos,
} from '@terra/regras';
import { COR_RECURSO } from '../lib/icones';
import { RECURSOS_INFO, formatarDuracao, formatarNumero, formatarRelogio, formatarTaxa } from '../lib/textos';
import Icone from './Icone';

type Props = {
  cidade: EstadoCidade;
  bonus: Recursos;
  /** Ouro das cidades livres, população a mais das vilas, limite da raça e crescimento a mais. */
  extras: { producaoFixaHora: Recursos; populacaoExtra: number; bonusPopulacaoMaxima: number; bonusCrescimento: number };
  /** Todas as tropas do jogador: comem comida e recebem soldo em ouro continuamente. */
  tropas: Exercito;
  /** Tropas mais as que estão em treino (ocupam população). */
  soldados: number;
};

/** Estoque de cada recurso (subindo em tempo real), saldo por hora e população. */
export default function BarraRecursos({ cidade, bonus, extras, tropas, soldados }: Props) {
  const teto = capacidadeArmazem(cidade.predios.armazem);
  const producao = producaoHora(cidade, bonus, extras.producaoFixaHora);
  const gastos = gastosHora(tropas, cidade.populacao);
  const saldo: Recursos = { comida: producao.comida - gastos.comida, madeira: producao.madeira, ouro: producao.ouro - gastos.ouro };
  const limite = limitePopulacaoCidade(cidade, extras.populacaoExtra, extras.bonusPopulacaoMaxima);
  const livres = habitantesLivres(cidade, soldados);
  const proximoHabitante = tempoProximoHabitanteMs(cidade, extras);
  const fome = saldo.comida < 0 && cidade.recursos.comida < 1;
  const semSoldo = saldo.ouro < 0 && cidade.recursos.ouro < 1;

  return (
    <div className="grid grid-cols-4 gap-2">
      {RECURSOS.map((r) => {
        const cheio = cidade.recursos[r] >= teto;
        const negativo = saldo[r] < 0;
        return (
          <div key={r} className="rounded-xl border border-couro bg-carvao/90 px-2.5 py-2 text-center sm:px-3">
            <div className="text-xs text-pergaminho-escuro">
              <Icone de={RECURSOS_INFO[r].icone} className={COR_RECURSO[r]} /> {RECURSOS_INFO[r].nome}
            </div>
            <div className={`font-semibold tabular-nums ${cheio ? 'text-ouro' : negativo && r === 'comida' && fome ? 'text-red-300' : 'text-pergaminho'}`}>
              {formatarNumero(cidade.recursos[r])}
            </div>
            <div
              className={`text-[11px] tabular-nums ${negativo ? 'text-red-300' : 'text-pergaminho-escuro/80'}`}
              title={
                r === 'comida'
                  ? `Produz ${formatarTaxa(producao.comida)}/h; o povo e as tropas comem ${formatarTaxa(gastos.comida)}/h.`
                  : r === 'ouro' && gastos.ouro > 0
                    ? `Produz ${formatarTaxa(producao.ouro)}/h; o soldo das tropas custa ${formatarTaxa(gastos.ouro)}/h.`
                    : undefined
              }
            >
              {cheio && !negativo ? 'armazém cheio' : `${negativo ? '' : '+'}${formatarTaxa(saldo[r])}/h`}
            </div>
          </div>
        );
      })}
      <div className="rounded-xl border border-couro bg-carvao/90 px-2.5 py-2 text-center sm:px-3">
        <div className="text-xs text-pergaminho-escuro">
          <Icone de="👥" /> Povo
        </div>
        <div className="font-semibold tabular-nums">
          {formatarNumero(cidade.populacao)}
          <span className="text-xs font-normal text-pergaminho-escuro">/{limite}</span>
        </div>
        <div className="text-[11px] text-pergaminho-escuro/80 tabular-nums">{livres} livres</div>
        <div
          className="text-[11px] text-pergaminho-escuro/80 tabular-nums"
          title={
            proximoHabitante === null
              ? 'Cidade cheia: evolua a Casa para caber mais gente.'
              : `Próximo habitante nasce em ${formatarDuracao(proximoHabitante)}.`
          }
        >
          {proximoHabitante === null ? (
            'cheia'
          ) : (
            <>
              <Icone de="👶" /> {formatarRelogio(proximoHabitante)}
            </>
          )}
        </div>
      </div>
      <p className={`col-span-4 text-center text-[11px] ${fome || semSoldo ? 'text-red-300' : 'text-pergaminho-escuro/70'}`}>
        {(fome || semSoldo || saldo.comida < 0 || saldo.ouro < 0) && <Icone de="⚠️" className="mr-1" />}
        {fome
          ? 'A comida acabou: o povo parou de crescer e as tropas estão desertando. Ponha mais gente na fazenda ou treine menos.'
          : semSoldo
            ? 'O ouro acabou: sem soldo, as tropas estão desertando. Ponha gente no Mercado, troque recursos ou treine menos.'
            : saldo.comida < 0
              ? `O povo e as tropas comem mais do que a fazenda produz: a comida acaba em ${formatarTaxa(cidade.recursos.comida / -saldo.comida)} h.`
              : saldo.ouro < 0
                ? `O soldo custa mais do que o Mercado rende: o ouro acaba em ${formatarTaxa(cidade.recursos.ouro / -saldo.ouro)} h.`
                : `Armazém guarda até ${formatarNumero(teto)} de cada recurso${RECURSOS.every((r) => producao[r] === 0) ? ' · coloque trabalhadores para produzir' : ''}`}
      </p>
    </div>
  );
}
