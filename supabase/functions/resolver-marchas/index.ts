// Edge Function `resolver-marchas`: chamada a cada minuto pelo pg_cron (migration 0007).
// Resolve as marchas que já chegaram: batalha, perdas, saque, conquista, escudo e relatório;
// e entrega as tropas (e o saque) das marchas de volta. Cada marcha numa transação própria.
// Depois cuida dos ausentes (territórios rebeldes), resolve e solta as hordas bárbaras (hordas.ts), atualiza o placar e encerra a temporada se alguém
// cumpriu o objetivo ou o prazo acabou.
// Publicar com: npx supabase functions deploy resolver-marchas --no-verify-jwt
// Exige o cabeçalho x-segredo-cron igual à variável SEGREDO_CRON (npx supabase secrets set).
import {
  BALANCEAMENTO,
  bonusDefesaRaca,
  bonusDoCerco,
  bonusHeroi,
  bonusSeDisponivel,
  heroiDisponivel,
  calcularSaque,
  defensorGanhaEscudo,
  distribuirPerdas,
  duracaoMarchaMs,
  duracaoReconhecimentoMs,
  efeitosRaca,
  escudoAte,
  exercito,
  feridoAte,
  fimProtecaoIniciante,
  geradorComSemente,
  conquistaDePovoado,
  lerLealdades,
  mapearExercito,
  miliciasDepoisDasPerdas,
  totalDasMilicias,
  type Milicias,
  receberSaque,
  recursos,
  resolverBatalha,
  saquearVilaDeJogador,
  saquearVilaNeutra,
  sementeDeTexto,
  somarExercitos,
  sortearSorte,
  subtrairRecursos,
  totalUnidades,
  type Exercito,
  type Recursos,
  type Terreno,
  type TipoPovoado,
} from '../../../packages/regras/src/index.ts';
import { avancarAteAgora, carregarCidade, grupoEm, salvarCidade, type CidadeAvancada } from '../_compartilhado/cidade.ts';
import { sql, type Transacao } from '../_compartilhado/db.ts';
import { darExperiencia, heroiNoRelatorio, heroiNoTerritorio, posicionarHeroi, type HeroiSalvo } from '../_compartilhado/herois.ts';
import { atualizarPlacar } from '../_compartilhado/objetivos.ts';
import { cercoNaChegada } from '../_compartilhado/cerco.ts';
import { resolverCaravana } from '../_compartilhado/caravanas.ts';
import { atualizarRotasComerciais } from '../_compartilhado/comercio.ts';
import { acessoMilitarEntre, devolverReforcosSemAcesso, donosDeReforcos } from '../_compartilhado/reforcos.ts';
import { gravarMilicias, miliciaLocalDoTerritorio, trocarMiliciaLocal } from '../_compartilhado/milicia.ts';
import { moverPetNoSaque } from '../_compartilhado/pets.ts';
import { fimDoPacto } from '../_compartilhado/pombos.ts';
import { avisarJogadores } from '../_compartilhado/avisos.ts';
import { cuidarDosAusentes } from '../_compartilhado/ausencia.ts';
import { resposta } from '../_compartilhado/http.ts';
import { resolverEncontros } from './encontros.ts';
import { aplicarOrdens } from '../_compartilhado/ordens.ts';
import { cuidarDasHordas } from './hordas.ts';

type Marcha = {
  id: string;
  temporada_id: string;
  jogador_id: string;
  origem_id: string;
  destino_id: string;
  tipo: 'saque' | 'conquista' | 'retorno' | 'movimento' | 'reconhecimento' | 'reforco' | 'caravana';
  caravana_para?: string | null;
  lanceiro: number;
  arqueiro: number;
  cavalaria: number;
  saque_comida: number;
  saque_madeira: number;
  saque_ouro: number;
  heroi_id: string | null;
};

type Territorio = {
  id: string;
  dono_id: string | null;
  cidade_principal: boolean;
  terreno: Terreno;
  x: number;
  y: number;
  milicia_local: number;
  milicia_local_desde: Date | null;
};

const tropasDa = (m: Marcha): Exercito => exercito({ lanceiro: m.lanceiro, arqueiro: m.arqueiro, cavalaria: m.cavalaria });

async function territorio(tx: Transacao, id: string): Promise<Territorio> {
  const [t] = await tx<Territorio[]>`
    select id, dono_id, cidade_principal, terreno, x, y, milicia_local, milicia_local_desde
      from territorios where id = ${id} for update`;
  return t!;
}

/**
 * Ainda vale a proteção de iniciante? O envio já confere, mas o alvo pode virar de um jogador enquanto a
 * marcha anda (ex.: outro jogador toma o território neutro antes). O escudo, não: ele só barra marchas
 * novas, e as que já estavam a caminho lutam normalmente.
 */
async function emProtecaoIniciante(tx: Transacao, temporadaId: string, agora: number): Promise<boolean> {
  const [temporada] = await tx<{ inicio: Date }[]>`select inicio from temporadas where id = ${temporadaId}`;
  return agora < fimProtecaoIniciante(temporada!.inicio.getTime());
}

async function concluir(tx: Transacao, marchaId: string) {
  await tx`update marchas set status = 'concluida' where id = ${marchaId}`;
}

/**
 * Tropas que voltam para casa (com ou sem saque), levando o herói se ele vier junto. Sem sobreviventes,
 * o herói volta direto para a cidade (`cidadeTerritorioId`).
 */
async function mandarDeVolta(
  tx: Transacao,
  m: Marcha,
  de: Territorio,
  sobreviventes: Exercito,
  saque: Recursos,
  agora: number,
  heroi: HeroiSalvo | null = null,
  cidadeTerritorioId: string | null = null,
  /** Velocidade da raça do jogador (o anão anda mais devagar). */
  velocidadeRaca = 0,
) {
  if (totalUnidades(sobreviventes) === 0) {
    if (heroi) await posicionarHeroi(tx, heroi.id, { territorioId: cidadeTerritorioId, marchaId: null });
    return;
  }
  const [casa] = await tx<{ x: number; y: number }[]>`select x, y from territorios where id = ${m.origem_id}`;
  const bonusVelocidade = velocidadeRaca + (heroi ? bonusHeroi(heroi, 'desbravador') : 0);
  const chegada = agora + duracaoMarchaMs(de, casa!, sobreviventes, bonusVelocidade);
  const [volta] = await tx<{ id: string }[]>`
    insert into marchas (temporada_id, jogador_id, origem_id, destino_id, tipo, lanceiro, arqueiro, cavalaria,
                         saque_comida, saque_madeira, saque_ouro, partida_em, chegada_em, heroi_id)
    values (${m.temporada_id}, ${m.jogador_id}, ${de.id}, ${m.origem_id}, 'retorno',
            ${sobreviventes.lanceiro}, ${sobreviventes.arqueiro}, ${sobreviventes.cavalaria},
            ${saque.comida}, ${saque.madeira}, ${saque.ouro}, ${new Date(agora)}, ${new Date(chegada)}, ${heroi?.id ?? null})
    returning id`;
  if (heroi) await posicionarHeroi(tx, heroi.id, { territorioId: null, marchaId: volta!.id });
}

/**
 * Batalha na chegada. `retomada`: era um movimento para um território próprio que caiu enquanto as tropas
 * andavam; elas lutam para tomá-lo de volta, como uma conquista (o escudo de quem mandou não se quebra,
 * porque ele não escolheu atacar).
 */
async function resolverAtaque(tx: Transacao, m: Marcha, agora: number, retomada = false) {
  const destino = await territorio(tx, m.destino_id);
  const atacanteDaMarcha = tropasDa(m);
  const tipo = m.tipo as 'saque' | 'conquista';

  // Reforços de aliados parados no território (o atacante nunca defende contra si mesmo).
  const donosReforco = destino.dono_id && destino.dono_id !== m.jogador_id ? await donosDeReforcos(tx, destino.id, destino.dono_id, m.jogador_id) : [];
  // Trava as cidades sempre na mesma ordem (por id do jogador) para não haver impasse entre transações.
  const ids = [m.jogador_id, destino.dono_id, ...donosReforco].filter((id): id is string => !!id).sort();
  const cidades = new Map<string, CidadeAvancada>();
  for (const id of [...new Set(ids)]) cidades.set(id, avancarAteAgora(await carregarCidade(tx, m.temporada_id, id), agora));
  const atacante = cidades.get(m.jogador_id)!;
  // Herói que veio na marcha (comandante ataca mais, saqueador carrega mais).
  const heroiAtacante = atacante.carregada.heroi?.marchaId === m.id ? atacante.carregada.heroi : null;
  // Se o alvo virou do próprio atacante enquanto a marcha andava (ex.: conquista anterior), vira reforço.
  if (destino.dono_id === m.jogador_id) {
    grupoEm(atacante, destino.id).tropas = somarExercitos(grupoEm(atacante, destino.id).tropas, atacanteDaMarcha);
    if (heroiAtacante) await posicionarHeroi(tx, heroiAtacante.id, { territorioId: destino.id, marchaId: null });
    await salvarCidade(tx, atacante);
    await concluir(tx, m.id);
    return;
  }
  // Se o alvo virou de um jogador durante a proteção de iniciante, ou o dono fez um pacto de não agressão com o
  // atacante enquanto a marcha andava, não há batalha: as tropas voltam para casa, com um relatório só para o
  // atacante explicando por quê.
  const motivoDevolucao = !destino.dono_id
    ? null
    : (await emProtecaoIniciante(tx, m.temporada_id, agora))
      ? 'protecao_iniciante'
      : (await fimDoPacto(tx, m.temporada_id, m.jogador_id, destino.dono_id, agora)) !== null
        ? 'pacto'
        : null;
  if (motivoDevolucao) {
    await tx`
      insert into relatorios (temporada_id, marcha_id, tipo, atacante_id, defensor_id, origem_id, territorio_id,
                              vencedor, conquistou, dados)
      values (${m.temporada_id}, ${m.id}, 'devolvida', ${m.jogador_id}, null, ${m.origem_id}, ${destino.id}, null, false,
              ${tx.json({ motivo: motivoDevolucao, novoDonoId: destino.dono_id, tropas: atacanteDaMarcha })})`;
    await mandarDeVolta(
      tx,
      m,
      destino,
      atacanteDaMarcha,
      recursos(),
      agora,
      heroiAtacante,
      atacante.carregada.territorioId,
      efeitosRaca(atacante.carregada.raca).velocidade,
    );
    await concluir(tx, m.id);
    return;
  }
  const defensor = destino.dono_id ? cidades.get(destino.dono_id)! : null;
  // Herói do dono parado no território atacado (castelão defende mais, se estiver livre).
  const heroiDefensor = defensor?.carregada.heroi?.territorioId === destino.id ? defensor.carregada.heroi : null;
  // Bônus somados: herói (comandante, saqueador, castelão) e raça de cada lado (orc ataca e carrega mais...).
  const racaAtacante = efeitosRaca(atacante.carregada.raca);
  const bonusAtaque = racaAtacante.ataque + (heroiAtacante ? bonusHeroi(heroiAtacante, 'comandante') : 0);
  const bonusCarga = racaAtacante.carga + (heroiAtacante ? bonusHeroi(heroiAtacante, 'saqueador') : 0);

  // Exército que defende: as tropas do dono no território, ou os bárbaros.
  const [barbaros] = defensor
    ? []
    : await tx<{ id: string; lanceiro: number; arqueiro: number; cavalaria: number }[]>`
        select id, lanceiro, arqueiro, cavalaria from tropas
         where territorio_id = ${destino.id} and dono_id is null for update`;
  const grupoDefensor = defensor ? grupoEm(defensor, destino.id) : null;

  // Povoado do território (vila ou cidade livre): a cidade livre tem muralha própria e pode ter milícia
  // (lanceiros que defendem o dono sem ocupar população); a vila tem o que saquear.
  const [povoado] = await tx<
    {
      id: string;
      tipo: TipoPovoado;
      nivel: number;
      saqueada_em: Date | null;
      milicia: number;
      milicia_entregue: boolean;
      leal_desde: Date | null;
      lealdades: unknown;
    }[]
  >`select id, tipo, nivel, saqueada_em, milicia, milicia_entregue, leal_desde, lealdades
      from povoados where territorio_id = ${destino.id} for update`;
  const cidadeLivre = povoado?.tipo === 'cidade_livre';
  // Lanceiros extras do dono, fora da população: a milícia da cidade livre, a Guarda Real na cidade do herdeiro e a
  // milícia local de todo território dele fora da cidade.
  const guardaReal = defensor && destino.cidade_principal ? defensor.carregada.guardaReal : 0;
  const milicias: Milicias = {
    povoado: defensor && cidadeLivre ? povoado.milicia : 0,
    guarda: guardaReal,
    local: defensor ? miliciaLocalDoTerritorio(destino, agora) : 0,
  };
  const miliciaDefendendo = exercito({ lanceiro: totalDasMilicias(milicias) });
  // Reforços: tropas de quem tem acesso militar com o dono, paradas aqui, defendem junto.
  const reforcos = (defensor ? donosReforco : [])
    .map((id) => ({ jogadorId: id, cidade: cidades.get(id)!, tropas: { ...grupoEm(cidades.get(id)!, destino.id).tropas } }))
    .filter((r) => totalUnidades(r.tropas) > 0);
  const tropasReforco = reforcos.reduce((soma, r) => somarExercitos(soma, r.tropas), exercito());
  const exercitoDefensor = grupoDefensor
    ? somarExercitos(somarExercitos(grupoDefensor.tropas, miliciaDefendendo), tropasReforco)
    : exercito(barbaros);

  // Paliçada pronta no território atacado (só jogadores constroem; bárbaros não têm).
  const [comPalicada] = defensor
    ? await tx`
        select 1 from estruturas
         where territorio_id = ${destino.id} and tipo = 'palicada' and pronto_em <= ${new Date(agora)}`
    : [];
  const palicada = !!comPalicada;
  // Cerco: atacado por outro jogador há pouco, o defensor fica sitiado (defesa a mais), já nesta batalha.
  const sitiado = defensor ? await cercoNaChegada(tx, m.temporada_id, defensor.carregada.jogadorId, m.jogador_id, agora) : null;
  const bonusCerco = bonusDoCerco(sitiado, agora);

  const batalha = resolverBatalha({
    atacante: atacanteDaMarcha,
    defensor: exercitoDefensor,
    terreno: destino.terreno,
    nivelMuralha: defensor && destino.cidade_principal ? defensor.estado.predios.muralha : 0,
    palicada,
    cidadeLivre,
    bonusAtaque,
    bonusDefesa:
      bonusSeDisponivel(heroiDefensor, 'castelao', agora) +
      (defensor ? bonusDefesaRaca(defensor.carregada.raca, destino.terreno) : 0) +
      bonusCerco,
    sorte: sortearSorte(geradorComSemente(sementeDeTexto(m.id))),
    alvoCidadePrincipal: destino.cidade_principal,
  });
  const atacanteVenceu = batalha.vencedor === 'atacante';
  const conquistou = tipo === 'conquista' && batalha.permiteConquista;
  // Perdas do defensor divididas entre as tropas do dono, a milícia e os reforços, na proporção de cada um.
  const [perdasDono, perdasMilicia, ...perdasReforcos] = distribuirPerdas(
    [grupoDefensor?.tropas ?? exercito(), miliciaDefendendo, ...reforcos.map((r) => r.tropas)],
    batalha.perdasDefensor,
  );
  const reforcosNoRelatorio = reforcos.map((r, i) => ({ jogadorId: r.jogadorId, tropas: r.tropas, perdas: perdasReforcos[i]! }));
  const sobreviventesReforco = (i: number) => mapearExercito((t) => reforcos[i]!.tropas[t] - perdasReforcos[i]![t]);
  const sobreviventesDono = mapearExercito((t) => (grupoDefensor?.tropas[t] ?? 0) - perdasDono![t]);
  const miliciasDepois = miliciasDepoisDasPerdas(milicias, perdasMilicia!.lanceiro);

  // Saque: a cidade principal (estoque do dono), a vila neutra (estoque dela) ou a vila de um jogador (volta ao nível 0).
  let saque = recursos();
  let vilaZerada = false;
  let pet: Awaited<ReturnType<typeof moverPetNoSaque>> = null;
  if (tipo === 'saque' && atacanteVenceu && defensor && destino.cidade_principal) {
    saque = calcularSaque({
      estoque: defensor.estado.recursos,
      nivelArmazem: defensor.estado.predios.armazem,
      sobreviventes: batalha.sobreviventesAtacante,
      bonusCarga,
    });
    defensor.estado = { ...defensor.estado, recursos: subtrairRecursos(defensor.estado.recursos, saque) };
    // Pet: o atacante resgata o dele, se estiver refém ali, ou leva o do defensor (no máximo um por saque).
    pet = await moverPetNoSaque(tx, m.temporada_id, m.jogador_id, defensor.carregada.jogadorId, agora);
  } else if (tipo === 'saque' && atacanteVenceu && povoado?.tipo === 'vila') {
    if (defensor) {
      saque = saquearVilaDeJogador({ nivel: povoado.nivel, sobreviventes: batalha.sobreviventesAtacante, bonusCarga });
      vilaZerada = povoado.nivel > 0;
      await tx`update povoados set nivel = 0 where id = ${povoado.id}`;
    } else {
      const r = saquearVilaNeutra({
        saqueadaEm: povoado.saqueada_em?.getTime() ?? null,
        agora,
        sobreviventes: batalha.sobreviventesAtacante,
        bonusCarga,
      });
      saque = r.saque;
      await tx`update povoados set saqueada_em = ${new Date(r.saqueadaEm)} where id = ${povoado.id}`;
    }
  }

  // Perdas e posse do território.
  let milicia = false;
  if (conquistou) {
    // O atacante fica no território; os sobreviventes do defensor recuam para a cidade dele (bárbaros se dispersam).
    await tx`update territorios set dono_id = ${m.jogador_id} where id = ${destino.id}`;
    await trocarMiliciaLocal(tx, destino.id, true, agora);
    // A estrutura e a estrada do território (prontas ou em obra) são destruídas na conquista.
    await tx`delete from estruturas where territorio_id = ${destino.id}`;
    // Lotes que ficariam prontos no acampamento do território perdido: ficam prontos na cidade do dono antigo.
    await tx`update filas_treino set territorio_id = null where territorio_id = ${destino.id}`;
    await tx`delete from estradas where territorio_id = ${destino.id}`;
    grupoEm(atacante, destino.id).tropas = somarExercitos(grupoEm(atacante, destino.id).tropas, batalha.sobreviventesAtacante);
    // Povoado: muda de dono. Neutro, é leal na hora (a vila já vem no nível 1); tomado de outro jogador,
    // só dá bônus depois da lealdade, a não ser que quem toma já tenha sido dono (volta com a lealdade que
    // tinha; o povoado lembra a de cada ex-dono). A milícia do antigo dono se dispersa; a cidade livre só entrega
    // uma milícia nova na primeira conquista.
    if (povoado) {
      const nivel = povoado.tipo === 'vila' && !defensor ? Math.max(1, povoado.nivel) : povoado.nivel;
      milicia = povoado.tipo === 'cidade_livre' && !povoado.milicia_entregue;
      const lealdade = conquistaDePovoado({
        agora,
        atacanteId: m.jogador_id,
        defensorId: defensor ? destino.dono_id : null,
        lealDesdeAtual: povoado.leal_desde?.getTime() ?? null,
        lealdades: lerLealdades(povoado.lealdades),
      });
      await tx`
        update povoados
           set nivel = ${nivel}, posse_desde = ${new Date(agora)},
               leal_desde = ${new Date(lealdade.lealDesde)}, lealdades = ${tx.json(lealdade.lealdades)},
               milicia = ${milicia ? BALANCEAMENTO.povoados.cidadeLivre.milicia : 0},
               milicia_entregue = milicia_entregue or ${milicia}
         where id = ${povoado.id}`;
    }
    // Reforços que sobraram voltam direto para a cidade de cada um.
    reforcos.forEach((r, i) => {
      grupoEm(r.cidade, destino.id).tropas = exercito();
      if (r.cidade.carregada.territorioId) {
        const casa = grupoEm(r.cidade, r.cidade.carregada.territorioId);
        casa.tropas = somarExercitos(casa.tropas, sobreviventesReforco(i));
      }
    });
    if (defensor && grupoDefensor) {
      grupoDefensor.tropas = exercito();
      if (defensor.carregada.territorioId) {
        const casa = grupoEm(defensor, defensor.carregada.territorioId);
        casa.tropas = somarExercitos(casa.tropas, sobreviventesDono);
      }
    } else if (barbaros) {
      await tx`delete from tropas where id = ${barbaros.id}`;
    }
  } else {
    reforcos.forEach((r, i) => (grupoEm(r.cidade, destino.id).tropas = sobreviventesReforco(i)));
    if (grupoDefensor) {
      grupoDefensor.tropas = sobreviventesDono;
      await gravarMilicias(
        tx,
        { territorioId: destino.id, povoadoId: povoado?.id ?? null, cidadeId: defensor!.carregada.id },
        milicias,
        miliciasDepois,
        agora,
      );
    } else if (barbaros) {
      const s = batalha.sobreviventesDefensor;
      if (totalUnidades(s) === 0) await tx`delete from tropas where id = ${barbaros.id}`;
      else await tx`update tropas set lanceiro = ${s.lanceiro}, arqueiro = ${s.arqueiro}, cavalaria = ${s.cavalaria} where id = ${barbaros.id}`;
    }
    // O herói volta com as tropas se elas venceram; se perderam, ele é levado ferido para a cidade (abaixo).
    await mandarDeVolta(
      tx,
      m,
      destino,
      batalha.sobreviventesAtacante,
      saque,
      agora,
      atacanteVenceu ? heroiAtacante : null,
      atacante.carregada.territorioId,
      racaAtacante.velocidade,
    );
  }

  // Experiência: cada herói que lutou ganha pelos inimigos abatidos e pela vitória (e pode subir de nível).
  if (heroiAtacante) {
    await darExperiencia(tx, heroiAtacante, { abatidos: totalUnidades(batalha.perdasDefensor), venceu: atacanteVenceu, contraJogador: !!defensor });
  }
  if (heroiDefensor && heroiDisponivel(heroiDefensor, agora)) {
    await darExperiencia(tx, heroiDefensor, { abatidos: totalUnidades(batalha.perdasAtacante), venceu: !atacanteVenceu, contraJogador: true });
  }
  // Heróis: quem conquista fica no território; quem perde fica ferido e vai para a própria cidade.
  if (heroiAtacante && conquistou) {
    await posicionarHeroi(tx, heroiAtacante.id, { territorioId: destino.id, marchaId: null });
  } else if (heroiAtacante && !atacanteVenceu) {
    await posicionarHeroi(tx, heroiAtacante.id, {
      territorioId: atacante.carregada.territorioId,
      marchaId: null,
      feridoAte: feridoAte(agora),
    });
  }
  if (heroiDefensor && atacanteVenceu) {
    await posicionarHeroi(tx, heroiDefensor.id, {
      territorioId: defensor!.carregada.territorioId,
      marchaId: null,
      feridoAte: feridoAte(agora),
    });
  }

  // Quem perde o território ou tem a cidade saqueada ganha escudo, menos quem está segurando o objetivo cumprido
  // (relógio no placar). Vila saqueada e conquista vencida sem tomar o território não dão escudo.
  if (defensor && defensorGanhaEscudo({ atacanteVenceu, conquistou, tipo, cidadePrincipal: destino.cidade_principal })) {
    await tx`
      insert into protecoes (temporada_id, jogador_id, tipo, ate)
      select ${m.temporada_id}, ${destino.dono_id}, 'escudo', ${new Date(escudoAte(agora))}
       where not exists (
         select 1 from placar
          where temporada_id = ${m.temporada_id} and jogador_id = ${destino.dono_id} and objetivo_desde is not null)
      on conflict (temporada_id, jogador_id, tipo) do update set ate = greatest(protecoes.ate, excluded.ate)`;
  }

  for (const cidade of cidades.values()) await salvarCidade(tx, cidade);
  await concluir(tx, m.id);

  await tx`
    insert into relatorios (temporada_id, marcha_id, tipo, atacante_id, defensor_id, origem_id, territorio_id,
                            vencedor, conquistou, dados)
    values (${m.temporada_id}, ${m.id}, ${tipo}, ${m.jogador_id}, ${destino.dono_id}, ${m.origem_id}, ${destino.id},
            ${batalha.vencedor}, ${conquistou},
            ${tx.json({
              terreno: destino.terreno,
              cidadePrincipal: destino.cidade_principal,
              muralha: defensor && destino.cidade_principal ? defensor.estado.predios.muralha : 0,
              palicada,
              povoado: povoado ? { tipo: povoado.tipo, nivel: povoado.nivel } : null,
              vilaZerada,
              milicia,
              retomada,
              heroiAtacante: heroiAtacante ? heroiNoRelatorio(heroiAtacante, !atacanteVenceu) : null,
              racaAtacante: atacante.carregada.raca,
              racaDefensor: defensor?.carregada.raca ?? null,
              guardaReal,
              miliciaLocal: milicias.local,
              cerco: bonusCerco > 0,
              reforcos: reforcosNoRelatorio,
              heroiDefensor: heroiDefensor ? heroiNoRelatorio(heroiDefensor, atacanteVenceu) : null,
              forcaAtaque: batalha.forcaAtaque,
              forcaDefesa: batalha.forcaDefesa,
              margem: Number.isFinite(batalha.margem) ? batalha.margem : null,
              atacante: atacanteDaMarcha,
              defensor: exercitoDefensor,
              perdasAtacante: batalha.perdasAtacante,
              perdasDefensor: batalha.perdasDefensor,
              saque,
              pet,
            })})`;
}

/**
 * Batedor chega: anota as tropas que defendem o território (de qualquer dono), o terreno, a muralha e a
 * estrutura (só o batedor descobre qual é; no mapa os outros veem só que há uma).
 * O jogador só vê o relatório quando o batedor volta (disponivel_em), e uma marcha vazia de volta
 * desenha o caminho no mapa.
 */
async function resolverReconhecimento(tx: Transacao, m: Marcha, agora: number) {
  const [destino] = await tx<Territorio[]>`
    select id, dono_id, cidade_principal, terreno, x, y, milicia_local, milicia_local_desde
      from territorios where id = ${m.destino_id}`;
  const [casa] = await tx<{ x: number; y: number }[]>`select x, y from territorios where id = ${m.origem_id}`;
  const [vistas] = await tx<{ lanceiro: number; arqueiro: number; cavalaria: number }[]>`
    select coalesce(sum(lanceiro), 0)::int as lanceiro, coalesce(sum(arqueiro), 0)::int as arqueiro,
           coalesce(sum(cavalaria), 0)::int as cavalaria
      from tropas where territorio_id = ${m.destino_id}`;
  const [muralha] = destino!.cidade_principal
    ? await tx<{ nivel: number }[]>`
        select p.nivel from predios p join cidades c on c.id = p.cidade_id
         where c.temporada_id = ${m.temporada_id} and c.territorio_id = ${destino!.id} and p.tipo = 'muralha'`
    : [];
  const [estrutura] = await tx<{ tipo: string; pronta: boolean }[]>`
    select tipo, pronto_em <= ${new Date(agora)} as pronta from estruturas where territorio_id = ${m.destino_id}`;
  // A milícia da cidade livre também defende: o batedor a conta junto com os lanceiros.
  const [povoado] = await tx<{ milicia: number }[]>`select milicia from povoados where territorio_id = ${m.destino_id}`;
  // A Guarda Real do herdeiro também defende a cidade dele, e a milícia local, os outros territórios.
  const [guarda] = await tx<{ guarda_real: number }[]>`select guarda_real from cidades where territorio_id = ${m.destino_id}`;
  // Herói parado no território: o batedor descobre nome, especialidade e nível.
  const heroi = await heroiNoTerritorio(tx, m.destino_id);
  const volta = duracaoReconhecimentoMs(destino!, casa!);

  await tx`
    insert into reconhecimentos (temporada_id, jogador_id, territorio_id, dono_id, terreno, muralha,
                                 lanceiro, arqueiro, cavalaria, estrutura, estrutura_pronta, heroi, observado_em, disponivel_em)
    values (${m.temporada_id}, ${m.jogador_id}, ${destino!.id}, ${destino!.dono_id}, ${destino!.terreno}, ${muralha?.nivel ?? 0},
            ${vistas!.lanceiro + (destino!.dono_id ? (povoado?.milicia ?? 0) + (guarda?.guarda_real ?? 0) + miliciaLocalDoTerritorio(destino!, agora) : 0)}, ${vistas!.arqueiro}, ${vistas!.cavalaria},
            ${estrutura?.tipo ?? null}, ${estrutura?.pronta ?? false},
            ${heroi ? tx.json(heroiNoRelatorio(heroi)) : null},
            ${new Date(agora)}, ${new Date(agora + volta)})`;
  await tx`
    insert into marchas (temporada_id, jogador_id, origem_id, destino_id, tipo, partida_em, chegada_em)
    values (${m.temporada_id}, ${m.jogador_id}, ${destino!.id}, ${m.origem_id}, 'retorno', ${new Date(agora)}, ${new Date(agora + volta)})`;
  await concluir(tx, m.id);
}

/**
 * Reforço chega ao território do aliado: fica lá defendendo se o acesso militar ainda vale (ou se o território virou
 * do próprio jogador); senão, volta para casa sem lutar.
 */
async function resolverReforco(tx: Transacao, m: Marcha, agora: number) {
  const c = avancarAteAgora(await carregarCidade(tx, m.temporada_id, m.jogador_id), agora);
  const destino = await territorio(tx, m.destino_id);
  const fica =
    destino.dono_id === m.jogador_id ||
    (!!destino.dono_id && (await acessoMilitarEntre(tx, m.temporada_id, m.jogador_id, destino.dono_id, agora)));
  if (fica) {
    const grupo = grupoEm(c, destino.id);
    grupo.tropas = somarExercitos(grupo.tropas, tropasDa(m));
  } else {
    await mandarDeVolta(tx, m, destino, tropasDa(m), recursos(), agora, null, c.carregada.territorioId, efeitosRaca(c.carregada.raca).velocidade);
  }
  await salvarCidade(tx, c);
  await concluir(tx, m.id);
}

/** Tropas chegam em casa: entram no território de origem (se ainda for do jogador) ou na cidade, com o saque. */
async function resolverRetorno(tx: Transacao, m: Marcha, agora: number) {
  const c = avancarAteAgora(await carregarCidade(tx, m.temporada_id, m.jogador_id), agora);
  const [casa] = await tx<{ dono_id: string | null }[]>`select dono_id from territorios where id = ${m.destino_id}`;
  const destino = casa?.dono_id === m.jogador_id ? m.destino_id : c.carregada.territorioId;
  if (destino) {
    const grupo = grupoEm(c, destino);
    grupo.tropas = somarExercitos(grupo.tropas, tropasDa(m));
  }
  const saque = { comida: m.saque_comida, madeira: m.saque_madeira, ouro: m.saque_ouro };
  c.estado = { ...c.estado, recursos: receberSaque(c.estado.recursos, saque, c.estado.predios.armazem) };
  if (c.carregada.heroi?.marchaId === m.id) {
    await posicionarHeroi(tx, c.carregada.heroi.id, { territorioId: destino, marchaId: null });
  }
  await salvarCidade(tx, c);
  await concluir(tx, m.id);
}

async function resolverMarcha(id: string): Promise<boolean> {
  return await sql.begin(async (tx) => {
    const [m] = await tx<Marcha[]>`
      select id, temporada_id, jogador_id, origem_id, destino_id, tipo, lanceiro, arqueiro, cavalaria,
             saque_comida, saque_madeira, saque_ouro, heroi_id, caravana_para
        from marchas where id = ${id} and status = 'a_caminho' and chegada_em <= now()
         for update skip locked`;
    if (!m) return false;
    const agora = Date.now();
    // Movimento para um território que caiu no caminho: as tropas lutam para retomá-lo (conquista). A cidade
    // principal de outro jogador nunca é conquistada; nesse caso (e no retorno) elas vão para a própria cidade.
    if (m.tipo === 'movimento') {
      const [alvo] = await tx<{ dono_id: string | null; cidade_principal: boolean }[]>`
        select dono_id, cidade_principal from territorios where id = ${m.destino_id}`;
      if (alvo && alvo.dono_id !== m.jogador_id && !alvo.cidade_principal) {
        await resolverAtaque(tx, { ...m, tipo: 'conquista' }, agora, true);
        return true;
      }
    }
    // Retorno e movimento: as tropas chegam a um território próprio (ou à cidade, se ele foi perdido).
    if (m.tipo === 'retorno' || m.tipo === 'movimento') await resolverRetorno(tx, m, agora);
    else if (m.tipo === 'reconhecimento') await resolverReconhecimento(tx, m, agora);
    else if (m.tipo === 'reforco') await resolverReforco(tx, m, agora);
    else if (m.tipo === 'caravana') await resolverCaravana(tx, { ...m, caravana_para: m.caravana_para ?? null }, agora);
    else await resolverAtaque(tx, m, agora);
    return true;
  });
}

Deno.serve(async (req) => {
  const segredo = Deno.env.get('SEGREDO_CRON');
  if (!segredo || req.headers.get('x-segredo-cron') !== segredo) return resposta(401, { erro: 'Não autorizado.' });

  // Uma temporada ativa por sala; a Sala principal primeiro.
  const ativas = await sql<{ id: string }[]>`
    select t.id from temporadas t join salas s on s.id = t.sala_id
     where t.status = 'ativa' order by s.principal desc, t.inicio`;
  const temporadasAtivas = ativas.map((t) => t.id);
  // Até 50 marchas por sala a cada minuto, as que chegaram primeiro antes.
  const pendentes = await sql<{ id: string }[]>`
    select id from (
      select m.id, m.chegada_em, row_number() over (partition by m.temporada_id order by m.chegada_em) as n
        from marchas m join temporadas t on t.id = m.temporada_id and t.status = 'ativa'
       where m.status = 'a_caminho' and m.chegada_em <= now()
    ) p where n <= 50 order by chegada_em`;
  let resolvidas = 0;
  const erros: string[] = [];
  // Ordens por pombo já entregues: as marchas recuam ou desviam a partir de onde estavam.
  for (const temporadaId of temporadasAtivas) await aplicarOrdens(temporadaId, erros);
  // Encontros na estrada primeiro: marchas inimigas que se cruzaram lutam antes de chegar.
  for (const temporadaId of temporadasAtivas) resolvidas += await resolverEncontros(temporadaId, erros);
  for (const { id } of pendentes) {
    try {
      if (await resolverMarcha(id)) resolvidas++;
    } catch (erro) {
      console.error('marcha', id, erro);
      erros.push(id);
    }
  }
  // Ausentes: quem sumiu há dias fica 💤 e perde um território para os rebeldes a cada intervalo.
  const rebelioes = await cuidarDosAusentes(erros, temporadasAtivas);
  // Hordas bárbaras: as que chegaram lutam; a próxima sai quando for a hora.
  await cuidarDasHordas(erros, temporadasAtivas);
  // Reforços sem acesso militar (acabou, ou o território mudou de dono) voltam para casa.
  for (const temporadaId of temporadasAtivas) await devolverReforcosSemAcesso(temporadaId, erros);
  // Rotas dos acordos comerciais: cortada, a renda para; reconectada, volta (antes do placar, que avança as cidades).
  for (const temporadaId of temporadasAtivas) await atualizarRotasComerciais(temporadaId, erros);
  // Depois das batalhas: placar, objetivos e, se for o caso, fim da temporada. Cada sala na sua transação.
  let encerrada = false;
  for (const temporadaId of temporadasAtivas) {
    try {
      if ((await sql.begin((tx) => atualizarPlacar(tx, temporadaId))).encerrada) encerrada = true;
    } catch (erro) {
      console.error('placar', temporadaId, erro);
      erros.push(`placar ${temporadaId}`);
    }
  }
  // Por último, os avisos no celular do que aconteceu (batalhas, torres, cartas, hordas, objetivo).
  let avisos = 0;
  try {
    avisos = await avisarJogadores();
  } catch (erro) {
    console.error('avisos', erro);
    erros.push('avisos');
  }
  return resposta(200, { resolvidas, rebelioes, erros, encerrada, avisos });
});
