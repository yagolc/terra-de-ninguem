import { BALANCEAMENTO, RECURSOS, entregaDaCaravana, recursos, type Recurso, type Recursos } from '@terra/regras';
import { useState } from 'react';
import { chamarFuncao } from '../lib/funcoes';
import { COR_RECURSO } from '../lib/icones';
import { temporadaEmAndamento } from '../lib/salas';
import { RECURSOS_INFO, formatarNumero } from '../lib/textos';
import Icone from './Icone';

const C = BALANCEAMENTO.caravana;

/**
 * Botão do perfil de outro jogador: manda uma caravana com recursos da sua cidade até a dele. Chega com a taxa
 * descontada, no tempo da viagem; quem recebe ganha uma carta avisando.
 */
export default function MandarCaravana({ jogadorId, nome }: { jogadorId: string; nome: string }) {
  const [aberto, setAberto] = useState(false);
  const [carga, setCarga] = useState<Recursos>(recursos());
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null);
  if (!temporadaEmAndamento()) return null;

  const entrega = entregaDaCaravana(carga);
  const total = RECURSOS.reduce((s, r) => s + carga[r], 0);

  async function mandar() {
    setEnviando(true);
    setMensagem(null);
    try {
      await chamarFuncao('cidade', { acao: 'enviar_caravana', destinatario_id: jogadorId, recursos: carga });
      setMensagem({ texto: `📦 Caravana a caminho de ${nome}.`, erro: false });
      setAberto(false);
      setCarga(recursos());
    } catch (e) {
      setMensagem({ texto: e instanceof Error ? e.message : 'Não deu certo. Tente de novo.', erro: true });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <button
        onClick={() => {
          setMensagem(null);
          setAberto(!aberto);
        }}
        className="mt-2 ml-2 inline-block rounded-lg border border-ouro/60 px-4 py-2 text-sm font-semibold text-ouro hover:bg-ouro/10"
      >
        <Icone de="📦" /> Mandar caravana
      </button>
      {mensagem && <p className={`mt-1 text-sm ${mensagem.erro ? 'text-red-300' : 'text-musgo'}`}>{mensagem.texto}</p>}
      {aberto && (
        <div className="mt-2 space-y-2 rounded-lg border border-couro bg-noite/60 p-3 text-sm">
          <p className="text-xs text-pergaminho-escuro">
            Recursos da sua cidade para a de {nome}. Chega {Math.round((1 - C.taxa) * 100)}% (a viagem cobra {Math.round(C.taxa * 100)}%), até o
            armazém dele. Precisa do Mercado; no máximo {C.emCaminhoMaximo} caravanas a caminho.
          </p>
          {RECURSOS.map((r: Recurso) => (
            <label key={r} className="flex items-center gap-2">
              <span className="w-24">
                <Icone de={RECURSOS_INFO[r].icone} className={COR_RECURSO[r]} /> {RECURSOS_INFO[r].nome}
              </span>
              <input
                type="number"
                min={0}
                step={10}
                value={carga[r]}
                onChange={(e) => setCarga((atual) => ({ ...atual, [r]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))}
                className="w-24 rounded-md border border-couro bg-noite px-2 py-1 tabular-nums"
              />
              <span className="text-xs text-pergaminho-escuro">chega {formatarNumero(entrega[r])}</span>
            </label>
          ))}
          <button
            onClick={() => void mandar()}
            disabled={enviando || total < C.minimo}
            className="w-full rounded-lg bg-ouro px-3 py-2 font-semibold text-noite disabled:opacity-40"
          >
            {enviando ? 'Enviando…' : 'Mandar a caravana'}
          </button>
        </div>
      )}
    </>
  );
}
