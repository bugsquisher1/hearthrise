#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/open-ground.mjs — OPEN A STAGED HUNTING GROUND, ALL OF IT, ON THE TREE IT SHIPS WITH (the designer, 2026-12-23).
//
//   node tools/open-ground.mjs <ground>[,<ground>] [--from <NNNN>]
//   node tools/open-ground.mjs <ground>[,<ground>] --pay <in.json>[,<in.json>]   then, once its pay is measured: the pay rows and the
//                                                                                gold estimate's own file, the next number after the rest
//
// ITS FILES COME LAST. They refill whole lists, so they take the numbers after every other file on the tree, and --from may only name a higher
// one: on 2026-12-23 an opening numbered 1721 to 1729 stood under another lane's 1793, which refilled the hunt list without the two grounds,
// and both stood in Hunts and refused every party (tests/migration-names.mjs NAME-5).
//
// A ground stays staged until the owner says yes, and its server files carry whole catalogues, so an opening written weeks early is stale by
// the day it ships. This writes the opening on the tree in hand instead:
//   1  its ground cache: name, line and icon (OPENINGS below; tools/world-art/cache-pours-2026-12-23.mjs draws the icon from art already owned)
//   2  the numbers it moves on open grounds (tools/new-ground.mjs --open) and the Traits that were lent until it opened (traits.js movesTo)
//   3  the pack opened and its own rows (tools/pack.mjs ship), then the seven whole-catalogue files, each STAGED
//   4  the derived files: gear, drop hours, language packs, levers, preloads, the restore census
// It applies nothing and measures nothing. It ends by naming what is still owed: the pay rows (redesign/ground-pay.mjs), the safety row, the edge
// ceiling with its reason, the tests. Run it on a clean tree and read the diff.
// Exit 0 written · 1 refused · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerNew, seqOfName } from './lib/apply-order.mjs';
import { CLOSE_AGAIN } from './pack/ship.mjs';
import { packSqlOf } from './pack/whole.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIG = join(ROOT, 'supabase', 'migrations'), NOTES = join(ROOT, 'supabase', 'migration-notes');

/* each waiting ground's cache, name and line, its creatures' Slayer titles, and the Bestiary's field note on each (`notes`, lore only: no number, drop
   or rule), in the three languages (read by tests/read-receipts.mjs's readers
   with the ground). They wait here because tests/lang-pack.mjs refuses a translation nothing asks for, and a closed ground asks for none.
   chart: its region, spot and drawing on the Hunts map (hunt-chart.js: x, y in chart units, its rectangle in places.png), and light: its two lights in
   the Depth pictures (the drawing's own, art/ui-concepts/2026-12-21/hunts-refined/scenes.js). losesGold: its far-gold lines, once measured.
   owes: what must be designed before it opens, printed when it is opened.
   deadPairs: the Very Rare pairs its Traits make that no one hero can use both halves of (12-targets 8.14 ruling 3: under a fifth of their best on
   every hero measured, 176 hunts, 2026-12-23), kept from dropping once both Traits' grounds are open */
export const OPENINGS = Object.freeze({
  quickthorn_maze: { en: ['Visitor\'s Picnic Basket', 'Packed for one afternoon in the maze. Nobody ever opened it'],
    'pt-BR': ['Cesta de Piquenique do Visitante', 'Preparada para uma tarde no labirinto. Ninguém chegou a abrir'],
    'pl-PL': ['Kosz Piknikowy Zwiedzającego', 'Spakowany na jedno popołudnie w labiryncie. Nikt go nie otworzył'],
    titles: [
      ['the Lost Visitor Slayer', 'Matador de Visitantes Perdidos', 'Pogromca Zagubionych Gości'],
      ['the Quickthorn Slayer', 'Matador de Espinheiros Vivos', 'Pogromca Żywych Głogów'],
      ['the Rosehip Slayer', 'Matador de Rosas-mosquetas', 'Pogromca Dzikich Róż'],
      ['the Topiary Bull Slayer', 'Matador de Touros de Buxo', 'Pogromca Byków z Bukszpanu'],
      ['the Slayer of Sir Yew', 'Matador de Sir Teixo', 'Pogromca Sir Cisa'],
    ],
    notes: {
      lost_visitor: ['Paid a penny to walk the maze and never found the way out. Still has the ticket.', 'Pagou uma moeda para andar no labirinto e nunca achou a saída. Ainda guarda o bilhete.', 'Zapłacił miedziaka za wejście do labiryntu i nie znalazł wyjścia. Bilet wciąż ma przy sobie.'],
      quickthorn: ['Planted in a straight row and clipped every spring. Nobody clips it now, so it goes where it likes.', 'Foi plantado em fila reta e podado toda primavera. Agora ninguém mais poda, e ele vai aonde quer.', 'Posadzono go w równym rzędzie i przycinano każdej wiosny. Teraz nikt go nie przycina, więc chodzi, gdzie chce.'],
      rosehip: ['As big as a barrel and ready to burst. Don’t stand there admiring the roses.', 'Do tamanho de um barril e prestes a estourar. Não é hora de admirar as rosas.', 'Wielka jak beczka i zaraz pęknie. To nie pora na podziwianie róż.'],
      topiary_bull: ['Clipped out of boxwood by somebody who had clearly met a bull. The horns took the most work.', 'Esculpido em buxo por alguém que já tinha visto um touro de perto. Os chifres deram mais trabalho.', 'Wystrzygł go z bukszpanu ktoś, kto z bliska widział byka. Najwięcej pracy poszło w rogi.'],
      sir_yew: ['Clipped into the shape of a knight and given a real sword to hold. He took the job seriously.', 'Foi podado em forma de cavaleiro e ganhou uma espada de verdade para segurar. Levou o trabalho a sério.', 'Przycięto go na rycerza i dano mu do ręki prawdziwy miecz. Potraktował to poważnie.'],
    } },
  greenfire_smelter: { en: ['Smelter\'s Firebox', 'The coals on top are still green. Whatever is under them hasn\'t melted'],
    'pt-BR': ['Caixa de Brasas do Fundidor', 'As brasas de cima ainda estão verdes. O que está embaixo não derreteu'],
    'pl-PL': ['Popielnik Hutnika', 'Węgle na wierzchu wciąż są zielone. To, co leży pod nimi, się nie stopiło'],
    deadPairs: ['long_burn+scorched_grip'],
    titles: [
      ['the Goblin Coaler Slayer', 'Matador de Goblins Carvoeiros', 'Pogromca Goblinów Węglarzy'],
      ['the Slagling Slayer', 'Matador de Crias da Escória', 'Pogromca Żużlaków'],
      ['the Crucible Slayer', 'Matador de Cadinhos', 'Pogromca Tygli'],
      ['the Turncoat Smelter Slayer', 'Matador de Fundidores Vira-casacas', 'Pogromca Hutników Renegatów'],
      ['the Slayer of the Old Furnace', 'Matador da Velha Fornalha', 'Pogromca Starego Pieca'],
    ],
    notes: {
      slagling: ['Rolled off the slag heap and grew legs on the way down. Still hot in the middle.', 'Rolou do monte de escória e criou pernas na descida. Por dentro ainda está quente.', 'Stoczył się z hałdy żużlu i po drodze wyrosły mu nogi. W środku wciąż jest gorący.'],
      goblin_coaler: ['His job is to carry hot coals to the fire. Throwing them at you counts as his break.', 'O trabalho dele é levar brasas até o fogo. Jogar brasas em você conta como descanso.', 'Ma nosić żar do pieca. Rzucanie nim w ciebie to dla niego przerwa.'],
      turncoat_smelter: ['Taught the goblins to melt copper, because they paid better than Wickstead did. He doesn’t ask who buys the bars.', 'Ensinou os goblins a derreter cobre porque eles pagavam melhor que Wickstead. Não pergunta quem compra as barras.', 'Nauczył gobliny topić miedź, bo płaciły lepiej niż Wickstead. Nie pyta, kto kupuje sztaby.'],
      crucible: ['A pot of melted copper that learned to walk on its three legs. It never learned to stop spilling.', 'Um pote de cobre derretido que aprendeu a andar nas três pernas. Só não aprendeu a parar de derramar.', 'Garniec roztopionej miedzi, który nauczył się chodzić na trzech nogach. Rozlewać nie przestał.'],
      the_old_furnace: ['The first furnace the goblins built. They never let the fire go out, so it was still lit when it walked off.', 'A primeira fornalha que os goblins construíram. Nunca deixaram o fogo apagar, então ela saiu andando ainda acesa.', 'Pierwszy piec, jaki zbudowały gobliny. Nigdy nie dały mu zgasnąć, więc gdy odszedł, wciąż się palił.'],
    } },
  hobbs_fell: { chart: ['barrow_march', 48, 196, [56, 55, 54, 52]], light: [0xb0702a, 0xffa03a], losesGold: [23, 0, 10],
    en: ['Hobb\'s Pay Chest', 'Hobb pays his cutters out of it. He hasn\'t paid them in a while'],
    'pt-BR': ['Baú de Pagamento do Hobb', 'É daqui que o Hobb paga os lenhadores. Faz tempo que ninguém recebe'],
    'pl-PL': ['Skrzynia Hobba na Wypłaty', 'Z niej Hobb płaci drwalom. Dawno nikt nie dostał wypłaty'],
    titles: [
      ['the Ogre Bucker Slayer', 'Matador de Ogros Lenhadores', 'Pogromca Ogrów Drwali'],
      ['the Camp Boar Slayer', 'Matador de Javalis do Acampamento', 'Pogromca Dzików z Obozu'],
      ['the Ogre Hurler Slayer', 'Matador de Ogros Arremessadores', 'Pogromca Ogrów Miotaczy'],
      ['the Pitch Pine Slayer', 'Matador de Pinheiros de Piche', 'Pogromca Smolnych Sosen'],
      ['the Slayer of Hobb', 'Matador de Hobb', 'Pogromca Hobba'],
    ],
    notes: {
      ogre_bucker: ['Cuts the logs to length, more or less. He can’t count, so he cuts until somebody stops him.', 'Corta as toras no tamanho certo, mais ou menos. Não sabe contar, então corta até alguém mandar parar.', 'Tnie kłody na długość, mniej więcej. Nie umie liczyć, więc tnie, dopóki ktoś mu nie przerwie.'],
      pitch_pine: ['Tapped for pitch until it had had enough. It got up, shook off the bucket and walked.', 'Tiraram piche dele até ele se cansar. Levantou, derrubou o balde e saiu andando.', 'Spuszczano z niej smołę, aż miała dość. Wstała, strąciła wiadro i poszła.'],
      camp_boar: ['It belongs to the ogres, but nobody has told it so. It roots through the grain stores every night.', 'É dos ogros, mas ninguém contou isso a ele. Toda noite fuça o depósito de grãos.', 'Należy do ogrów, ale nikt mu o tym nie powiedział. Co noc ryje w zapasach ziarna.'],
      ogre_hurler: ['Stands on top of the log stack and throws the stack at you. Sooner or later he runs out of stack.', 'Sobe na pilha de toras e joga a pilha em você. Uma hora a pilha acaba.', 'Staje na stosie kłód i rzuca w ciebie stosem. Prędzej czy później stos się kończy.'],
      foreman_hobb: ['Krell pays him in salt, and he pays his crew in promises. The saw is his, and nobody borrows it.', 'Krell paga a ele em sal, e ele paga à turma em promessas. A serra é dele, e ninguém pega emprestada.', 'Krell płaci mu solą, a on swoim drwalom obietnicami. Piła jest jego i nikt jej nie pożycza.'],
    } },
  the_saltings: { chart: ['barrow_march', 420, 198, [336, 110, 53, 38]], light: [0x7ab8d0, 0xff9a4a], losesGold: [18, 35, 10],
    en: ['Barrel of Packing Salt', 'Somebody packed their valuables in salt, the way people pack fish'],
    'pt-BR': ['Barril de Sal Grosso', 'Alguém guardou no sal tudo o que tinha de valor, como se faz com peixe'],
    'pl-PL': ['Beczka Soli', 'Ktoś zasypał solą swoje kosztowności, tak jak soli się ryby'],
    titles: [
      ['the Brine Spirit Slayer', 'Matador de Espíritos da Salmoura', 'Pogromca Duchów Solanki'],
      ['the Pan Gull Slayer', 'Matador de Gaivotas da Salina', 'Pogromca Mew z Warzelni'],
      ['the Pan Fire Slayer', 'Matador de Fogos da Salina', 'Pogromca Ogni z Panwi'],
      ['the Salt Boiler Slayer', 'Matador de Salineiros', 'Pogromca Warzelników Soli'],
      ['the Slayer of Ancel', 'Matador de Ancel', 'Pogromca Ancela'],
    ],
    notes: {
      brine_spirit: ['Cold brine that climbed out of the pan. It leaves white footprints, and they sting.', 'Salmoura fria que saiu do tacho sozinha. Deixa pegadas brancas, e elas ardem.', 'Zimna solanka, która wylazła z panwi. Zostawia białe ślady, a one szczypią.'],
      pan_gull: ['Steals salt off the drying racks, and anything that shines. Then it screams about how thirsty it is.', 'Rouba o sal que está secando e tudo o que brilha. Depois grita que está com sede.', 'Kradnie suszącą się sól i wszystko, co błyszczy. Potem wrzeszczy, że chce pić.'],
      pan_fire: ['The fire got tired of sitting under the pan. It spits hot salt at anyone who tries to put it back.', 'O fogo cansou de ficar embaixo do tacho. Cospe sal quente em quem tenta colocá-lo de volta.', 'Ogniowi znudziło się siedzieć pod panwią. Pluje gorącą solą w każdego, kto chce go tam z powrotem wsadzić.'],
      salt_boiler: ['Scalded so often that he doesn’t notice anymore. He keeps raking, because the pan has to be dry by morning.', 'Já se queimou tantas vezes que nem percebe mais. Continua passando o rodo, porque o tacho tem que secar até de manhã.', 'Poparzył się tyle razy, że już tego nie czuje. Dalej zgarnia sól, bo do rana panew ma być sucha.'],
      pan_priest_ancel: ['Says the spirits work harder than the men ever did. The men heard him say it.', 'Diz que os espíritos trabalham mais do que os homens já trabalharam. Os homens ouviram.', 'Mówi, że duchy pracują ciężej, niż ludzie kiedykolwiek pracowali. Ludzie to słyszeli.'],
    } },
  ox_road: { chart: ['morrow_hills', 232, 296, [112, 110, 53, 42]], light: [0xa8603a, 0xff7a3a], owes: 'a new earrings Trait for the Icehouse. Bolting Team goes home from there, and nothing else gives Spider-Eye Studs, the Level 34 earrings (tests/catalogue-coherence.mjs C11a)',
    en: ['Teamster\'s Lockbox', 'The driver still has the key in his hand'],
    'pt-BR': ['Cofre do Carreteiro', 'O carreteiro ainda está com a chave na mão'],
    'pl-PL': ['Kasetka Woźnicy', 'Woźnica wciąż ściska w dłoni klucz'],
    titles: [
      ['the Dead Teamster Slayer', 'Matador de Carroceiros Mortos', 'Pogromca Martwych Furmanów'],
      ['the Coal Runner Slayer', 'Matador de Mensageiros da Brasa', 'Pogromca Gońców z Węglem'],
      ['the Yoke Ox Slayer', 'Matador de Bois de Canga', 'Pogromca Wołów Pociągowych'],
      ['the Drover Slayer', 'Matador de Boiadeiros', 'Pogromca Poganiaczy'],
      ['the Wagonmaster Slayer', 'Matador do Mestre das Carroças', 'Pogromca Mistrza Taboru'],
    ],
    notes: {
      dead_teamster: ['Died beside his wagon and still walks beside it. He talks to the ox and to nobody else.', 'Morreu ao lado da carroça e continua andando ao lado dela. Conversa com o boi e com mais ninguém.', 'Umarł przy swoim wozie i dalej przy nim idzie. Rozmawia z wołem i z nikim więcej.'],
      coal_runner: ['Runs hot coals from one fire to the next in a tin. He’s late, and you’re in the road.', 'Leva brasas numa lata, correndo de uma fogueira a outra. Está com pressa, e você está no caminho.', 'Biega z żarem w puszce od ogniska do ogniska. Spieszy się, a ty stoisz mu na drodze.'],
      yoke_ox: ['Nobody took the yoke off when it died, so it went back to work.', 'Ninguém tirou a canga quando ele morreu, então ele voltou ao trabalho.', 'Nikt nie zdjął mu jarzma, kiedy padł, więc wrócił do pracy.'],
      drover: ['Walks the dead teams up the road. When one falls over, he swears at it until it gets up.', 'Leva os bois mortos estrada acima. Quando um cai, ele xinga até o bicho levantar.', 'Prowadzi martwe zaprzęgi pod górę. Kiedy któryś padnie, klnie na niego, aż wstanie.'],
      wagonmaster: ['Still on the box of the lead wagon, holding the waybill. He wants a signature.', 'Continua sentado na primeira carroça, com a guia de carga na mão. Quer uma assinatura.', 'Wciąż siedzi na pierwszym wozie i trzyma list przewozowy. Chce podpisu.'],
    } },
  carters_rest: { chart: ['morrow_hills', 92, 326, [112, 0, 52, 44]], light: [0xc08a3a, 0xffb85a], losesGold: [20, 45, 10],
    en: ['Innkeeper\'s Mead Barrel', 'The trolls drank the mead and left everything else'],
    'pt-BR': ['Barril de Hidromel do Estalajadeiro', 'Os trolls beberam o hidromel e deixaram todo o resto'],
    'pl-PL': ['Beczka Miodu Karczmarza', 'Trolle wypiły miód, a całą resztę zostawiły'],
    titles: [
      ['the Troll Picker Slayer', 'Matador de Trolls Catadores', 'Pogromca Trolli Zbieraczy'],
      ['the Slate Thrower Slayer', 'Matador de Atiradores de Ardósia', 'Pogromca Miotaczy Łupków'],
      ['the Troll Brewer Slayer', 'Matador de Trolls Cervejeiros', 'Pogromca Trolli Piwowarów'],
      ['the Stable Troll Slayer', 'Matador de Trolls do Estábulo', 'Pogromca Trolli Stajennych'],
      ['the Landlord Slayer', 'Matador do Estalajadeiro', 'Pogromca Karczmarza'],
    ],
    notes: {
      troll_picker: ['Goes through the guests’ bags for anything that shines. The doorknobs went first.', 'Revira as malas dos hóspedes atrás de tudo o que brilha. As maçanetas foram as primeiras.', 'Przetrząsa bagaże gości i zabiera wszystko, co błyszczy. Klamki poszły pierwsze.'],
      slate_thrower: ['Sits on the roof and throws it at people, one slate at a time. The rain gets in everywhere now.', 'Senta no telhado e joga as telhas nas pessoas, uma por uma. Agora chove em todos os quartos.', 'Siedzi na dachu i rzuca nim w ludzi, łupek po łupku. Teraz w środku wszędzie pada.'],
      stable_troll: ['Sleeps in the stable and swings the water trough. Nobody asks what happened to the horses.', 'Dorme no estábulo e bate com o cocho de água. Ninguém pergunta o que aconteceu com os cavalos.', 'Śpi w stajni i macha poidłem. Nikt nie pyta, co się stało z końmi.'],
      troll_brewer: ['Kept the inn’s kettles going after everyone ran. She doesn’t like customers.', 'Manteve os caldeirões da estalagem no fogo depois que todo mundo fugiu. Não gosta de clientes.', 'Pilnuje kotłów w karczmie, odkąd wszyscy uciekli. Nie lubi klientów.'],
      the_landlord: ['The biggest troll got the apron. He sits on the cellar door and tells everybody the inn is full.', 'O maior dos trolls ficou com o avental. Senta em cima da porta da adega e diz que a estalagem está cheia.', 'Największy troll dostał fartuch. Siedzi na klapie do piwnicy i mówi wszystkim, że nie ma miejsc.'],
    } },
  wyvern_roost: { chart: ['morrow_hills', 330, 170, [224, 165, 38, 51]], light: [0x7a9a5a, 0xff8a4a], losesGold: [16, 30, 10],
    en: ['Courier\'s Mailbag', 'A wyvern carried it up here, and the courier with it'],
    'pt-BR': ['Malote do Mensageiro', 'Uma wyvern trouxe o malote até aqui, junto com o mensageiro'],
    'pl-PL': ['Torba Kuriera', 'Wiwerna przyniosła ją tutaj razem z kurierem'],
    deadPairs: ['crag_shelter+slag_skin', 'bottom_of_the_quiver+full_cellar'],
    titles: [
      ['the Wyvern Fledgling Slayer', 'Matador de Wyverns Filhotes', 'Pogromca Młodych Wiwern'],
      ['the Ledge Wyvern Slayer', 'Matador de Wyverns da Escarpa', 'Pogromca Wiwern ze Skalnych Półek'],
      ['the Crag Wyvern Slayer', 'Matador de Wyverns do Penhasco', 'Pogromca Wiwern z Turni'],
      ['the Bull Wyvern Slayer', 'Matador de Wyverns Machos', 'Pogromca Samców Wiwerny'],
      ['the Brood Wyvern Slayer', 'Matador de Wyverns Chocadeiras', 'Pogromca Wiwern Matek'],
    ],
    notes: {
      wyvern_fledgling: ['Half grown and always hungry. It screams at its mother, at its brothers and at you.', 'Ainda não cresceu e vive com fome. Grita com a mãe, com os irmãos e com você.', 'Jeszcze nie dorosła i ciągle jest głodna. Wrzeszczy na matkę, na rodzeństwo i na ciebie.'],
      ledge_wyvern: ['Picks a ledge and spits from it all day. The rocks underneath have changed color.', 'Escolhe uma saliência e cospe lá de cima o dia todo. As pedras de baixo já mudaram de cor.', 'Wybiera półkę i pluje z niej cały dzień. Skały poniżej zmieniły kolor.'],
      crag_wyvern: ['Burned every tree off this side of the pass years ago. She likes a clear view.', 'Queimou todas as árvores deste lado do desfiladeiro há anos. Gosta de ver longe.', 'Lata temu spaliła wszystkie drzewa po tej stronie przełęczy. Lubi mieć dobry widok.'],
      bull_wyvern: ['Old, heavy and deaf in one ear. He swings his tail at whatever he thinks he heard.', 'Velho, pesado e surdo de um ouvido. Bate a cauda em qualquer coisa que acha que ouviu.', 'Stary, ciężki i głuchy na jedno ucho. Wali ogonem na oślep, ilekroć wydaje mu się, że coś usłyszał.'],
      brood_wyvern: ['Hasn’t left her eggs in weeks. The others bring her something to eat, and they’re late.', 'Não sai de cima dos ovos há semanas. As outras trazem comida para ela, e hoje estão atrasadas.', 'Od tygodni nie zeszła z jaj. Inne przynoszą jej jedzenie i dziś się spóźniają.'],
    } },
});
/* the whole-catalogue generators an opening moves, in apply order. Items come before the caches, which name them; hunt sessions come last, or
   the server refuses every hunt on the new ground (value_over) */
const FILES = Object.freeze([['danger', 'danger-catalogue'], ['keep-going', 'keep-going-catalogue'], ['trait-pieces', 'trait-pieces-catalogue'],
  ['carry-over', 'carry-over-catalogue'], ['catalogues', 'items-catalogue'], ['ground-caches', 'ground-caches-catalogue'], ['title-catalogue', 'titles-catalogue'],
  ['hunt-sessions', 'hunt-sessions-catalogue']]);

const die = (/** @type {string} */ m, code = 1) => { console.error('open-ground: ' + m); process.exit(code); };
const edit = (/** @type {string} */ p, /** @type {(s: string) => string} */ f) => { const at = join(ROOT, p), was = readFileSync(at, 'utf8'), now = f(was); if (now !== was) writeFileSync(at, now); return now !== was; };
const node = (/** @type {string[]} */ ...a) => { console.log('· ' + a.join(' ')); return execFileSync(process.execPath, a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] }); };
const quote = (/** @type {string} */ s) => '\'' + s.replace(/'/g, '\\\'') + '\'';

const imp = (/** @type {string} */ p) => import(pathToFileURL(join(ROOT, p)).href);
const { OPENING_MOVES } = await imp('src/data/danger.js'), { TRAITS } = await imp('src/data/traits.js'), { GROUND_PACKS } = await imp('src/data/grounds/index.js');
const argv = process.argv.slice(2), ids = (argv[0] || '').split(',').filter((g) => g && !g.startsWith('--'));
if (argv[1] && !argv[1].startsWith('--')) { console.error('open-ground: put commas between the grounds, no spaces (' + ids.concat(argv[1]).join(',') + ')'); process.exit(2); }
if (!ids.length) die('usage: node tools/open-ground.mjs <ground>[,<ground>] [--from <NNNN>] [--pay <in.json>]', 2);
for (const g of ids) {
  if (!OPENINGS[g]) die(g + ' has no opening written (OPENINGS): it is open already, or its cache has no name yet');
  if (!existsSync(join(ROOT, 'src/data/grounds', g, 'pack.js'))) die(g + ' is not a pack');
  const mute = Object.keys(GROUND_PACKS.find((p) => p.id === g).monsters).filter((m) => !(OPENINGS[g].notes || {})[m]);
  if (mute.length) die(g + ' has no field note for ' + mute.join(', ') + ' (OPENINGS notes, three languages): the Book shows one a creature (tests/book-iron.mjs BK-8)');
}
/* the numbers: after every file that is not this opening's own (a second run finds the first run's and keeps them) */
const seqs = (/** @type {boolean} */ own) => readdirSync(MIG).filter((f) => (f.includes('-open-' + ids[0].replace(/_/g, '-') + '-') || ids.some((g) => f.endsWith('-pack-' + g + '.generated.sql'))) === own)
  .map(seqOfName).filter((n) => n !== null).sort((a, b) => a - b);
const free = Math.max(...seqs(false)) + 1, from = argv.includes('--from') ? Number(argv[argv.indexOf('--from') + 1]) : seqs(true)[0] || free;
if (!(from >= free)) die('--from ' + from + ' stands under a file already on this tree (' + (free - 1) + '): this opening refills whole lists, so its files come last. Use ' + free + ' or higher');
const slug = '-open-' + ids[0].replace(/_/g, '-') + '-', say = 'STAGED, NOT APPLIED (' + ids.join(' and ') + ' opened, tools/open-ground.mjs): the whole ';
const whose = ids.length > 1 ? 'their' : 'its', after = ' rows. Apply in number order, after the hr-accrue deploy that carries the opening. EDGE-ORDER: after. ' + ids.map(CLOSE_AGAIN).join(' ');
/** Point one whole-catalogue generator at a new file, write it, and give it its STAGED note. */
function whole(/** @type {string} */ tool, /** @type {string} */ to, /** @type {string} */ what) {
  /* a list that is its own file (supabase/current/lists): the migration carries the rows the opening moved (tools/changed-rows.mjs) */
  const list = (/const OUT_NAME = '\.\.\/current\/lists\/([a-z-]+)\.sql'/.exec(readFileSync(join(ROOT, tool), 'utf8')) || [])[1];
  if (list) {
    node(tool);
    console.log(node('tools/changed-rows.mjs', '--name', to, list).trim());
    if (existsSync(join(MIG, to)) && !existsSync(join(NOTES, to + '.json'))) registerNew(ROOT, to, say.replace('the whole ', 'the rows that moved in the ') + what + ' with ' + whose + after);
    return;
  }
  const names = /(const OUT_NAME = '|const OUT_FILE = '|const OUT = join\(ROOT, 'supabase', 'migrations', ')\d{4}-[^']+\.generated\.sql'/;
  if (!names.test(readFileSync(join(ROOT, tool), 'utf8'))) die(tool + ' names its file some other way');
  edit(tool, (s) => s.replace(names, '$1' + to + '\''));   // a second run finds its own name there and writes the file again
  node(tool);
  if (!existsSync(join(NOTES, to + '.json'))) registerNew(ROOT, to, say + what + ' with ' + whose + after);
}

/* the second run: the pay, measured on the tree the first run opened */
if (argv.includes('--pay')) {
  node('tools/balance-program/redesign/ground-pay.mjs', '--write', argv[argv.indexOf('--pay') + 1], '--grounds', ids.join(','));
  whole('tools/gen-gold-estimate.mjs', (from + ids.length + FILES.length) + slug + 'gold-estimate.generated.sql', 'gold estimate');
  process.exit(0);
}

/* 1  the caches and their words */
for (const g of ids) {
  const o = OPENINGS[g];
  edit('src/data/ground-caches.js', (s) => s.includes('\n  ' + g + ': C(') ? s : s.replace('\n  wickstead: C(', '\n  ' + g + ': C(' + o.en.map(quote).join(', ') + '),\n  wickstead: C('));
  for (const lang of ['pt-BR', 'pl-PL']) {
    edit('src/data/text/' + lang + '/data/catalogue-coherence.js', (s) => {
      if (s.includes(quote(o.en[0]) + ':')) return s;
      const at = '  ' + quote('Miller\'s Savings Jar') + ':';
      if (!s.includes(at)) die('the ' + lang + ' pack has no cache row to stand beside');
      return s.replace(at, o.en.map((en, i) => '  ' + quote(en) + ': ' + quote(o[lang][i]) + ',\n').join('') + at);
    });
    edit('src/data/text/' + lang + '/data/slayer-titles.js', (s) => s.replace(/\};\s*$/, () => o.titles.filter(([en]) => !s.includes(quote(en) + ':'))
      .map(([en, pt, pl]) => '  ' + quote(en) + ': ' + quote(lang === 'pt-BR' ? pt : pl) + ',\n').join('') + '};\n'));
  }
  for (const [i, dir] of ['', 'pt-BR/', 'pl-PL/'].entries()) edit('src/data/text/' + dir + 'fieldnotes.js', (s) => s.replace(/\}\);\s*$/, () => Object.entries(o.notes).filter(([m]) => !s.includes('  note_' + m + ':'))
    .map(([m, says]) => '  note_' + m + ': ' + quote(says[i]) + ',\n').join('') + '});\n'));
  /* the Hunts list as a Level 1 hero reads it (AW-25), in the order of the bands */
  const [low, high] = GROUND_PACKS.find((p) => p.id === g).hunt.band, line = (/** @type {string} */ id, /** @type {string} */ lv) => '          \'' + id + '::Levels ' + lv;
  edit('tests/alpha-windows-hunts.mjs', (s) => {
    if (s.includes(line(g, ''))) return s;
    const next = [...s.matchAll(/^          '[a-z_]+::Levels (\d+)/gm)].find((m) => Number(m[1]) > low);
    if (!next) die('tests/alpha-windows-hunts.mjs lists no ground above ' + g);
    return s.slice(0, next.index) + line(g, low + '–' + high) + ':far:Above Your Level:::Heroes: 1–4\',\n' + s.slice(next.index);
  });
}
node('tools/world-art/cache-pours-2026-12-23.mjs');
/* the new screens: its pin on the map and its Depth pictures (its Bestiary props are on the strip already, book-habitat.js) */
for (const g of ids) {
  const { chart, light, losesGold } = OPENINGS[g], hex = (/** @type {number} */ n) => '0x' + n.toString(16).padStart(6, '0');
  if (chart) edit('src/data/hunt-chart.js', (s) => {
    if (s.includes('{ hunt: ' + quote(g) + ',')) return s;
    const at = s.indexOf('region: ' + quote(chart[0]) + ','), end = s.indexOf('  ].map((p)', at);
    if (at < 0 || end < 0) die('src/data/hunt-chart.js has no region ' + chart[0]);
    return s.slice(0, end) + '    { hunt: ' + quote(g) + ', x: ' + chart[1] + ', y: ' + chart[2] + ', art: [' + chart[3].join(', ') + '] },\n' + s.slice(end);
  });
  if (light) edit('src/data/depth-scenes.js', (s) => (s.includes('\n  ' + g + ': ') ? s : s.replace(/(DEPTH_LIGHT = Object\.freeze\(\{\n(?: {2}.*\n)*)/, '$1  ' + g + ': Object.freeze([' + light.map(hex).join(', ') + ']),\n')));
  if (losesGold) edit('src/shell/hunt-list.js', (s) => (s.includes('\n  ' + g + ': [') || s.includes(', ' + g + ': [') ? s : s.replace(/(LOSES_GOLD_UNDER = Object\.freeze\(\{[^}]*\]) \}\);/, '$1,\n  ' + g + ': [' + losesGold.join(', ') + '] });')));
}
node('tools/make-depth-scenes.mjs');

/* 2  what it moves on open grounds, and the Traits it gets back */
for (const g of ids) {
  const moves = OPENING_MOVES[g];
  if (moves) {
    node('tools/new-ground.mjs', g, '--open');
    edit('src/data/danger.js', (s) => s.replace(new RegExp('\\n  ' + g + ': Object\\.freeze\\(\\{ [a-z_]+: Object\\.freeze\\(\\{[^\\n]*\\n'), '\n'));
    edit('tests/danger-band-pins.json', (s) => {
      const pins = JSON.parse(s);
      for (const [og, keys] of Object.entries(moves)) Object.assign(pins.grounds[og], keys, { hand: g + ' opened: ' + Object.keys(keys).map((k) => k + ' ' + pins.grounds[og][k] + ' -> ' + keys[k]).join(', ')
        + ' (src/data/danger.js OPENING_MOVES, written by the design that built the ground). The band stands as measured. Before it: ' + pins.grounds[og].hand });
      return JSON.stringify(pins, null, 1) + (s.endsWith('\n') ? '\n' : '');
    });
    node('tools/gen-drop-hours.mjs', '--write');   // a moved kill rate moves every chance written from hours on that ground (DF-1)
  }
  /* the last move made leaves the list empty, and the lever registry names no list that holds no number */
  if (/OPENING_MOVES = Object\.freeze\(\{\s*\}\)/.test(readFileSync(join(ROOT, 'src/data/danger.js'), 'utf8'))) edit('tools/balance-program/levers/world.mjs', (s) => s.replace(', home(DZ + \'#OPENING_MOVES\', \'keys\')', ''));
  edit('src/data/traits.js', (s) => s.replace(new RegExp('source: \'[a-z_]+\', movesTo: \'' + g + '\'', 'g'), 'source: \'' + g + '\''));
  const home = GROUND_PACKS.find((p) => p.id === g).hunt.name.replace(/^The (?=Ox)/, '');
  for (const t of Object.values(TRAITS)) if (t.movesTo === g) edit('docs/design/redesign/14-trait-candidates.md', (s) => s.replace(new RegExp('^(\\*\\*' + t.n + '\\. .*\\*\\* · ).*$', 'm'), '$1' + home));
}

/* the Very Rare pairs no one hero can use: banned the day either half's ground opens, since the other ground's own pool rolls the pair
   while it is still staged (tests/drop-formula.mjs DF-4 plays the staged pools too) */
{
  const WORDS = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'];
  const dead = Object.values(OPENINGS).flatMap((o) => o.deadPairs || []).filter((p) => p.split('+').some((id) => ids.includes(TRAITS[id].source)));
  for (const p of dead) if (edit('src/data/gear-steps.js', (s) => s.includes(quote(p)) ? s : s.replace(/(veryRareBanned: Object\.freeze\(\[\n(?: {4}.*\n)+)/, '$1    ' + quote(p) + ',\n'))) {
    edit('docs/design/redesign/12-targets.md', (s) => s.replace(new RegExp('\\*\\*(' + WORDS.join('|') + ') banned\\*\\* \\(`gear-steps'), (all, w) => all.replace(w, WORDS[WORDS.indexOf(w) + 1])));
  }
}

/* 3  the pack, then the whole catalogues */
for (const [i, g] of ids.entries()) {
  node('tools/pack.mjs', 'ship', g);
  const wrote = String(packSqlOf(g));   // a second run ships over the first run's file, whatever number is next
  const name = (from + i) + '-pack-' + g + '.generated.sql';
  if (wrote !== name) {
    renameSync(join(MIG, wrote), join(MIG, name)); renameSync(join(NOTES, wrote + '.json'), join(NOTES, name + '.json'));
    for (const p of ['supabase/migrations/' + name, 'supabase/migration-notes/' + name + '.json', 'src/data/grounds/' + g + '/pack.js']) edit(p, (s) => s.split(wrote).join(name));
  }
}
/* what the grounds and their Traits now give out has a source, so it leaves the list of things nobody can find (read in a fresh process: this one
   holds the tree as it was) */
const found = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', 'const m = await import(' + quote(pathToFileURL(join(ROOT, 'src/data/catalogue-coherence.js')).href)
  + '); console.log(JSON.stringify([...m.reachableSources().keys()]));'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }));
edit('src/data/catalogue-coherence.js', (s) => {
  const a = s.indexOf('  staged: Object.freeze(['), b = s.indexOf('...stagedJobGoods()', a);
  let part = s.slice(a, b); for (const id of found) part = part.replace(new RegExp('\'' + id + '\', ?'), '');
  return s.slice(0, a) + part.replace(/\n +(?=\n)/g, '') + s.slice(b);
});
node('tools/gen-gear.mjs');
for (const [i, [gen, file]] of FILES.entries()) whole('tools/gen-' + gen + '.mjs', (from + ids.length + i) + slug + file + '.generated.sql', file.replace(/-/g, ' '));

/* the store's price Level and the trade band of a ground stand in their files while it is closed: with no row a hunt there has no store depth */
for (const gen of ['store-prices', 'trades']) node('tools/gen-' + gen + '.mjs', '--check');

/* 4  what derives from an open ground */
for (const a of [['tests/lang-pack.mjs', '--write'], ['tests/module-preload.mjs', '--write'], ['tests/restore-census.mjs', '--write'], ['tools/balance-program/levers.mjs', '--write']]) node(...a);

console.log('open-ground: ' + ids.join(', ') + ' opened on this tree, ' + (ids.length + FILES.length) + ' files staged (' + from + ' to ' + (from + ids.length + FILES.length - 1) + '). Still owed:\n'
  + '  its pay        node tools/ground-rates.mjs --write --grounds ' + ids.join(',') + ' (what a kill pays, solved from played hunts), before its pay rows\n'
  + ids.filter((g) => OPENINGS[g].owes).map((g) => '  ' + g + ': ' + OPENINGS[g].owes + '\n').join('')
  + '  its pay rows   node tools/balance-program/redesign/ground-pay.mjs --measure <out.json> --grounds ' + ids.join(',') + ', then this again with --pay <out.json>\n'
  + '  the edge size  node tests/edge-bundle.mjs --raise "<why>"\n'
  + '  far under it   node tools/balance-program/redesign/far-gold-lines.mjs ' + ids.join(' ') + ', its rows into src/shell/hunt-list.js LOSES_GOLD_UNDER (qa11-words QW-GOLD)\n'
  + '  the Level pace tests/level-curve.mjs C1 goes red for a ground under Level 168: the careers are played again (its header, 2 to 3 h on 4 workers)\n'
  + '  the safety row docs/design/redesign/13-security-list.md\n'
  + '  the tests      node tools/guards-for.local.mjs --run');
