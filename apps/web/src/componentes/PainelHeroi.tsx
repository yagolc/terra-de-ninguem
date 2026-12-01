import {
  BALANCEAMENTO,
  MENSAGENS_REDISTRIBUIR,
  MENSAGENS_TREINO_HEROI,
  TIPOS_ESPECIALIDADE,
  atributoPrincipal,
  bonusHeroi,
  custoTreinoHeroi,
  experienciaParaSubir,
  heroiEmTreino,
  heroiFerido,
  heroisPermitidos,
  quartelParaProximoHeroi,
  nomeHeroiValido,
  pontosLivres,
  tempoTreinoHeroiMs,
  temRecursos,
  verificarRedistribuicao,
  verificarTreinoHeroi,
  type EstadoCidade,
  type Especialidade,
  type Heroi,
} from '@terra/regras';
import { useState } from 'react';
import { imagemDoHeroi } from '../lib/arte';
import { ESPECIALIDADES_INFO, formatarDuracao, listarRecursos } from '../lib/textos';
import Ilustracao from './Ilustracao';
import Icone from './Icone';

type Props = {
  /** Os heróis (cavaleiros) do jogador. */
  herois: readonly (Heroi & { id: string })[];
  cidade: EstadoCidade;
  /** Território da cidade principal. */
  cidadeTerritorioId: string | null;
  /** Nome de cada território do jogador, para dizer onde o herói está. */
  nomeDoTerritorio: (id: string) => string | null;
  habitantesLivres: number;
  agora: number;
  ocupado: boolean;
  onRecrutar: (nome: string) => void;
  onTreinar: (heroiId: string) => void;
  onPonto: (heroiId: string, atributo: Especialidade) => void;
  onRedistribuir: (heroiId: string) => void;
};

type PropsDoHeroi = Omit<Props, 'onTreinar' | 'onPonto' | 'onRedistribuir'> & {
  heroi: Heroi;
  onTreinar: () => void;
  onPonto: (atributo: Especialidade) => void;
  onRedistribuir: () => void;
};

const H = BALANCEAMENTO.herois;
const pct = (fracao: number) => `+${Math.round(fracao * 100)}%`;

/**
 * Heróis do jogador (cavaleiros: 1 no Quartel 1, 2 no 5, 3 no 9): cada um com nível, experiência, pontos, onde está,
 * treino e troca de pontos; e o recrutamento enquanto houver vaga.
 */
export default function PainelHeroi(props: Props) {
  const permitidos = heroisPermitidos(props.cidade.predios.quartel);
  const proximo = quartelParaProximoHeroi(props.herois.length);
  return (
    <section className="space-y-4 rounded-xl border border-couro bg-carvao/90 p-4">
      <h2 className="font-titulo text-lg text-ouro">
        <Icone de="🎖️" /> {props.herois.length > 1 ? 'Heróis' : 'Herói'}
      </h2>
      {props.herois.map((heroi, i) => (
        <div key={heroi.id} className={i > 0 ? 'border-t border-couro/60 pt-3' : ''}>
          <Status
            {...props}
            heroi={heroi}
            onTreinar={() => props.onTreinar(heroi.id)}
            onPonto={(atributo) => props.onPonto(heroi.id, atributo)}
            onRedistribuir={() => props.onRedistribuir(heroi.id)}
          />
        </div>
      ))}
      {props.herois.length < permitidos ? (
        <div className={props.herois.length > 0 ? 'border-t border-couro/60 pt-3' : ''}>
          {props.herois.length > 0 && <p className="mb-2 text-sm font-semibold">Recrutar mais um cavaleiro</p>}
          <Recrutar {...props} />
        </div>
      ) : (
        proximo !== null &&
        props.herois.length > 0 && (
          <p className="text-xs text-pergaminho-escuro">O Quartel {proximo} libera mais um herói, para comandar outra frente.</p>
        )
      )}
    </section>
  );
}

function Recrutar({ cidade, habitantesLivres, ocupado, onRecrutar }: Props) {
  const [nome, setNome] = useState('');
  if (cidade.predios.quartel < H.nivelQuartelMinimo) {
    return <p className="text-sm text-pergaminho-escuro">Construa o Quartel para recrutar um herói.</p>;
  }
  const temCusto = temRecursos(cidade.recursos, H.custoRecrutar);
  const pronto = nomeHeroiValido(nome) && temCusto && habitantesLivres >= 1;
  const retrato = imagemDoHeroi(null);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-3">
        {retrato && <Ilustracao src={retrato} className="size-16 shrink-0" />}
        <p className="text-pergaminho-escuro">
          Um por temporada. Ele começa sem bônus: cada nível acima do 1 dá um <b>ponto</b> para ataque, defesa, velocidade, carga ou
          administração (até {H.pontosMaximosPorAtributo} em cada). Sobe de nível treinando ou com <b>experiência</b> de batalha. Nunca
          morre e ocupa 1 de população.
        </p>
      </div>
      <input
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        maxLength={H.nomeMaximo}
        placeholder="Nome do herói"
        className="w-full rounded-lg border border-couro bg-noite px-3 py-2 text-pergaminho placeholder:text-pergaminho-escuro/60 focus:border-ouro focus:outline-none"
      />
      {!temCusto && <p className="text-xs text-red-300">Recursos insuficientes: {listarRecursos(H.custoRecrutar)}.</p>}
      {habitantesLivres < 1 && <p className="text-xs text-red-300">Falta um habitante livre para virar herói.</p>}
      <button
        onClick={() => onRecrutar(nome.trim())}
        disabled={!pronto || ocupado}
        className="w-full rounded-lg bg-ouro px-3 py-2 font-semibold text-noite hover:bg-ouro-claro disabled:cursor-not-allowed disabled:bg-couro disabled:text-pergaminho-escuro"
      >
        Recrutar · {listarRecursos(H.custoRecrutar)}
      </button>
    </div>
  );
}

function Status({
  heroi,
  cidade,
  cidadeTerritorioId,
  nomeDoTerritorio,
  agora,
  ocupado,
  onTreinar,
  onPonto,
  onRedistribuir,
}: PropsDoHeroi) {
  const emTreino = heroiEmTreino(heroi, agora);
  const ferido = heroiFerido(heroi, agora);
  const onde =
    heroi.marchaId !== null
      ? 'em marcha'
      : heroi.territorioId === cidadeTerritorioId
        ? 'na cidade'
        : `em ${(heroi.territorioId && nomeDoTerritorio(heroi.territorioId)) ?? 'um território'}`;
  const maximo = heroi.nivel >= H.nivelMaximo;
  const v = verificarTreinoHeroi({ heroi, recursos: cidade.recursos, agora });
  const custo = custoTreinoHeroi(heroi.nivel + 1);
  const livres = pontosLivres(heroi);
  const redistribuir = verificarRedistribuicao({ heroi, recursos: cidade.recursos, agora });
  const retrato = imagemDoHeroi(atributoPrincipal(heroi));
  const precisa = experienciaParaSubir(heroi.nivel);

  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-center gap-3">
        {retrato && <Ilustracao src={retrato} className={`size-24 shrink-0 ${ferido ? 'grayscale' : ''}`} />}
        <div className="min-w-0 flex-1 space-y-1">
          <p>
            <span className="font-semibold">{heroi.nome}</span> · nível {heroi.nivel}/{H.nivelMaximo}
          </p>
          {!maximo && (
            <div title={`Experiência de batalha: ${heroi.experiencia} de ${precisa} para o nível ${heroi.nivel + 1}`}>
              <div className="h-1.5 overflow-hidden rounded-full bg-noite">
                <div className="h-full bg-ouro" style={{ width: `${Math.min(100, (heroi.experiencia / precisa) * 100)}%` }} />
              </div>
              <p className="mt-0.5 text-[11px] text-pergaminho-escuro">
                Experiência {heroi.experiencia}/{precisa}: 1 por inimigo abatido, +{H.experiencia.porVitoriaJogador} vencendo um jogador
              </p>
            </div>
          )}
          <p>
            <Icone de="📍" /> {onde}
            {emTreino && <span className="text-ouro-claro"> · treinando, pronto em {formatarDuracao(heroi.treinoProntoEm! - agora)}</span>}
            {ferido && <span className="text-red-300"> · ferido, recupera em {formatarDuracao(heroi.feridoAte! - agora)}</span>}
          </p>
        </div>
      </div>

      <div className="space-y-1 rounded-lg bg-noite/60 p-2">
        <p className="text-xs text-pergaminho-escuro">
          {livres > 0 ? (
            <span className="text-ouro-claro">
              {livres} {livres === 1 ? 'ponto livre' : 'pontos livres'}: escolha onde gastar.
            </span>
          ) : (
            'Cada nível novo dá um ponto.'
          )}
        </p>
        <ul className="space-y-1">
          {TIPOS_ESPECIALIDADE.map((e) => {
            const pontos = heroi.pontos[e];
            const cheio = pontos >= H.pontosMaximosPorAtributo;
            return (
              <li key={e} className="flex items-center gap-2 text-xs">
                <span className="w-28 shrink-0">
                  <Icone de={ESPECIALIDADES_INFO[e].icone} /> {ESPECIALIDADES_INFO[e].nome}
                </span>
                <span className="tabular-nums text-ouro-claro" aria-label={`${pontos} de ${H.pontosMaximosPorAtributo} pontos`}>
                  {'●'.repeat(pontos)}
                  <span className="text-couro">{'●'.repeat(H.pontosMaximosPorAtributo - pontos)}</span>
                </span>
                <span className="w-10 text-right tabular-nums text-pergaminho-escuro">{pontos > 0 ? pct(bonusHeroi(heroi, e)) : ''}</span>
                {livres > 0 && !cheio && (
                  <button
                    onClick={() => onPonto(e)}
                    disabled={ocupado}
                    title={`${ESPECIALIDADES_INFO[e].descricao} ${pct(H.bonusPorPonto[e])} por ponto.`}
                    className="ml-auto rounded border border-ouro/60 px-1.5 text-ouro hover:bg-ouro/10 disabled:opacity-50"
                  >
                    +1
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {!maximo && (
        <>
          <button
            onClick={onTreinar}
            disabled={!v.ok || ocupado}
            className="w-full rounded-lg border border-ouro/60 px-3 py-1.5 font-semibold text-ouro hover:bg-ouro/10 disabled:cursor-not-allowed disabled:border-couro disabled:text-pergaminho-escuro"
          >
            Treinar para nível {heroi.nivel + 1} · {listarRecursos(custo)} · <Icone de="⏱" /> {formatarDuracao(tempoTreinoHeroiMs(heroi.nivel + 1))}
          </button>
          {!v.ok && !emTreino && <p className="text-xs text-pergaminho-escuro">{MENSAGENS_TREINO_HEROI[v.motivo]}</p>}
        </>
      )}
      {maximo && <p className="text-xs text-ouro-claro">Nível máximo.</p>}
      {TIPOS_ESPECIALIDADE.some((e) => heroi.pontos[e] > 0) && (
        <button
          onClick={onRedistribuir}
          disabled={!redistribuir.ok || ocupado}
          title={redistribuir.ok ? undefined : MENSAGENS_REDISTRIBUIR[redistribuir.motivo]}
          className="w-full rounded-lg border border-couro px-3 py-1 text-xs text-pergaminho-escuro hover:text-pergaminho disabled:opacity-50"
        >
          Trocar os pontos · {listarRecursos(H.redistribuir.custo)} · treina {H.redistribuir.horas} h
        </button>
      )}
    </div>
  );
}
