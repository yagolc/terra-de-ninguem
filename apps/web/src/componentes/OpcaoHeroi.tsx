import { atributoPrincipal, heroiDisponivel, heroiEmTreino, type Heroi } from '@terra/regras';
import { imagemDoHeroi } from '../lib/arte';
import { formatarDuracao, resumoDoHeroi } from '../lib/textos';
import Ilustracao from './Ilustracao';
import Icone from './Icone';

type Props = {
  /** Os heróis do jogador (cavaleiros); só aparecem os que estão no território de origem. */
  herois: readonly (Heroi & { id: string })[];
  origemId: string;
  agora: number;
  /** O herói escolhido para ir na marcha (null: nenhum). */
  escolhido: string | null;
  onEscolher: (heroiId: string | null) => void;
};

/** "Levar um herói" dos painéis de ataque e de movimento: um por marcha, entre os que estão no território de origem. */
export default function OpcaoHeroi({ herois, origemId, agora, escolhido, onEscolher }: Props) {
  const aqui = herois.filter((h) => h.territorioId === origemId);
  if (aqui.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {aqui.map((heroi) => {
        if (!heroiDisponivel(heroi, agora)) {
          const ate = heroiEmTreino(heroi, agora) ? heroi.treinoProntoEm! : heroi.feridoAte!;
          return (
            <p key={heroi.id} className="rounded-lg bg-noite/60 px-3 py-2 text-xs text-pergaminho-escuro">
              <Icone de="🎖️" /> {heroi.nome} está aqui, mas {heroiEmTreino(heroi, agora) ? 'treinando' : 'ferido'} por mais {formatarDuracao(ate - agora)}.
            </p>
          );
        }
        const retrato = imagemDoHeroi(atributoPrincipal(heroi));
        const marcado = escolhido === heroi.id;
        return (
          <label key={heroi.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-ouro/40 bg-ouro/5 px-3 py-2 text-sm">
            <input type="checkbox" checked={marcado} onChange={() => onEscolher(marcado ? null : heroi.id)} className="mt-0.5 accent-[#d4a64a]" />
            {retrato && <Ilustracao src={retrato} className="size-12 shrink-0" />}
            <span>
              <Icone de="🎖️" /> Levar {heroi.nome}
              <span className="block text-xs text-pergaminho-escuro">
                Nível {heroi.nivel}: {resumoDoHeroi(heroi.pontos)}. Ataque, velocidade e carga valem na marcha. Ele ganha experiência
                lutando; se a batalha for perdida, volta ferido para a cidade.
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
