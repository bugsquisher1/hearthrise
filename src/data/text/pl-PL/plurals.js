// src/data/text/pl-PL/plurals.js — THE NAME OF MORE THAN ONE IN POLISH, AND THE NAME A VERB TAKES. An item is counted three ways ("1 Brązowa
// Sztabka", "3 Brązowe Sztabki", "5 Brązowych Sztabek"), so a count asks for the form its number takes; with no number, more than a few is meant to be
// read as a plain plural. After "Kup" or "Sprzedaj" one item stands in the accusative ("Brązową Sztabkę", "Surowego Homara").
//
//   manyName(name, n)   the item's name beside a count of n            objectOf(name)   one item's name as the thing a verb acts on
//
// The noun a name counts is looked up here (NOUNS); the adjectives before it, and those of TRAIL after it, follow it; the rest of the name
// ("z Dziczej Skóry", "Ziemi") never changes. tests/lang-pack.mjs fails on an item whose noun is missing. PURE ESM.
import { formFor } from '../../lang.js';

/* noun: 'plural after 2 to 4 | plural after 5'. A name already in the plural has itself first. */
const NOUNS = Object.fromEntries(`
Pogromca Pogromcy Pogromców;Potęga Potęgi Potęg;Brzuch Brzuchy Brzuchów;Oszczędność Oszczędności Oszczędności;Popielnik Popielniki Popielników;Torba Torby Toreb;Bilet Bilety Biletów;Gałązka Gałązki Gałązek;Owoc Owoce Owoców;Pióropusz Pióropusze Pióropuszy;Róg Rogi Rogów;Szalik Szaliki Szalików;Wianek Wianki Wianków
Amulet Amulety Amuletów;Baryłka Baryłki Baryłek;Beczka Beczki Beczek;Bełty Bełty Bełtów;Bicz Bicze Biczów;Błona Błony Błon;Bożek Bożki Bożków;Butla Butle Butli;Buty Buty Butów;Całun Całuny Całunów
Cegła Cegły Cegieł;Chityna Chityny Chityny;Chochla Chochle Chochli;Cydr Cydry Cydrów;Czapka Czapki Czapek;Demonozew Demonozewy Demonozewów;Deska Deski Desek
Dół Doły Dołów;Drąg Drągi Drągów;Drewno Drewna Drewna;Drut Druty Drutów;Drzazga Drzazgi Drzazg;Drzwi Drzwi Drzwi;Dusza Dusze Dusz;Dynia Dynie Dyń
Dłuto Dłuta Dłut;Dziennik Dzienniki Dzienników;Dzwon Dzwony Dzwonów;Elementarz Elementarze Elementarzy;Esencja Esencje Esencji;Fartuch Fartuchy Fartuchów;Filet Filety Filetów
Fragment Fragmenty Fragmentów;Galareta Galarety Galaret;Garnek Garnki Garnków;Gasidło Gasidła Gasideł;Głowica Głowice Głowic;Grabie Grabie Grabi;Groty Groty Grotów
Gruczoł Gruczoły Gruczołów;Gwizdek Gwizdki Gwizdków;Gwóźdź Gwoździe Gwoździ;Hak Haki Haków;Haki Haki Haków;Hełm Hełmy Hełmów;Herbata Herbaty Herbat;Homar Homary Homarów
Jaja Jaja Jaj;Jaspis Jaspisy Jaspisów;Jedzenie Jedzenie Jedzenia;Kadzielnica Kadzielnice Kadzielnic;Kaftan Kaftany Kaftanów;Kamień Kamienie Kamieni
Kapelusz Kapelusze Kapeluszy;Kaptur Kaptury Kapturów;Karb Karby Karbów;Karneol Karneole Karneoli;Karta Karty Kart;Karwasze Karwasze Karwaszy;Kasetka Kasetki Kasetek;Kastety Kastety Kastetów;Kępa Kępy Kęp;Kępka Kępki Kępek
Kieł Kły Kłów;Kij Kije Kijów;Kilof Kilofy Kilofów;Kirys Kirysy Kirysów;Klamra Klamry Klamer;Klejnot Klejnoty Klejnotów;Klin Kliny Klinów;Klucz Klucze Kluczy;Klucznik Kluczniki Kluczników
Kłoda Kłody Kłód;Kocioł Kotły Kotłów;Kociołek Kociołki Kociołków;Kodeks Kodeksy Kodeksów;Kolacja Kolacje Kolacji;Kolczuga Kolczugi Kolczug;Kolczyki Kolczyki Kolczyków
Kolia Kolie Kolii;Kołnierz Kołnierze Kołnierzy;Kora Kory Kor;Kordiał Kordiały Kordiałów;Korona Korony Koron;Korzeń Korzenie Korzeni;Kostur Kostury Kosturów
Kości Kości Kości;Kość Kości Kości;Kozik Koziki Kozików;Kosa Kosy Kos;Kosz Kosze Koszy;Kółko Kółka Kółek;Krata Kraty Krat;Krewetka Krewetki Krewetek;Księga Księgi Ksiąg;Kufer Kufry Kufrów;Kula Kule Kul;Kusza Kusze Kusz
Kwiat Kwiaty Kwiatów;Laska Laski Lasek;Latarnia Latarnie Latarni;Lejce Lejce Lejców;List Listy Listów;Lotka Lotki Lotek;Lotki Lotki Lotek;Łańcuch Łańcuchy Łańcuchów;Łój Łój Łoju;Łuk Łuki Łuków
Łupek Łupki Łupków;Łupina Łupiny Łupin;Łuska Łuski Łusek;Łyżka Łyżki Łyżek;Łyżkowidelec Łyżkowidelce Łyżkowidelców;Maczuga Maczugi Maczug;Magnetyt Magnetyty Magnetytów;Marchew Marchwie Marchwi;Medal Medale Medali
Motyka Motyki Motyk;Oszczep Oszczepy Oszczepów;Grymuar Grymuary Grymuarów;Miecz Miecze Mieczy;Ostrza Ostrza Ostrzy;Miecznik Mieczniki Mieczników;Mięso Mięsa Mięs;Mitenki Mitenki Mitenek;Młot Młoty Młotów;Moneta Monety Monet;Mroźnopłetw Mroźnopłetwy Mroźnopłetwów
Muł Muły Mułów;Nagolenice Nagolenice Nagolenic;Napierśnik Napierśniki Napierśników;Nasiono Nasiona Nasion;Naszyjnik Naszyjniki Naszyjników;Nić Nici Nici;Nit Nity Nitów
Nogawice Nogawice Nogawic;Nóż Noże Noży;Obręcz Obręcze Obręczy;Obroża Obroże Obroży;Ochrona Ochrony Ochron;Odłamek Odłamki Odłamków;Odznaka Odznaki Odznak;Ogon Ogony Ogonów
Ogony Ogony Ogonów;Pieczeń Pieczenie Pieczeni;Oko Oczy Oczu;Okruch Okruchy Okruchów;Okruchy Okruchy Okruchów;Okucie Okucia Okuć;Opończa Opończe Opończy;Osad Osady Osadów;Osełka Osełki Osełek;Ostroga Ostrogi Ostróg
Ostrze Ostrza Ostrzy;Oścień Ościenie Ościeni;Owijki Owijki Owijek;Pajęczyna Pajęczyny Pajęczyn;Pancerz Pancerze Pancerzy;Pancerzyk Pancerzyki Pancerzyków;Pantofle Pantofle Pantofli;Pas Pasy Pasów
Pawęż Pawęże Pawęży;Pazur Pazury Pazurów;Peleryna Peleryny Peleryn;Perła Perły Pereł;Pęd Pędy Pędów;Pensy Pensy Pensów;Pętla Pętle Pętli;Pieczęć Pieczęcie Pieczęci;Pierścień Pierścienie Pierścieni
Wysysanie Wysysania Wysysań;Pijawka Pijawki Pijawek;Piła Piły Pił;Pióro Pióra Piór;Placek Placki Placków;Plaster Plastry Plastrów;Płaszcz Płaszcze Płaszczy;Płyta Płyty Płyt;Pobijak Pobijaki Pobijaków
Podkowa Podkowy Podków;Pogrzebacz Pogrzebacze Pogrzebaczy;Pokrywa Pokrywy Pokryw;Pomidor Pomidory Pomidorów;Posoka Posoki Posok;Pstrąg Pstrągi Pstrągów;Pszenica Pszenice Pszenic
Puklerz Puklerze Puklerzy;Puszka Puszki Puszek;Pył Pyły Pyłów;Rdzeń Rdzenie Rdzeni;Rekin Rekiny Rekinów;Relikt Relikty Reliktów;Rękawice Rękawice Rękawic;Rękawiczki Rękawiczki Rękawiczek
Rogatka Rogatki Rogatek;Rylec Rylce Rylców;Różdżka Różdżki Różdżek;Rubin Rubiny Rubinów;Ruda Rudy Rud;Runa Runy Run;Runo Runa Run;Ryba Ryby Ryb;Rzep Rzepy Rzepów;Rzepa Rzepy Rzep;Sadzonka Sadzonki Sadzonek
Sandacz Sandacze Sandaczy;Siekiera Siekiery Siekier;Serce Serca Serc;Sęk Sęki Sęków;Siekacz Siekacze Siekaczy;Sierść Sierści Sierści;Skarby Skarby Skarbów;Skorupa Skorupy Skorup;Skorupka Skorupki Skorupek
Skóra Skóry Skór;Skrzynia Skrzynie Skrzyń;Skrzydło Skrzydła Skrzydeł;Słój Słoje Słojów;Sok Soki Soków;Sole Sole Soli;Sól Sole Soli;Spis Spisy Spisów;Spodnie Spodnie Spodni;Stal Stale Stali;Stek Steki Steków
Strzały Strzały Strzał;Strzała Strzały Strzał;Bełt Bełty Bełtów;Sygnet Sygnety Sygnetów;Szabla Szable Szabel;Szal Szale Szali;Szczur Szczury Szczurów;Szarfa Szarfy Szarf;Szata Szaty Szat;Szczecina Szczeciny Szczecin
Szczęka Szczęki Szczęk;Szczypce Szczypce Szczypiec;Szkło Szkła Szkieł;Sznur Sznury Sznurów;Szpila Szpile Szpil;Sztabka Sztabki Sztabek;Trzonek Trzonki Trzonków;Wędka Wędki Wędek;Sztandar Sztandary Sztandarów
Świeca Świece Świec;Tabard Tabardy Tabardów;Talizman Talizmany Talizmanów;Tarcza Tarcze Tarcz;Tasaki Tasaki Tasaków;Toporki Toporki Toporków;Totem Totemy Totemów;Trumna Trumny Trumien;Ucho Uszy Uszu;Urna Urny Urn
Wąs Wąsy Wąsów;Welon Welony Welonów;Wełnianka Wełnianki Wełnianek;Wędzidło Wędzidła Wędzideł;Węgiel Węgle Węgli;Węgle Węgle Węgli;Węzeł Węzły Węzłów;Wiązka Wiązki Wiązek
Wieniec Wieńce Wieńców;Wodery Wodery Woderów;Worek Worki Worków;Zapadnia Zapadnie Zapadni;Zaprawa Zaprawy Zapraw;Zatyczka Zatyczki Zatyczek;Zawias Zawiasy Zawiasów;Ząb Zęby Zębów
Ziarno Ziarna Ziaren;Ziele Zioła Ziół;Ziemniak Ziemniaki Ziemniaków;Złocenie Złocenia Złoceń;Złotokorzeń Złotokorzenie Złotokorzeni;Złotoskrzelik Złotoskrzeliki Złotoskrzelików
Znacznik Znaczniki Znaczników;Znak Znaki Znaków;Zwornik Zworniki Zworników;Żar Żar Żaru;Żarowoc Żarowoce Żarowoców;Żądło Żądła Żądeł;Żel Żele Żeli;Żeton Żetony Żetonów;Chwyt Chwyty Chwytów;Wzornik Wzorniki Wzorników;Pędzel Pędzle Pędzli`
  .trim().split(/[;\n]/).map((row) => { const [w, few, many] = row.split(' '); return [w, [few, many]]; }));

/* Adjectives that stand after their noun and follow it. */
const TRAIL = new Set(['Bojowy', 'Dębowa', 'Hartownicze', 'Jadowy', 'Karkowa', 'Księżycowa', 'Kuty', 'Okuta', 'Piknikowy', 'Podporowy', 'Przewozowy', 'Runiczna', 'Utkany', 'Wapienna', 'Ćwiczebna', 'Ćwiczebne', 'Ćwiczebny', 'Śluzowy',
  'Żołądkowy']);
/* A boss's adds beside their count (windows/boss-iron.js): people are counted in the genitive from two on. */
const FOES = { 'Szczur Ściekowy': ['Szczury Ściekowe', 'Szczurów Ściekowych'], 'Goblin Kopacz': ['Gobliny Kopacze', 'Goblinów Kopaczy'], 'Strażnik Grobów': ['Strażników Grobów', 'Strażników Grobów'] };
/* Counted as living things: the accusative is the genitive ("Homara"). */
const LIVING = { Homar: 'Homara', Pstrąg: 'Pstrąga', Rekin: 'Rekina', Miecznik: 'Miecznika', Sandacz: 'Sandacza', Mroźnopłetw: 'Mroźnopłetwa', Złotoskrzelik: 'Złotoskrzelika' };
/* The few singular nouns ending in -a are the ones a verb changes; a plural or a masculine stands as it is. */
const PLURAL_A = new Set(['Jaja']);

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/* where the counted noun stands in the name's words, or -1 */
const nounAt = (words) => words.findIndex((w) => own(NOUNS, w));

/** "Żelazna" → "Żelazne", "Surowy" → "Surowe", "Niedźwiedzi" → "Niedźwiedzie". */
const fewAdj = (w) => { const b = w.slice(0, -1); return /i$/.test(w) ? w + 'e' : /[ia]$/.test(b) || !/a$/.test(w) ? b + 'e' : /[kg]$/.test(b) ? b + 'ie' : b + 'e'; };
/** "Żelazna" → "Żelaznych", "Wielkie" → "Wielkich". */
const manyAdj = (w) => { if (/[yi]$/.test(w)) return w + 'ch'; const b = w.slice(0, -1); return /i$/.test(b) ? b + 'ch' : /[kg]$/.test(b) ? b + 'ich' : b + 'ych'; };

/** Whether the name's noun is known here (the test asks). */
export const counts = (name) => nounAt(String(name).split(' ')) >= 0;

/** The item's name beside a count of `n`; no number reads as a plain plural. Pure. */
export function manyName(name, n) {
  const words = String(name).split(' '), at = nounAt(words), foe = own(FOES, name);
  if (at < 0 && !foe) return name;
  const form = typeof n === 'number' ? formFor(Math.abs(n)) : 1;
  if (form === 0) return name;
  if (foe) return FOES[name][form - 1];
  const adj = form === 1 ? fewAdj : manyAdj;
  return words.map((w, i) => (i === at ? NOUNS[w][form - 1] : i < at || (i === at + 1 && TRAIL.has(w)) ? adj(w) : w)).join(' ');
}

/** One item's name as the thing a verb acts on. A counted name (already in its plural) comes back as it is. Pure. */
export function objectOf(name) {
  const words = String(name).split(' '), at = nounAt(words);
  if (at < 0) return name;
  const noun = words[at];
  if (own(LIVING, noun)) return words.map((w, i) => (i === at ? LIVING[noun] : i < at ? w.replace(/y$/, 'ego').replace(/i$/, 'iego') : w)).join(' ');
  if (!/a$/.test(noun) || PLURAL_A.has(noun) || /[ao]$/.test(noun) && NOUNS[noun][0] === noun) return name;
  return words.map((w, i) => (i === at ? w.slice(0, -1) + 'ę' : (i < at || (i === at + 1 && TRAIL.has(w))) && /a$/.test(w) ? w.slice(0, -1) + 'ą' : w)).join(' ');
}
