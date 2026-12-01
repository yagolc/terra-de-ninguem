import {
  BALANCEAMENTO,
  MENSAGENS_TREINO,
  cancelarTreino,
  RECURSOS,
  CLASSES_UNIDADE,
  QUALIDADES,
  tipoDaUnidade,
  type ClasseUnidade,
  type Qualidade,
  consumoComidaHora,
  soldoOuroHora,
  custoTreino,
  habitantesLivres,
  somarExercitos,
  soldadosNaConta,
  vagasDoQuartel,
  totalUnidades,
  verificarTreino,
  type EstadoCidade,
  type Exercito,
  type TipoUnidade,
} from '@terra/regras';
import { useState } from 'react';
import { imagemDoTreino } from '../lib/arte';
import Ilustracao from './Ilustracao';
import { CLASSES_INFO, QUALIDADES_INFO, RECURSOS_INFO, UNIDADES_INFO, formatarDuracao, formatarNumero, formatarTaxa, listarRecursos } from '../lib/textos';
import { COR_RECURSO } from '../lib/icones';
import Icone from './Icone';
import JanelaConfirmacao from './JanelaConfirmacao';
import type { Acampamento, LoteNaFila } from '../lib/useCidade';

type Props = {
  cidade: EstadoCidade;
  tropas: Exercito;
  emMarcha: Exercito;
  fila: LoteNaFila[];
  /** Acampamento militar do jogador: os lotes podem ficar prontos lá em vez de na cidade. */
  acampamento: Acampamento | null;
  soldados: number;
  agora: number;
  ocupado: boolean;
  onTreinar: (tipo: TipoUnidade, quantidade: number, noAcampamento: boolean) => void;
  /** Cancela o lote que termina em `prontoEm` (depois da confirmação). */
  onCancelar: (prontoEm: number) => void;
};

/** Quanto dá para treinar agora, limitado por recursos, habitantes livres e vagas do Quartel. */
function maximoTreinavel(cidade: EstadoCidade, tipo: TipoUnidade, soldados: number, exercito: number): number {
  const custo = BALANCEAMENTO.unidades[tipo].custo;
  const porRecurso = RECURSOS.filter((r) => custo[r] > 0).map((r) => Math.floor(cidade.recursos[r] / custo[r]));
  return Math.max(0, Math.min(habitantesLivres(cidade, soldados), vagasDoQuartel(cidade.predios.quartel) - exercito, ...porRecurso));
}

/** Exército do jogador e treino de tropas no quartel. */
export default function PainelQuartel({ cidade, tropas, emMarcha, fila, acampamento, soldados, agora, ocupado, onTreinar, onCancelar }: Props) {
  // O tipo treinado sai da classe (aba) e da qualidade (recruta, soldado, elite).
  const [classe, setClasse] = useState<ClasseUnidade>('lanceiro');
  const [qualidade, setQualidade] = useState<Qualidade>('soldado');
  const tipo: TipoUnidade = tipoDaUnidade(classe, qualidade);
  const [noAcampamento, setNoAcampamento] = useState(false);
  const acampamentoPronto = !!acampamento && acampamento.prontoEm <= agora;
  const destinoAcampamento = noAcampamento && acampamentoPronto;
  const [quantidade, setQuantidade] = useState(1);
  // Posição na fila do lote que o jogador quer cancelar (abre a confirmação).
  const [aCancelar, setACancelar] = useState<number | null>(null);

  if (cidade.predios.quartel < 1) {
    return (
      <section className="rounded-xl border border-couro bg-carvao/90 p-4">
        <h2 className="font-titulo text-lg text-ouro">Exército</h2>
        <p className="mt-1 text-sm text-pergaminho-escuro">Construa o Quartel para treinar lanceiros, arqueiros e cavalaria.</p>
      </section>
    );
  }

  // Tropas paradas, em marcha e em treino: ocupam as vagas do Quartel (o herói não).
  const exercito = soldadosNaConta(totalUnidades(somarExercitos(tropas, emMarcha)), fila);
  const vagas = vagasDoQuartel(cidade.predios.quartel);
  const maximo = maximoTreinavel(cidade, tipo, soldados, exercito);
  const verificacao = verificarTreino({
    cidade,
    tipo,
    quantidade,
    soldados,
    exercito,
    fila,
    agora,
    ...(destinoAcampamento ? { noAcampamento: { pronto: true } } : {}),
  });
  const custo = custoTreino(tipo, quantidade);
  const atributos = BALANCEAMENTO.unidades[tipo];
  const imagem = imagemDoTreino(classe);

  return (
    <section className="rounded-xl border border-couro bg-carvao/90 p-4">
      <h2 className="font-titulo text-lg text-ouro">Exército</h2>
      <ul className="mt-2 grid grid-cols-3 gap-2 text-center">
        {CLASSES_UNIDADE.map((c) => {
          // Total da classe e, embaixo, quantos são recrutas e elites.
          const doTipo = (q: Qualidade) => tropas[tipoDaUnidade(c, q)];
          return (
            <li key={c} className="rounded-lg bg-noite/60 px-2 py-1.5">
              <Icone de={CLASSES_INFO[c].icone} tamanho={22} className="text-ouro-claro" />
              <div className="font-semibold tabular-nums">{QUALIDADES.reduce((s, q) => s + doTipo(q), 0)}</div>
              <div className="text-[11px] text-pergaminho-escuro">{CLASSES_INFO[c].plural}</div>
              {(doTipo('recruta') > 0 || doTipo('elite') > 0) && (
                <div className="text-[10px] tabular-nums text-pergaminho-escuro">
                  {doTipo('elite') > 0 && `${doTipo('elite')}★ `}
                  {doTipo('soldado')} {doTipo('recruta') > 0 && ` ${doTipo('recruta')}ʳ`}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className={`mt-1.5 text-xs ${exercito >= vagas ? 'text-ouro-claro' : 'text-pergaminho-escuro'}`}>
        Exército: {exercito}/{vagas} vagas do Quartel{exercito >= vagas ? ' (cheio: evolua o Quartel para treinar mais)' : ''}.
      </p>
      <p className="mt-1 text-xs text-pergaminho-escuro">
        {totalUnidades(emMarcha) > 0 && `${totalUnidades(emMarcha)} em marcha, fora de casa. `}
        {totalUnidades(tropas) + totalUnidades(emMarcha) > 0
          ? `Todas comem ${formatarTaxa(consumoComidaHora(somarExercitos(tropas, emMarcha)))} de comida e recebem ${formatarTaxa(soldoOuroHora(somarExercitos(tropas, emMarcha)))} de ouro de soldo por hora.`
          : 'Nenhuma tropa ainda. Cada soldado ocupa 1 habitante, come comida e recebe soldo em ouro.'}
      </p>

      <h3 className="mt-4 text-sm font-semibold">Treinar</h3>
      <div role="tablist" className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-noite/70 p-1">
        {CLASSES_UNIDADE.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={c === classe}
            onClick={() => {
              setClasse(c);
              setQuantidade(1);
            }}
            className={`rounded-md px-1 py-1.5 text-xs font-medium ${c === classe ? 'bg-couro text-ouro' : 'text-pergaminho-escuro hover:text-pergaminho'}`}
          >
            <Icone de={CLASSES_INFO[c].icone} /> {CLASSES_INFO[c].nome}
          </button>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-3 gap-1" role="radiogroup" aria-label="Qualidade">
        {QUALIDADES.map((q) => {
          const travada = cidade.predios.quartel < BALANCEAMENTO.qualidades[q].quartelMinimo;
          return (
            <button
              key={q}
              role="radio"
              aria-checked={q === qualidade}
              disabled={travada}
              title={travada ? `Pede o Quartel ${BALANCEAMENTO.qualidades[q].quartelMinimo}.` : QUALIDADES_INFO[q].descricao}
              onClick={() => {
                setQualidade(q);
                setQuantidade(1);
              }}
              className={`rounded-md border px-1 py-1 text-[11px] ${q === qualidade ? 'border-ouro text-ouro' : 'border-couro text-pergaminho-escuro hover:text-pergaminho'} disabled:opacity-40`}
            >
              {travada && <Icone de="🔒" />} {QUALIDADES_INFO[q].nome} {QUALIDADES_INFO[q].marca}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center gap-3">
        {imagem && <Ilustracao src={imagem} className="size-24 shrink-0" />}
        <div>
          <p className="text-xs text-pergaminho-escuro">{UNIDADES_INFO[tipo].descricao}</p>
          <p className="mt-1 text-xs tabular-nums text-pergaminho-escuro">
            <Icone de="⚔" /> {atributos.ataque} · <Icone de="🛡" /> {atributos.defesa} · velocidade {atributos.velocidade} léguas/h · carrega {atributos.carga} ·
            come {atributos.consumoComidaHora}/h · soldo {formatarTaxa(atributos.soldoOuroHora)} de ouro/h
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          aria-label="Menos"
          onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
          className="size-8 rounded-md border border-couro text-lg leading-none hover:border-ouro/60"
        >
          −
        </button>
        <input
          type="number"
          min={1}
          inputMode="numeric"
          value={quantidade}
          onChange={(e) => setQuantidade(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
          className="w-16 rounded-md border border-couro bg-noite/70 px-2 py-1 text-center tabular-nums focus:border-ouro focus:outline-none"
          aria-label="Quantidade"
        />
        <button
          aria-label="Mais"
          onClick={() => setQuantidade((q) => q + 1)}
          className="size-8 rounded-md border border-couro text-lg leading-none hover:border-ouro/60"
        >
          +
        </button>
        <button
          onClick={() => setQuantidade(Math.max(1, maximo))}
          disabled={maximo < 1}
          className="rounded-md border border-couro px-2 py-1 text-xs text-pergaminho-escuro hover:text-pergaminho disabled:opacity-40"
        >
          máx. {maximo}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums">
        {RECURSOS.filter((r) => custo[r] > 0).map((r) => (
          <span key={r} className={cidade.recursos[r] >= custo[r] ? '' : 'text-red-300'}>
            <Icone de={RECURSOS_INFO[r].icone} className={COR_RECURSO[r]} /> {formatarNumero(custo[r])}
          </span>
        ))}
        {verificacao.ok && <span className="text-pergaminho-escuro"><Icone de="⏱" /> pronto em {formatarDuracao(verificacao.prontoEm - agora)}</span>}
      </div>

      {acampamento && (
        <fieldset className="mt-3 rounded-lg border border-couro bg-noite/50 p-2.5 text-sm">
          <legend className="px-1 text-xs text-pergaminho-escuro">Ficam prontos em</legend>
          <div className="flex flex-wrap gap-x-4">
            <label className="flex items-center gap-2">
              <input type="radio" name="destino-treino" checked={!destinoAcampamento} onChange={() => setNoAcampamento(false)} className="accent-[#d4a64a]" />
              <Icone de="🏰" /> Cidade
            </label>
            <label className={`flex items-center gap-2 ${acampamentoPronto ? '' : 'opacity-50'}`}>
              <input
                type="radio"
                name="destino-treino"
                checked={destinoAcampamento}
                disabled={!acampamentoPronto}
                onChange={() => setNoAcampamento(true)}
                className="accent-[#d4a64a]"
              />
              <Icone de="⛺" /> {acampamento.nome}
              {!acampamentoPronto && <span className="text-xs text-pergaminho-escuro">(pronto em {formatarDuracao(acampamento.prontoEm - agora)})</span>}
            </label>
          </div>
        </fieldset>
      )}

      <button
        onClick={() => onTreinar(tipo, quantidade, destinoAcampamento)}
        disabled={!verificacao.ok || ocupado}
        className="mt-3 w-full rounded-lg bg-ouro px-3 py-2 text-sm font-semibold text-noite hover:bg-ouro-claro disabled:cursor-not-allowed disabled:bg-couro disabled:text-pergaminho-escuro"
      >
        Treinar {quantidade} {quantidade === 1 ? UNIDADES_INFO[tipo].nome.toLowerCase() : UNIDADES_INFO[tipo].plural.toLowerCase()}
      </button>
      {!verificacao.ok && verificacao.motivo !== 'recursos_insuficientes' && (
        <p className="mt-1.5 text-xs text-red-300">{MENSAGENS_TREINO[verificacao.motivo]}</p>
      )}

      {fila.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold">
            Fila do quartel{' '}
            <span className="font-normal text-pergaminho-escuro">
              ({fila.length}/{BALANCEAMENTO.treino.maxLotesNaFila})
            </span>
          </h3>
          <ol className="mt-1.5 space-y-1 text-sm">
            {fila.map((lote, i) => (
              <li key={`${lote.prontoEm}-${i}`} className="flex items-center gap-2 rounded-md bg-noite/60 px-2.5 py-1.5">
                <span className="flex-1">
                  <Icone de={UNIDADES_INFO[lote.tipo].icone} /> {lote.quantidade} {UNIDADES_INFO[lote.tipo].plural.toLowerCase()}
                  {lote.territorioId && (
                    <span className="block text-xs text-pergaminho-escuro">
                      <Icone de="⛺" /> no acampamento{acampamento?.territorioId === lote.territorioId ? ` em ${acampamento.nome}` : ''}
                    </span>
                  )}
                </span>
                <span className="tabular-nums text-pergaminho-escuro">{formatarDuracao(lote.prontoEm - agora)}</span>
                <button
                  onClick={() => setACancelar(i)}
                  disabled={ocupado}
                  aria-label={`Cancelar treino de ${lote.quantidade} ${UNIDADES_INFO[lote.tipo].plural.toLowerCase()}`}
                  title="Cancelar"
                  className="-my-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-pergaminho-escuro hover:bg-sangue/40 hover:text-pergaminho disabled:opacity-40"
                >
                  ✕
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      {aCancelar !== null && fila[aCancelar] && (() => {
        const lote = fila[aCancelar]!;
        const previa = cancelarTreino({ fila, indice: aCancelar, agora });
        return (
          <JanelaConfirmacao
            titulo="Cancelar treino?"
            confirmar="Cancelar treino"
            onConfirmar={() => onCancelar(lote.prontoEm)}
            onFechar={() => setACancelar(null)}
          >
            <p>
              {lote.quantidade} {(lote.quantidade === 1 ? UNIDADES_INFO[lote.tipo].nome : UNIDADES_INFO[lote.tipo].plural).toLowerCase()} saem da
              fila e os habitantes voltam a ficar livres.
            </p>
            {previa.ok && (
              <p>
                Volta tudo o que foi pago: <span className="tabular-nums">{listarRecursos(previa.devolver)}</span>.
              </p>
            )}
          </JanelaConfirmacao>
        );
      })()}
    </section>
  );
}
