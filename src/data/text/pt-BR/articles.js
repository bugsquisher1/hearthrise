// src/data/text/pt-BR/articles.js — THE ARTICLE A PLACE TAKES IN PORTUGUESE, so "em {ground}" reads "no Porão do Moinho" and "em O Esgoto"
// "no Esgoto" (src/data/lang.js slotWord). A name that takes none ("Wickstead") is not here. tests/lang-pack.mjs: every hunting ground is, or is
// listed there as one that takes none, and every key is a name the pack writes. The monsters follow: "por {monster}" reads "pelo Rei dos Ratos".
export const ART = {
  'Porão do Moinho': 'o',
  'O Lago do Moinho': 'o',
  'O Grande Bueiro': 'o',
  'Beira do Espinheiro': 'a',
  'Toca dos Goblins': 'a',
  'Acampamento da Serra': 'o',
  'O Esgoto': 'o',
  'Matagal de Meadowbrook': 'o',
  'Tocas do Testa-de-Cobre': 'as',
  'Clareira do Musgo-luz': 'a',
  'Os Jardins das Cinzas': 'os',
  'Pedreira da Pedra-sino': 'a',
  'Pouso do Carroceiro': 'o',
  'Labirinto dos Espinheiros': 'o',
  'Fundição do Fogo Verde': 'a',
  'Vau do Hask': 'o',
  'Derrubada do Hobb': 'a',
  'Fortaleza do Krell': 'a',
  'Os Túmulos da Companhia': 'os',
  'A Estrada dos Bois': 'a',
  'O Campo das Piras': 'o',
  'A Casa do Gelo': 'a',
  'As Salinas': 'as',
  'O Lodaçal': 'o',
  'Catacumbas Sem Nome': 'as',
  'Poleiro dos Wyverns': 'o',
  'Mata Carbonizada': 'a',
  'Minas de Cobalto': 'as',
  'Portão da Forca': 'o',
  'Fornos de Cal': 'os',
  'Charco do Salgueiro': 'o',
  'Os Curtumes': 'os',
  'Catacumbas Sem Nome, Ala dos Ossos': 'as',
  'Catacumbas Sem Nome, Ala Inundada': 'as',
  'O Salão do Rei dos Ratos': 'o',
  'O Salão do Chefe Testa-de-Cobre': 'o',
  'Salão do Krell': 'o',
  'Pátio de Treino': 'o',
  'Boneco da Casa': 'o',
  'A Torre Ardente': 'a',
};

/* every monster's name, by the article it takes (the death card, the Hunt Report, System chat) */
const O = 'Rato|Besouro do Grão|O Roedor|Rato Gigante|Javali Selvagem|Filhote de Lobo|Goblin|Kobold|Aprendiz de Bruxa|Batedor de Carteiras|Esqueleto Frágil|Diabrete|Elemental do Fogo|'
  + 'Espantalho|Morcego Gigante|Enxame de Gafanhotos|Limo|Cervo|Lobo|Guinchador|Hobgoblin|Gnoll|Mago Sombrio|Esqueleto|Tumulário|Pesadelo|Elemental da Água|'
  + 'Elemental do Ar|Golem de Pedra|Lince|Carneiro Montês|Lobo Atroz|Goblin Brutamontes|Troll de Rocha|Bruxo|Desertor|Zumbi|Carniçal|Diabo de Fogo|'
  + 'Filhote de Serpe|Elemental da Terra|Golem de Barro|Enxame da Peste|Urso|Lobo Invernal|Goblin Senhor da Guerra|Troll da Montanha|Ogro|Minotauro|Adepto|'
  + 'Conjurador|Espectro|Cavaleiro do Túmulo|Morto Afogado|Demônio Chifrudo|Cão Infernal|Wyvern|Elemental do Gelo|Cavaleiro da Vigília|Enxame Carniceiro|'
  + 'Javali Gigante|Mamute|Capitão do Bando de Guerra|Gigante do Gelo|Ciclope|Arquimago|Astrólogo|Senhor dos Bandidos|Cavaleiro da Morte|'
  + 'Demônio Acorrentado|Draco|Elemental de Magma|Rastejador Sombrio|Urso Ancião|Rei dos Alces|Homem-árvore|Rei da Guerra|Necromante|Lich Ancião|Retornado|'
  + 'Ceifador|Vharek|Dragão Verde|Asa-cinza|Elemental da Tempestade|Colosso de Ferro|Parasita do Vazio|O Silêncio|O Apagado|Velho Presudo|'
  + 'Gnoll Senhor do Bando|O Rei do Túmulo|O Jarl do Gelo|Rato do Ralo|Morcego da Galeria|Kobold do Esgoto|Rei dos Ratos|Filhote de Lobo Cinzento|'
  + 'Lobo Cinzento|Lobo Pelo-de-sarça|Cinzento Atroz|Goblin Catador|Goblin Espreitador|Goblin Escavador|Hobgoblin Capataz|'
  + 'Chefe Testa-de-Cobre|Boneco de Treino|Corvo Carniceiro|Caçador Furtivo da Clareira|Goblin da Comporta|Rook, o Caçador Furtivo|Urso do Riacho|'
  + 'Rato do Celeiro|Javali do Pomar|Vira-casaca|Semeador das Cinzas|Carregador das Cinzas|Desertor da Faixa|Arqueiro Vira-casaca|Afogado do Poço|'
  + 'Sargento Brill|Troll Catador|Atirador de Ardósia|Troll do Estábulo|Troll Cervejeiro|O Estalajadeiro|Diabo de Fuligem|Carvoeiro Morto|Carvalho Queimado|'
  + 'Brasido|Kobold Escavador|Besouro de Cobalto|Chapéu-azul|Kobold do Lampião|Rastejador do Veio|Capataz Nibb|Ladrão de Corpos|Corvo do Patíbulo|'
  + 'Ressurreicionista|Boi do Coveiro|Carrasco Crale|Piqueiro da Faixa|Afogado do Vau|Tumulário do Registro|Porta-estandarte|Ogro Lenhador|'
  + 'Pinheiro de Piche|Javali do Acampamento|Ogro Arremessador|Hobb|Lavrador|Vigia do Hask|Guarda do Túmulo|Sacerdote da Pira|Guardião do Portão|'
  + 'Lorde Krell|Capitão Hask|Queimador de Cal|Tumulário de Cal Viva|Golem de Giz|O Mestre-forneiro|Piqueiro do Túmulo|Tumulário das Pedras|'
  + 'Carroceiro Morto|Mensageiro da Brasa|Boi de Canga|Boiadeiro|Mestre das Carroças|Piqueiro Carbonizado|Foguista|Lobo das Cinzas|Espectro da Pira|'
  + 'Preboste|Diabrete de Turfa|Soldado do Brejo|Fogo-fátuo|Brutamontes de Turfa|Velho Salgueiro|Bloco de Gelo|Cortador de Gelo|Espírito do Granizo|'
  + 'Piqueiro Congelado|Coldwell|Espírito da Salmoura|Fogo da Salina|Salineiro|Ancel|Piqueiro Esverdeado|Barqueiro|Catador de Lama|Sargento da Bandeira|'
  + 'Descarnador do Curtume|Rato do Tanque|Fundeiro do Curtume|Touro do Pátio|Indigente Amortalhado|Carroceiro da Noite|Guardião Dunn|Wyvern Filhote|'
  + 'Wyvern da Escarpa|Wyvern Macho|Wyvern do Penhasco|Costas-de-musgo|'
  + 'Goblin Carvoeiro|Fundidor Vira-casaca|Cadinho|Visitante Perdido|Espinheiro Vivo|Touro de Buxo|Sir Teixo';
const A = 'Aranha do Porão|Gosma|Vespa da Colmeia|Mandrágora|Salamandra|Aranha Venenosa|Centopeia|Trepadeira do Brejo|Aranha Gigante|Planta Carnívora|Serpe da Caverna|'
  + 'Partícula do Vazio|Pantera Noturna|Dríade|Banshee do Túmulo|Fúria|Gárgula|Casca Estelar|Mãe da Ninhada|Mandíbula de Pedra|Noiva Vampira|Draconia|'
  + 'Brasa Anciã|A Bruxa do Brejo|Gosma do Fosso|Aranha da Cisterna|Trepadeira Andante|Vespa do Estábulo|Aranha do Estábulo|Sarça das Cinzas|'
  + 'Cuspideira de Sementes|Irmã Marl|Gralha da Pedreira|Fumarada|Fagulha do Forno|Bruxa do Musgo|Gaivota da Salina|Mãe Brannock|Sanguessuga da Cripta|'
  + 'Parede de Ossos|Wyvern Chocadeira|Velha Presa-Cinza|Cria da Escória|A Velha Fornalha|Rosa-mosqueta';
for (const n of O.split('|')) ART[n] = 'o';
for (const n of A.split('|')) ART[n] = 'a';
