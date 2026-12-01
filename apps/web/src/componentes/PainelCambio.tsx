import { BALANCEAMENTO, MENSAGENS_CAMBIO, RECURSOS, recebidoNoCambio, taxaDoCambio, verificarCambio, type EstadoCidade, type Recurso } from '@terra/regras';
import { useState } from 'react';
import { COR_RECURSO } from '../lib/icones';
import { RECURSOS_INFO, formatarNumero } from '../lib/textos';
import Icone from './Icone';

type Props = {
  cidade: EstadoCidade;
  ocupado: boolean;
  onTrocar: (de: Recurso, para: Recurso, quantidade: number) => void;
};

/** Câmbio no Mercado: troca um recurso por outro, com perda que diminui com o nível do Mercado. */
export default function PainelCambio({ cidade, ocupado, onTrocar }: Props) {
  const [de, setDe] = useState<Recurso>('comida');
  const [para, setPara] = useState<Recurso>('ouro');
  const [quantidade, setQuantidade] = useState(BALANCEAMENTO.cambio.minimo * 3);
  const nivel = cidade.predios.mercado;
  if (nivel < 1) return null;

  const taxa = taxaDoCambio(nivel);
  const v = verificarCambio({ cidade, de, para, quantidade });
  const recebe = recebidoNoCambio(quantidade, nivel);
  const maximo = Math.floor(cidade.recursos[de]);
  const taxaTexto = taxa.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

  function escolherDe(r: Recurso) {
    setDe(r);
    if (r === para) setPara(RECURSOS.find((x) => x !== r)!);
  }

  return (
    <section className="rounded-xl border border-couro bg-carvao/90 p-4">
      <h2 className="font-titulo text-lg text-ouro">Câmbio no Mercado</h2>
      <p className="mb-3 text-xs text-pergaminho-escuro">
        Mercado {nivel}: dê {taxaTexto} para receber 1 (melhora até {BALANCEAMENTO.cambio.taxaNivel10} por 1 no Mercado 10).
      </p>
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm">
        <span className="text-pergaminho-escuro">Dar</span>
        <div className="flex gap-1">
          {RECURSOS.map((r) => (
            <button
              key={r}
              onClick={() => escolherDe(r)}
              aria-pressed={r === de}
              className={`flex-1 rounded-md border px-2 py-1 text-xs ${r === de ? 'border-ouro text-ouro' : 'border-couro text-pergaminho-escuro hover:text-pergaminho'}`}
            >
              <Icone de={RECURSOS_INFO[r].icone} className={COR_RECURSO[r]} /> {RECURSOS_INFO[r].nome}
            </button>
          ))}
        </div>
        <span className="text-pergaminho-escuro">Receber</span>
        <div className="flex gap-1">
          {RECURSOS.map((r) => (
            <button
              key={r}
              onClick={() => setPara(r)}
              disabled={r === de}
              aria-pressed={r === para}
              className={`flex-1 rounded-md border px-2 py-1 text-xs disabled:opacity-30 ${r === para ? 'border-ouro text-ouro' : 'border-couro text-pergaminho-escuro hover:text-pergaminho'}`}
            >
              <Icone de={RECURSOS_INFO[r].icone} className={COR_RECURSO[r]} /> {RECURSOS_INFO[r].nome}
            </button>
          ))}
        </div>
        <label htmlFor="cambio-quantidade" className="text-pergaminho-escuro">
          Quanto
        </label>
        <div className="flex items-center gap-2">
          <input
            id="cambio-quantidade"
            type="number"
            min={BALANCEAMENTO.cambio.minimo}
            max={maximo}
            step={10}
            value={quantidade}
            onChange={(e) => setQuantidade(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
            className="w-24 rounded-md border border-couro bg-noite px-2 py-1 tabular-nums"
          />
          <button onClick={() => setQuantidade(maximo)} className="rounded-md border border-couro px-2 py-1 text-xs text-pergaminho-escuro hover:text-pergaminho">
            Tudo ({formatarNumero(maximo)})
          </button>
        </div>
      </div>
      <button
        onClick={() => onTrocar(de, para, quantidade)}
        disabled={ocupado || !v.ok}
        className="mt-3 w-full rounded-lg bg-ouro px-3 py-2 text-sm font-semibold text-noite disabled:opacity-40"
      >
        Trocar {formatarNumero(quantidade)} <Icone de={RECURSOS_INFO[de].icone} /> por {formatarNumero(recebe)} <Icone de={RECURSOS_INFO[para].icone} />
      </button>
      {!v.ok && quantidade > 0 && <p className="mt-1.5 text-xs text-red-300">{MENSAGENS_CAMBIO[v.motivo]}</p>}
    </section>
  );
}
