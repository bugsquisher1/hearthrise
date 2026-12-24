// The 53 new abilities' lines in the owner's voice (HEARTHRISE-LANGUAGE-GUIDE.md section 10, "An ability"), and the numbers they name. [does, hint] each.
// Goes into src/data/text/**/ability.js and src/shell/ability-says.js at the merge that brings them: docs/design/new-ability-lines.md.
import { heldLessPct, heldMorePct } from '../../src/core/hunt/amount.js';
import { ABILITIES } from '../../src/data/abilities.js';
import { STATUSES, SWING_MAX, BURST_TILES } from '../../src/data/statuses.js';

/** What abilityNumbers (ability-says.js) must also answer, off the row and its status. */
export function moreNumbers(id, dec = String) {
  const r = ABILITIES[id], self = STATUSES[r.selfStatus || r.allyStatus], left = self || STATUSES[r.status] || STATUSES[r.patch], out = {}, secs = (ms) => dec(ms / 1000);
  const lay = left && left.lays ? STATUSES[left.lays] : null;
  if (left) out.secs = secs(left.durationMs);
  if (self && self.takenPm < 0) out.cut = -heldMorePct(self.takenPm);
  if (self && self.takenPm > 0) out.worse = heldMorePct(self.takenPm);
  if (self && self.quickPm) out.faster = self.quickPm / 10;
  if (self && self.castPm) { out.up = self.castPm / 10; out.cap = (self.castPm * self.maxStacks) / 10; }
  if (self && self.drinksPm) out.drink = self.drinksPm / 10;
  if (self && (self.feedsPm || self.shellsPm)) { out.each = dec((self.feedsPm || self.shellsPm) / 10); out.swing = SWING_MAX; }
  if (self && self.stallsMs) out.delay = secs(self.stallsMs);
  if (left && left.dealtPm) out.weaker = -heldMorePct(left.dealtPm);
  if (lay && lay.slowPm) out.weaker = heldLessPct(lay.slowPm);
  if (left && left.deepens) out.stacks = left.maxStacks;
  if (left && left.linkPm) out.share = left.linkPm / 10;
  if (left && left.burstPm) { out.burst = left.burstPm / 10; out.tiles = BURST_TILES; }
  if (r.vsStatus) { out.more = (r.vsStatus.pm - 1000) / 10; out.window = secs(STATUSES[r.vsStatus.status].durationMs); }
  if (r.low) { out.more = (r.low.pm - 1000) / 10; out.low = r.low.pct; }
  if (r.maxHits) out.max = r.maxHits;
  if (r.selfStacks) out.hits = r.selfStacks;
  if (r.leechPm) out.leech = r.leechPm / 10;
  if (r.costHpPm) out.pay = r.costHpPm / 10;
  if (r.fx && r.fx.hotMs) out.over = secs(r.fx.hotMs);
  if (r.spreads) out.tiles = r.spreads;
  if (r.drags) out.pulls = r.drags;
  if (r.reach) out.reach = r.reach;
  if (r.hastens) out.sooner = secs(r.hastens.ms);
  if (r.turnsMs) { out.hold = secs(r.turnsMs); out.turns = r.turns; }
  return out;
}

const GROUPS = 'Strongest against groups of enemies.', ROW = 'Strongest when enemies stand in a row.', HEAVY = 'Use it before a heavy attack.';
export const EN = {
  shield_bash: ['Strikes a single enemy and reduces the damage it deals by {weaker}% for {secs} seconds.'],
  iron_wall: ['Grants you a large shield that absorbs incoming damage.', 'Use it when enemies are attacking you.'],
  bristle: ['Damages every enemy that hits you within the next {secs} seconds.', 'Strongest when you are surrounded.'],
  rime_strike: ['Deals ice damage to a single enemy, with {more}% more damage to Chilled targets.', 'Use it after an ability that applies Chill.'],
  press_on: ['Strikes a single enemy. The cooldown resets when that enemy dies.', 'Strongest against enemies that die quickly.'],
  rimed_edge: ['Deals ice damage to a single enemy and applies Chill, reducing its damage.', 'Effective against enemies weak to ice.'],
  half_moon: ['Swings wide, striking up to {max} enemies: adjacent enemies and those one tile beyond.', GROUPS],
  measured_guard: ['Reduces the damage of the next {hits} hits you take by {cut}%. Lasts up to {secs} seconds.', HEAVY],
  anvil_drop: ['Delivers a crushing blow to a single enemy. Prioritizes Brutes and Warders.', 'Save it for enemies with a lot of health.'],
  quake_line: ['Strikes up to {max} enemies in a line.', ROW],
  grudge: ['Your next Sunder Armor within {secs} seconds deals {up}% more damage, plus {up}% for each hit you take before it, up to {cap}%.', 'Use it when enemies are attacking you.'],
  butchers_cut: ['Strikes a single enemy and opens a wound that deals damage over {secs} seconds. The wound stacks with each hit you land on that enemy, up to {stacks} times.', 'Strongest against enemies with a lot of health.'],
  windrow: ['Strikes up to {max} enemies in a line and inflicts Bleed.', ROW],
  red_wager: ['Sacrifices {pay}% of your maximum health. Your next Harrow within {secs} seconds deals {up}% more damage.', 'Use it while your health is high.'],
  barbed_arrow: ['Strikes a single enemy with a barbed arrow that keeps dealing damage for {secs} seconds, ignoring armor. Prioritizes Brutes and Warders.'],
  arrowfall: ['Rains arrows on your target and enemies in a wide area around it.', GROUPS],
  rime_volley: ['Rains frosted arrows on your target and surrounding enemies. Applies Chill, reducing their damage.', GROUPS],
  slip_away: ['Turns enemies attacking you toward other party members and reduces the damage you take by {cut}% for {secs} seconds. If you are alone, it only reduces damage.'],
  caltrops: ['Strikes your target and surrounding enemies, then covers the ground in spikes for {secs} seconds. Enemies on the spikes take damage over time and deal {weaker}% less damage.'],
  limepot: ['Deals poison damage to your target and surrounding enemies, then deals more over {secs} seconds.', GROUPS],
  dug_in: ['Makes your basic attacks {faster}% faster for {secs} seconds, but you take {worse}% more damage.', 'Use it while no enemy is attacking you.'],
  pinning_throw: ['Strikes a single enemy and applies Chill, reducing its damage. Also forces up to {turns} enemies, the target or those near it, to attack you for {hold} seconds, except enemies attacking your tank.', 'Use it when enemies attack the rest of your party.'],
  impale: ['Strikes up to {max} enemies in a short line and inflicts Bleed.', ROW],
  spear_volley: ['Throws spears at your target and surrounding enemies.', GROUPS],
  hunters_resolve: ['Strikes a single enemy and restores health equal to {leech}% of the damage dealt.', 'Save it for low health.'],
  shield_brace: ['Reduces incoming damage by {cut}% for {secs} seconds.', HEAVY],
  finishing_throw: ['Strikes a single enemy. Deals {more}% more damage to an enemy below {low}% health.'],
  barbed_spear: ['Strikes a single enemy with a barbed spear that keeps dealing damage for {secs} seconds.', 'Strongest against enemies with a lot of health.'],
  hold_ground: ['Reduces incoming damage by {cut}% for {secs} seconds.', 'Strongest in long fights.'],
  ink_lash: ['Strikes a single enemy with a lash of ink. Requires no rune.'],
  unwrite: ['Strikes a single enemy and removes its resistances for {secs} seconds. Its weaknesses remain.', 'Use it on enemies that resist your party\'s attacks.'],
  slow_rot: ['Curses a single enemy, dealing poison damage over {secs} seconds.', 'Use it before Turn the Page.'],
  turn_the_page: ['Strikes a single enemy and spreads your curses from it to enemies within {tiles} tiles.', 'Use it after Slow Rot or Kindling Page.'],
  blood_ledger: ['Heals you for {drink}% of the damage your curses deal over the next {secs} seconds.', 'Strongest when many enemies are cursed.'],
  last_page: ['Strikes a single enemy. If it dies within {secs} seconds, enemies within {tiles} tiles take damage equal to {burst}% of its maximum health.', 'Use it on an enemy in the middle of a group.'],
  kindling_page: ['Curses a single enemy, dealing fire damage over {secs} seconds.', 'Use it before Turn the Page.'],
  ember_dart: ['Deals fire damage to a single enemy and inflicts Burning for {secs} seconds.', 'Effective against enemies weak to fire.'],
  hailfall: ['Deals ice damage to your target and enemies in a wide area around it.', GROUPS],
  ember_bed: ['Deals fire damage to your target and surrounding enemies, then covers the ground in embers for {secs} seconds. Enemies on the embers take fire damage over time.'],
  hush: ['Prevents your target and enemies in a wide area around it from starting spells for {secs} seconds.', 'Strongest against Casters.'],
  slow_water: ['Restores health to a single injured party member over {over} seconds.', 'Use it early, before their health is low.'],
  thorn_ward: ['Grants an injured party member a shield that absorbs incoming damage. For {secs} seconds, enemies that hit them take damage in return.'],
  nettle_field: ['Deals poison damage to your target and surrounding enemies, then covers the ground in nettles for {secs} seconds. Enemies on the nettles take poison damage over time.'],
  held_breath: ['Reduces the damage you and nearby party members take by {cut}% for {secs} seconds.', 'Save it for a heavy attack on the whole party.'],
  reap: ['Strikes up to {pulls} enemies within {reach} tiles and pulls them next to you, Shooters and Casters first. Bosses, Brutes and Warders cannot be pulled.', 'Strongest against enemies that attack from range.'],
  long_cut: ['Strikes a single enemy up to {reach} tiles away.'],
  full_circle: ['Strikes all adjacent enemies, dealing {more}% more damage to enemies pulled in the last {window} seconds.', 'Use it after Reap.'],
  shackle: ['Chains your target to another nearby enemy for {secs} seconds. When one takes damage, the other also takes {share}% of that damage.', 'Strongest when the whole party attacks one of them.'],
  gather_in: ['Your next Full Circle or Harvest Ring within {secs} seconds heals each party member for {each}% of their maximum health per enemy hit, up to {swing} enemies.', 'Use it when several party members are injured.'],
  far_hook: ['Strikes a single enemy up to {reach} tiles away and pulls it next to you. Bosses, Brutes and Warders are struck but not pulled.'],
  harvest_ring: ['Strikes all adjacent enemies. Each enemy hit takes {sooner}s off the cooldown of Reap.', GROUPS],
  tangle: ['Your next Reap within {secs} seconds also delays the next attack of each enemy it pulls by {delay} seconds.', 'Use it just before Reap.'],
  last_sheaf: ['Your next Full Circle or Harvest Ring within {secs} seconds grants each party member a shield worth {each}% of their maximum health per enemy hit, up to {swing} enemies.', 'Use it before a heavy attack on the whole party.'],
};

const pG = 'Mais forte contra grupos de inimigos.', pR = 'Mais forte quando os inimigos estão enfileirados.', pH = 'Use antes de um golpe pesado.';
export const PT = {
  shield_bash: ['Atinge um único inimigo e reduz o dano que ele causa em {weaker}% por {secs} segundos.'],
  iron_wall: ['Concede a você um grande escudo que absorve dano.', 'Use quando os inimigos estiverem atacando você.'],
  bristle: ['Causa dano a todo inimigo que atingir você nos próximos {secs} segundos.', 'Mais forte quando você está cercado.'],
  rime_strike: ['Causa dano de gelo a um único inimigo, com {more}% mais dano a alvos Gelados.', 'Use depois de uma habilidade que deixe o inimigo Gelado.'],
  press_on: ['Atinge um único inimigo. A recarga é zerada quando esse inimigo morre.', 'Mais forte contra inimigos que morrem rápido.'],
  rimed_edge: ['Causa dano de gelo a um único inimigo e o deixa Gelado, reduzindo o dano que ele causa.', 'Eficaz contra inimigos vulneráveis a gelo.'],
  half_moon: ['Golpeia num arco amplo e atinge até {max} inimigos, adjacentes ou um quadrado mais longe.', pG],
  measured_guard: ['Reduz em {cut}% o dano dos próximos {hits} golpes que você sofrer. Dura até {secs} segundos.', pH],
  anvil_drop: ['Desfere um golpe esmagador contra um único inimigo. Prioriza Brutamontes e Protetores.', 'Guarde para inimigos com muita vida.'],
  quake_line: ['Atinge até {max} inimigos numa linha.', pR],
  grudge: ['Seu próximo Romper Armadura usado em até {secs} segundos causa {up}% mais dano, e mais {up}% a cada golpe que você sofrer antes dele, até {cap}%.', 'Use quando os inimigos estiverem atacando você.'],
  butchers_cut: ['Atinge um único inimigo e abre uma ferida que causa dano ao longo de {secs} segundos. A ferida se acumula a cada golpe seu nesse inimigo, até {stacks} vezes.', 'Mais forte contra inimigos com muita vida.'],
  windrow: ['Atinge até {max} inimigos numa linha e aplica Sangramento.', pR],
  red_wager: ['Sacrifica {pay}% da sua vida máxima. Seu próximo Rasgar Fileiras em até {secs} segundos causa {up}% mais dano.', 'Use enquanto sua vida estiver alta.'],
  barbed_arrow: ['Atinge um único inimigo com uma flecha farpada que continua causando dano por {secs} segundos, ignorando a armadura. Prioriza Brutamontes e Protetores.'],
  arrowfall: ['Faz chover flechas sobre o alvo e os inimigos numa área ampla ao redor.', pG],
  rime_volley: ['Faz chover flechas de gelo sobre o alvo e os inimigos ao redor. Deixa todos Gelados, reduzindo o dano que causam.', pG],
  slip_away: ['Desvia para outros membros do grupo os inimigos que atacam você e reduz o dano que você sofre em {cut}% por {secs} segundos. Se você estiver só, apenas reduz o dano.'],
  caltrops: ['Atinge o alvo e os inimigos ao redor e cobre o chão de espinhos por {secs} segundos. Inimigos sobre os espinhos sofrem dano ao longo do tempo e causam {weaker}% menos dano.'],
  limepot: ['Causa dano de veneno ao alvo e aos inimigos ao redor, e mais dano ao longo de {secs} segundos.', pG],
  dug_in: ['Deixa seus ataques básicos {faster}% mais rápidos por {secs} segundos, mas você sofre {worse}% mais dano.', 'Use enquanto nenhum inimigo estiver atacando você.'],
  pinning_throw: ['Atinge um único inimigo e o deixa Gelado, reduzindo o dano que ele causa. Também força até {turns} inimigos, o alvo ou os próximos dele, a atacar você por {hold} segundos, exceto os que atacam o seu tanque.', 'Use quando os inimigos atacarem o resto do seu grupo.'],
  impale: ['Atinge até {max} inimigos numa linha curta e aplica Sangramento.', pR],
  spear_volley: ['Arremessa dardos no alvo e nos inimigos ao redor.', pG],
  hunters_resolve: ['Atinge um único inimigo e restaura vida igual a {leech}% do dano causado.', 'Guarde para quando a vida estiver baixa.'],
  shield_brace: ['Reduz o dano que você sofre em {cut}% por {secs} segundos.', pH],
  finishing_throw: ['Atinge um único inimigo. Causa {more}% mais dano a um inimigo com menos de {low}% de vida.'],
  barbed_spear: ['Atinge um único inimigo com um dardo farpado que continua causando dano por {secs} segundos.', 'Mais forte contra inimigos com muita vida.'],
  hold_ground: ['Reduz o dano que você sofre em {cut}% por {secs} segundos.', 'Mais forte em lutas longas.'],
  ink_lash: ['Atinge um único inimigo com um chicote de tinta. Não requer runa.'],
  unwrite: ['Atinge um único inimigo e remove as resistências dele por {secs} segundos. As fraquezas dele continuam.', 'Use em inimigos que resistem aos ataques do seu grupo.'],
  slow_rot: ['Amaldiçoa um único inimigo e causa dano de veneno ao longo de {secs} segundos.', 'Use antes de Virar a Página.'],
  turn_the_page: ['Atinge um único inimigo e espalha as maldições que você lançou nele para os inimigos a até {tiles} quadrados.', 'Use depois de Podridão Lenta ou Página em Chamas.'],
  blood_ledger: ['Cura você em {drink}% do dano que suas maldições causarem nos próximos {secs} segundos.', 'Mais forte quando muitos inimigos estão amaldiçoados.'],
  last_page: ['Atinge um único inimigo. Se ele morrer em até {secs} segundos, os inimigos a até {tiles} quadrados sofrem dano igual a {burst}% da vida máxima dele.', 'Use em um inimigo no meio de um grupo.'],
  kindling_page: ['Amaldiçoa um único inimigo e causa dano de fogo ao longo de {secs} segundos.', 'Use antes de Virar a Página.'],
  ember_dart: ['Causa dano de fogo a um único inimigo e aplica Queimadura por {secs} segundos.', 'Eficaz contra inimigos vulneráveis a fogo.'],
  hailfall: ['Causa dano de gelo ao alvo e aos inimigos numa área ampla ao redor.', pG],
  ember_bed: ['Causa dano de fogo ao alvo e aos inimigos ao redor e cobre o chão de brasas por {secs} segundos. Inimigos sobre as brasas sofrem dano de fogo ao longo do tempo.'],
  hush: ['Impede o alvo e os inimigos numa área ampla ao redor de começar feitiços por {secs} segundos.', 'Mais forte contra Conjuradores.'],
  slow_water: ['Restaura a vida de um único membro ferido do grupo ao longo de {over} segundos.', 'Use cedo, antes que a vida dele fique baixa.'],
  thorn_ward: ['Concede a um membro ferido do grupo um escudo que absorve dano. Por {secs} segundos, inimigos que o atingirem também sofrem dano.'],
  nettle_field: ['Causa dano de veneno ao alvo e aos inimigos ao redor e cobre o chão de urtigas por {secs} segundos. Inimigos sobre as urtigas sofrem dano de veneno ao longo do tempo.'],
  held_breath: ['Reduz o dano que você e os membros próximos do grupo sofrem em {cut}% por {secs} segundos.', 'Guarde para um golpe pesado contra o grupo todo.'],
  reap: ['Atinge até {pulls} inimigos a até {reach} quadrados de distância e os puxa para perto de você, Atiradores e Conjuradores primeiro. Chefes, Brutamontes e Protetores não podem ser puxados.', 'Mais forte contra inimigos que atacam à distância.'],
  long_cut: ['Atinge um único inimigo a até {reach} quadrados de distância.'],
  full_circle: ['Atinge todos os inimigos adjacentes e causa {more}% mais dano aos que foram puxados nos últimos {window} segundos.', 'Use depois de Ceifar.'],
  shackle: ['Acorrenta o alvo a outro inimigo próximo por {secs} segundos. Quando um sofre dano, o outro também sofre {share}% desse dano.', 'Mais forte quando o grupo todo ataca um deles.'],
  gather_in: ['Seu próximo Círculo Completo ou Anel da Colheita usado em até {secs} segundos cura cada membro do grupo em {each}% da vida máxima por inimigo atingido, até {swing} inimigos.', 'Use quando vários membros do grupo estiverem feridos.'],
  far_hook: ['Atinge um único inimigo a até {reach} quadrados de distância e o puxa para perto de você. Chefes, Brutamontes e Protetores são atingidos, mas não puxados.'],
  harvest_ring: ['Atinge todos os inimigos adjacentes. Cada inimigo atingido tira {sooner} s da recarga de Ceifar.', pG],
  tangle: ['Seu próximo Ceifar usado em até {secs} segundos também atrasa em {delay} segundos o próximo ataque de cada inimigo puxado.', 'Use logo antes de Ceifar.'],
  last_sheaf: ['Seu próximo Círculo Completo ou Anel da Colheita usado em até {secs} segundos concede a cada membro do grupo um escudo de {each}% da vida máxima por inimigo atingido, até {swing} inimigos.', 'Use antes de um golpe pesado contra o grupo todo.'],
};

const lG = 'Najlepiej działa przeciw grupom wrogów.', lR = 'Najlepiej działa, gdy wrogowie stoją w rzędzie.', lH = 'Użyj przed ciężkim ciosem.';
export const PL = {
  shield_bash: ['Trafia jednego wroga i na {secs} s zmniejsza zadawane przez niego obrażenia o {weaker}%.'],
  iron_wall: ['Daje ci dużą tarczę, która pochłania obrażenia.', 'Użyj, gdy wrogowie atakują ciebie.'],
  bristle: ['Przez {secs} s zadaje obrażenia każdemu wrogowi, który cię trafi.', 'Najlepiej działa, gdy otaczają cię wrogowie.'],
  rime_strike: ['Zadaje jednemu wrogowi obrażenia od mrozu, a Wychłodzonym celom o {more}% większe.', 'Użyj po umiejętności, która nakłada Wychłodzenie.'],
  press_on: ['Trafia jednego wroga. Gdy ten wróg zginie, umiejętność odnawia się od razu.', 'Najlepiej działa przeciw wrogom, którzy szybko giną.'],
  rimed_edge: ['Zadaje jednemu wrogowi obrażenia od mrozu i nakłada Wychłodzenie, które zmniejsza zadawane przez niego obrażenia.', 'Skuteczne przeciw wrogom wrażliwym na mróz.'],
  half_moon: ['Zatacza szeroki łuk i trafia maksymalnie {max} wrogów, sąsiednich lub stojących o jedno pole dalej.', lG],
  measured_guard: ['Zmniejsza obrażenia od następnych {hits} trafień w ciebie o {cut}%. Działa najwyżej {secs} s.', lH],
  anvil_drop: ['Zadaje jednemu wrogowi miażdżący cios. W pierwszej kolejności celuje w Osiłków i Osłaniaczy.', 'Zachowaj na wrogów, którzy mają dużo zdrowia.'],
  quake_line: ['Trafia maksymalnie {max} wrogów na linii.', lR],
  grudge: ['Następne użycie umiejętności Rozbicie Pancerza w ciągu {secs} s zadaje o {up}% więcej obrażeń i o kolejne {up}% za każde trafienie w ciebie przed nim, maksymalnie o {cap}%.', 'Użyj, gdy wrogowie atakują ciebie.'],
  butchers_cut: ['Trafia jednego wroga i otwiera ranę, która przez {secs} s zadaje obrażenia. Rana kumuluje się z każdym twoim trafieniem w tego wroga, do {stacks} razy.', 'Najlepiej działa przeciw wrogom, którzy mają dużo zdrowia.'],
  windrow: ['Trafia maksymalnie {max} wrogów na linii i nakłada Krwawienie.', lR],
  red_wager: ['Poświęca {pay}% twojego maksymalnego zdrowia. Następne użycie umiejętności Rozszarpanie w ciągu {secs} s zadaje o {up}% więcej obrażeń.', 'Użyj, gdy masz dużo zdrowia.'],
  barbed_arrow: ['Trafia jednego wroga kolczastą strzałą, która przez {secs} s zadaje kolejne obrażenia, ignorujące pancerz. W pierwszej kolejności celuje w Osiłków i Osłaniaczy.'],
  arrowfall: ['Zasypuje strzałami twój cel i wrogów na szerokim obszarze wokół niego.', lG],
  rime_volley: ['Zasypuje mroźnymi strzałami twój cel i otaczających go wrogów. Nakłada Wychłodzenie, które zmniejsza zadawane przez nich obrażenia.', lG],
  slip_away: ['Kieruje atakujących cię wrogów na innych członków drużyny i na {secs} s zmniejsza otrzymywane przez ciebie obrażenia o {cut}%. Gdy walczysz w pojedynkę, tylko zmniejsza obrażenia.'],
  caltrops: ['Trafia twój cel i otaczających go wrogów, a potem na {secs} s pokrywa ziemię kolcami. Wrogowie na kolcach stopniowo otrzymują obrażenia i zadają ich o {weaker}% mniej.'],
  limepot: ['Zadaje obrażenia od trucizny twojemu celowi i otaczającym go wrogom, a potem kolejne przez {secs} s.', lG],
  dug_in: ['Na {secs} s przyspiesza twoje zwykłe ataki o {faster}%, ale otrzymujesz o {worse}% więcej obrażeń.', 'Użyj, gdy nie atakuje cię żaden wróg.'],
  pinning_throw: ['Trafia jednego wroga i nakłada Wychłodzenie, które zmniejsza zadawane przez niego obrażenia. Zmusza też maksymalnie {turns} wrogów, cel lub stojących blisko niego, do atakowania ciebie przez {hold} s, oprócz tych, którzy atakują twojego tanka.', 'Użyj, gdy wrogowie atakują resztę drużyny.'],
  impale: ['Trafia maksymalnie {max} wrogów na krótkiej linii i nakłada Krwawienie.', lR],
  spear_volley: ['Ciska oszczepami w twój cel i otaczających go wrogów.', lG],
  hunters_resolve: ['Trafia jednego wroga i przywraca ci zdrowie równe {leech}% zadanych obrażeń.', 'Zachowaj na moment, gdy masz mało zdrowia.'],
  shield_brace: ['Na {secs} s zmniejsza otrzymywane przez ciebie obrażenia o {cut}%.', lH],
  finishing_throw: ['Trafia jednego wroga. Wrogowi, który ma mniej niż {low}% zdrowia, zadaje o {more}% więcej obrażeń.'],
  barbed_spear: ['Trafia jednego wroga kolczastym oszczepem, który przez {secs} s zadaje kolejne obrażenia.', 'Najlepiej działa przeciw wrogom, którzy mają dużo zdrowia.'],
  hold_ground: ['Na {secs} s zmniejsza otrzymywane przez ciebie obrażenia o {cut}%.', 'Najlepiej działa w długich walkach.'],
  ink_lash: ['Trafia jednego wroga biczem z atramentu. Nie wymaga runy.'],
  unwrite: ['Trafia jednego wroga i na {secs} s usuwa jego odporności. Jego słabości zostają.', 'Użyj na wrogach odpornych na ataki twojej drużyny.'],
  slow_rot: ['Rzuca klątwę na jednego wroga i przez {secs} s zadaje mu obrażenia od trucizny.', 'Użyj przed umiejętnością Przewrócenie Strony.'],
  turn_the_page: ['Trafia jednego wroga i rozprzestrzenia twoje klątwy z niego na wrogów w promieniu {tiles} pól.', 'Użyj po umiejętności Powolny Rozkład lub Płonąca Strona.'],
  blood_ledger: ['Przez {secs} s przywraca ci zdrowie równe {drink}% obrażeń zadawanych przez twoje klątwy.', 'Najlepiej działa, gdy klątwy ma wielu wrogów.'],
  last_page: ['Trafia jednego wroga. Jeśli zginie w ciągu {secs} s, wrogowie w promieniu {tiles} pól otrzymają obrażenia równe {burst}% jego maksymalnego zdrowia.', 'Użyj na wrogu, który stoi w środku grupy.'],
  kindling_page: ['Rzuca klątwę na jednego wroga i przez {secs} s zadaje mu obrażenia od ognia.', 'Użyj przed umiejętnością Przewrócenie Strony.'],
  ember_dart: ['Zadaje jednemu wrogowi obrażenia od ognia i nakłada Podpalenie na {secs} s.', 'Skuteczne przeciw wrogom wrażliwym na ogień.'],
  hailfall: ['Zadaje obrażenia od mrozu twojemu celowi i wrogom na szerokim obszarze wokół niego.', lG],
  ember_bed: ['Zadaje obrażenia od ognia twojemu celowi i otaczającym go wrogom, a potem na {secs} s pokrywa ziemię żarem. Wrogowie na żarze stopniowo otrzymują obrażenia od ognia.'],
  hush: ['Przez {secs} s nie pozwala twojemu celowi i wrogom na szerokim obszarze wokół niego zaczynać zaklęć.', 'Najlepiej działa przeciw Czarownikom.'],
  slow_water: ['Przywraca zdrowie jednemu rannemu członkowi drużyny w ciągu {over} s.', 'Użyj wcześnie, zanim zostanie mu mało zdrowia.'],
  thorn_ward: ['Daje rannemu członkowi drużyny tarczę, która pochłania obrażenia. Przez {secs} s wrogowie, którzy go trafią, sami otrzymują obrażenia.'],
  nettle_field: ['Zadaje obrażenia od trucizny twojemu celowi i otaczającym go wrogom, a potem na {secs} s pokrywa ziemię pokrzywami. Wrogowie w pokrzywach stopniowo otrzymują obrażenia od trucizny.'],
  held_breath: ['Na {secs} s zmniejsza obrażenia otrzymywane przez ciebie i pobliskich członków drużyny o {cut}%.', 'Zachowaj na ciężki cios w całą drużynę.'],
  reap: ['Trafia maksymalnie {pulls} wrogów z odległości do {reach} pól i przyciąga ich do ciebie, najpierw Strzelców i Czarowników. Bossów, Osiłków i Osłaniaczy nie da się przyciągnąć.', 'Najlepiej działa przeciw wrogom, którzy atakują z dystansu.'],
  long_cut: ['Trafia jednego wroga z odległości do {reach} pól.'],
  full_circle: ['Trafia wszystkich sąsiednich wrogów, a przyciągniętym w ciągu ostatnich {window} s zadaje o {more}% więcej obrażeń.', 'Użyj po umiejętności Żniwo.'],
  shackle: ['Na {secs} s skuwa twój cel z innym pobliskim wrogiem. Gdy jeden otrzymuje obrażenia, drugi też otrzymuje {share}% tych obrażeń.', 'Najlepiej działa, gdy cała drużyna atakuje jednego z nich.'],
  gather_in: ['Następny Pełny Krąg albo Krąg Żniw użyty w ciągu {secs} s przywraca każdemu członkowi drużyny {each}% jego maksymalnego zdrowia za każdego trafionego wroga, maksymalnie {swing}.', 'Użyj, gdy rannych jest kilku członków drużyny.'],
  far_hook: ['Trafia jednego wroga z odległości do {reach} pól i przyciąga go do ciebie. Bossów, Osiłków i Osłaniaczy trafia, ale nie przyciąga.'],
  harvest_ring: ['Trafia wszystkich sąsiednich wrogów. Każdy trafiony wróg skraca czas odnowienia umiejętności Żniwo o {sooner} s.', lG],
  tangle: ['Następne Żniwo użyte w ciągu {secs} s opóźnia też o {delay} s następny atak każdego przyciągniętego wroga.', 'Użyj tuż przed umiejętnością Żniwo.'],
  last_sheaf: ['Następny Pełny Krąg albo Krąg Żniw użyty w ciągu {secs} s daje każdemu członkowi drużyny tarczę równą {each}% jego maksymalnego zdrowia za każdego trafionego wroga, maksymalnie {swing}.', 'Użyj przed ciężkim ciosem w całą drużynę.'],
};
