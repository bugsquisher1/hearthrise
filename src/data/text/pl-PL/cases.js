// src/data/text/pl-PL/cases.js — A NAME AS A POLISH SENTENCE WANTS IT. "Poluj {ground:w}" reads "Poluj w Piwnicy Młyna", "Idź {ground:do}" reads
// "Idź na Polanę Mchoświatła", "{ground:z}" reads "z Lodowni", "Wyzwij {boss:acc}" reads "Wyzwij Króla Szczurów", "Kup {item:acc}" reads "Kup
// Wilczą Skórę". The short word comes with the name, since the name decides it ("w Norach", "na Polanie"). tests/lang-pack.mjs fails on a
// hunting ground or a boss with no row here, and on a form nobody knows. A name that has none (a hero's) stands as it is. PURE ESM.
import { objectOf } from './plurals.js';

/* name: where a hero is | where a hero goes | where a thing comes from */
const PLACES = {
  'Havora': ['w Havorze', 'do Havory', 'z Havory'],
  'Piwnica Młyna': ['w Piwnicy Młyna', 'do Piwnicy Młyna', 'z Piwnicy Młyna'],
  'Skraj Cierni': ['na Skraju Cierni', 'na Skraj Cierni', 'ze Skraju Cierni'],
  'Nora Goblinów': ['w Norze Goblinów', 'do Nory Goblinów', 'z Nory Goblinów'],
  'Obóz na Grani': ['w Obozie na Grani', 'do Obozu na Grani', 'z Obozu na Grani'],
  'Kanały': ['w Kanałach', 'do Kanałów', 'z Kanałów'],
  'Gąszcz Meadowbrook': ['w Gąszczu Meadowbrook', 'do Gąszczu Meadowbrook', 'z Gąszczu Meadowbrook'],
  'Nory Miedzianego Łba': ['w Norach Miedzianego Łba', 'do Nor Miedzianego Łba', 'z Nor Miedzianego Łba'],
  'Polana Mchoświatła': ['na Polanie Mchoświatła', 'na Polanę Mchoświatła', 'z Polany Mchoświatła'],
  'Wickstead': ['w Wickstead', 'do Wickstead', 'z Wickstead'],
  'Popielne Ogrody': ['w Popielnych Ogrodach', 'do Popielnych Ogrodów', 'z Popielnych Ogrodów'],
  'Kamieniołom Dzwonny': ['w Kamieniołomie Dzwonnym', 'do Kamieniołomu Dzwonnego', 'z Kamieniołomu Dzwonnego'],
  'Zajazd Woźnicy': ['w Zajeździe Woźnicy', 'do Zajazdu Woźnicy', 'z Zajazdu Woźnicy'],
  'Zwęglony Las': ['w Zwęglonym Lesie', 'do Zwęglonego Lasu', 'ze Zwęglonego Lasu'],
  'Kobaltowe Sztolnie': ['w Kobaltowych Sztolniach', 'do Kobaltowych Sztolni', 'z Kobaltowych Sztolni'],
  'Szubieniczna Brama': ['przy Szubienicznej Bramie', 'do Szubienicznej Bramy', 'spod Szubienicznej Bramy'],
  'Głogowy Labirynt': ['w Głogowym Labiryncie', 'do Głogowego Labiryntu', 'z Głogowego Labiryntu'],
  'Huta Zielonego Ognia': ['w Hucie Zielonego Ognia', 'do Huty Zielonego Ognia', 'z Huty Zielonego Ognia'],
  'Bród Haska': ['przy Brodzie Haska', 'do Brodu Haska', 'z Brodu Haska'],
  'Poręba Hobba': ['na Porębie Hobba', 'na Porębę Hobba', 'z Poręby Hobba'],
  'Twierdza Krella': ['w Twierdzy Krella', 'do Twierdzy Krella', 'z Twierdzy Krella'],
  'Wapienniki': ['w Wapiennikach', 'do Wapienników', 'z Wapienników'],
  'Kurhany Kompanii': ['na Kurhanach Kompanii', 'na Kurhany Kompanii', 'z Kurhanów Kompanii'],
  'Wołowy Szlak': ['na Wołowym Szlaku', 'na Wołowy Szlak', 'z Wołowego Szlaku'],
  'Pole Stosów': ['na Polu Stosów', 'na Pole Stosów', 'z Pola Stosów'],
  'Mszar Sallowa': ['na Mszarze Sallowa', 'na Mszar Sallowa', 'z Mszaru Sallowa'],
  'Lodownia': ['w Lodowni', 'do Lodowni', 'z Lodowni'],
  'Warzelnia Soli': ['w Warzelni Soli', 'do Warzelni Soli', 'z Warzelni Soli'],
  'Grzęzawisko': ['na Grzęzawisku', 'na Grzęzawisko', 'z Grzęzawiska'],
  'Garbarnie': ['w Garbarniach', 'do Garbarni', 'z Garbarni'],
  'Młyński Staw': ['przy Młyńskim Stawie', 'do Młyńskiego Stawu', 'z Młyńskiego Stawu'],
  'Wielki Odpływ': ['w Wielkim Odpływie', 'do Wielkiego Odpływu', 'z Wielkiego Odpływu'],
  'Bezimienne Katakumby': ['w Bezimiennych Katakumbach', 'do Bezimiennych Katakumb', 'z Bezimiennych Katakumb'],
  'Gniazdo Wiwern': ['w Gnieździe Wiwern', 'do Gniazda Wiwern', 'z Gniazda Wiwern'],
  'Bezimienne Katakumby, Skrzydło Kości': ['w Bezimiennych Katakumbach, w Skrzydle Kości', 'do Bezimiennych Katakumb, do Skrzydła Kości', 'z Bezimiennych Katakumb, ze Skrzydła Kości'],
  'Bezimienne Katakumby, Zalane Skrzydło': ['w Bezimiennych Katakumbach, w Zalanym Skrzydle', 'do Bezimiennych Katakumb, do Zalanego Skrzydła', 'z Bezimiennych Katakumb, z Zalanego Skrzydła'],
  'Sala Króla Szczurów': ['w Sali Króla Szczurów', 'do Sali Króla Szczurów', 'z Sali Króla Szczurów'],
  'Sala Wodza Miedzianego Łba': ['w Sali Wodza Miedzianego Łba', 'do Sali Wodza Miedzianego Łba', 'z Sali Wodza Miedzianego Łba'],
  'Sala Krella': ['w Sali Krella', 'do Sali Krella', 'z Sali Krella'],
  'Plac Treningowy': ['na Placu Treningowym', 'na Plac Treningowy', 'z Placu Treningowego'],
  'Manekin Domowy': ['przy Manekinie Domowym', 'do Manekina Domowego', 'od Manekina Domowego'],
  'Płonąca Wieża': ['w Płonącej Wieży', 'do Płonącej Wieży', 'z Płonącej Wieży'],
};
const PLACE_FORMS = { w: 0, do: 1, z: 2 };
/* The short word alone, for a place with no row ("w: Nowe Łowisko" reads, "w Nowe Łowisko" does not). */
const LEADS = { w: 'tu: ', do: 'cel: ', z: 'łowisko: ' };
/* someone a hero calls out */
const PEOPLE = { 'Gryzoń': 'Gryzonia', 'Król Szczurów': 'Króla Szczurów', 'Wódz Miedziany Łeb': 'Wodza Miedzianego Łba', 'boss': 'bossa' };

/* a monster whose English reads alike for one and for many ("Fordsunk"), beside its count on Tamsin's board */
const MANY = { 'Topielec z Brodu': 'Topielce z Brodu' };

/* a rarity said of a seal ("pieczęć", feminine): "{rarity:f} pieczęć" */
const OF_A_SEAL = { 'Rzadki': 'Rzadka', 'Bardzo Rzadki': 'Bardzo Rzadka', 'Unikatowy': 'Unikatowa' };

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Whether `name` has its own row for `kase` (the test asks). */
export const bends = (name, kase) => own(kase === 'acc' ? PEOPLE : PLACES, name);
/** Every name with a row here (the test asks). */
export const NAMES = Object.freeze([...Object.keys(PLACES), ...Object.keys(PEOPLE)]);

/** `word` in the form `kase` asks for. Pure. */
export function bend(word, kase) {
  if (kase === 'many') return own(MANY, word) ? MANY[word] : word;
  if (kase === 'f') return own(OF_A_SEAL, word) ? OF_A_SEAL[word] : word;
  if (kase === 'acc') return own(PEOPLE, word) ? PEOPLE[word] : objectOf(word);
  if (own(PLACES, word)) return PLACES[word][PLACE_FORMS[kase]];
  return word ? LEADS[kase] + word : word;
}
