# Política de Privacidade — Hearthrise

**Última atualização:** 24 de dezembro de 2026

**Em vigor:** desde 4 de novembro de 2026, para o teste aberto de Hearthrise na web. Uma nova data entra aqui quando o lançamento na Steam abrir.

> **Tradução:** Esta página é uma tradução da versão em inglês, feita para facilitar a leitura. Se houver diferença entre as duas, vale a versão em inglês.

> **Rascunho:** Esta página descreve o que Hearthrise faz hoje, em palavras simples. Ela foi escrita pelo desenvolvedor e não foi revisada por um advogado. Um advogado deve ler esta página antes do Acesso Antecipado na Steam.

<!-- The English page is legal/PRIVACY_POLICY.md and its notes to the owner and the lawyer stand there. tests/lang-pack.mjs LP-11 holds the two pages to the same sections, bullets, links, dates and numbers: change both. -->

## Em resumo

* Hearthrise só funciona online. Seus personagens, itens e ouro ficam nos nossos servidores, não no seu aparelho.
* Você entra com um endereço de e-mail e uma senha.
* Enquanto você joga, coletamos dados de uso do jogo. Se você ligar em Ajustes, também coletamos uma gravação da tela do jogo. **A gravação vem desligada por padrão.** O texto digitado e o chat ficam ocultos nela.
* Seus personagens e seu progresso serão apagados antes do Acesso Antecipado na Steam e podem ser apagados entre as fases de teste. Não jogue esperando que o progresso dure.
* Não vendemos suas informações. O jogo não mostra anúncios e não carrega nenhum código de publicidade.

## 1. Quem somos

Hearthrise está em teste aberto, feito e mantido pelo seu desenvolvedor ("nós"). Vamos informar nesta página a pessoa ou empresa responsável, com endereço postal, antes do Acesso Antecipado na Steam.

Dúvidas sobre privacidade: mande uma mensagem a um moderador no [nosso servidor do Discord](https://discord.gg/NH44eMUYDK).

Se você está no Espaço Econômico Europeu, nós somos o controlador dos dados descritos aqui. Não nomeamos um representante na UE. Se você preferir falar com um, mande uma mensagem a um moderador e encaminharemos seu pedido ao lugar certo.

## 2. O que coletamos e por quê

**Sua conta.** Quando você cria uma conta, recebemos seu endereço de e-mail e sua senha. A senha é tratada pelo nosso serviço de login, o Supabase, que guarda apenas uma forma embaralhada dela (um hash). Damos à sua conta um ID aleatório. Seu e-mail é usado para você entrar, para enviar as mensagens de confirmação e de redefinição de senha que você pede e para mostrar em qual conta você entrou na tela de personagens. Outros jogadores nunca veem seu e-mail. As mensagens são enviadas pelo Resend, um serviço de e-mail, então o Resend trata seu endereço de e-mail e essas mensagens. Para manter você conectado, seu navegador guarda uma sessão de login no seu aparelho, junto com algumas pequenas anotações, como quais heróis estavam abertos naquela aba. Sair da conta remove tudo isso. O jogo não usa cookies.

**Seu jogo.** O servidor guarda seus personagens e tudo o que eles têm e fizeram: nomes, níveis, habilidades, itens, ouro, equipamento, casas e fazendas, caçadas, seu histórico de caçadas (cada personagem mantém mais ou menos as últimas 20 caçadas) e seus ajustes de tela (como o tamanho das janelas e o lugar dos painéis). Ele também guarda seus amigos e pedidos de amizade, os jogadores que você bloqueou, suas mensagens de chat e sussurros, seus anúncios e vendas no Mercado e um registro de cada movimento de ouro e itens, que mantemos para pegar trapaças e corrigir erros. O servidor decide o que acontece no jogo, inclusive enquanto você está ausente. Seu navegador guarda só suas preferências e o que está na tela.

**O que outros jogadores podem ver.** O nome, o título, o nível, o traje, o equipamento em uso (com os Traços e a Têmpera), a vida e a mana máximas e os níveis das habilidades de combate do seu personagem (quando alguém inspeciona você), onde seu personagem está no mundo compartilhado, se você está online (seus amigos), as mensagens de chat que você publica e sua posição nas classificações. Os sussurros vão só para o jogador a quem você envia, mas ficam guardados onde nossa equipe tem acesso técnico a eles, e podemos ler sussurros para investigar abuso ou trapaça.

**O que o nosso bot do Discord mostra.** Nada com o nome de um personagem, até você ligar **Mostrar no Discord** nas Configurações, em Chat e Social. Com a opção ligada, o bot do nosso servidor do Discord pode mostrar a qualquer pessoa de lá o nome, o título, o nível, a função, as habilidades, o traje, o equipamento em uso, a caçada mais profunda e a posição nas classificações do seu personagem. Ele também publica grandes momentos com o nome do personagem: achados muito raros e onde caíram, chefes mortos, recordes de profundidade e marcos de nível. Ele nunca mostra seu e-mail nem o ID da sua conta. Você pode desligar quando quiser. Uma mensagem já publicada continua no Discord.

**Vincular sua conta do Discord.** É opcional. Se você vincular uma, guardamos o ID dela no Discord junto com a sua conta e o usamos só para dar a você cargos no nosso servidor. Os cargos mostram o que seus personagens fizeram: o nível alcançado, chefes derrotados, uma Assinatura encontrada ou um recorde. Qualquer pessoa do servidor pode vê-los, mesmo com **Mostrar no Discord** desligado. Os outros jogadores não veem o vínculo no jogo. Desvincule no mesmo lugar ou com /unlink no Discord.

**Seu endereço de rede, em forma embaralhada.** Hearthrise limita quantos heróis podem jogar ao mesmo tempo, por conta e por rede. Para contar isso, o servidor guarda um hash SHA-256 com sal do seu endereço IP (do prefixo da rede, no caso de IPv6), nunca o endereço em si. Um valor é guardado para a sua conta e um para cada herói, e um novo substitui o antigo quando você se conecta de outro lugar. O mesmo valor serve para deixar trocas entre duas contas da mesma rede fora do histórico de preços do Mercado. Antes de você entrar, o servidor também usa uma forma embaralhada do seu endereço de rede, por pouco tempo, para frear abuso automatizado.

**Tentativas de cadastro.** Quando alguém cria uma conta, o servidor registra a tentativa para impedir cadastros em massa: a hora, se deu certo, o código de convite, se houve um, a parte do endereço de e-mail depois do @ e o mesmo tipo de hash com sal do endereço de rede, nunca o endereço em si. Esses registros são apagados depois de 90 dias.

**De onde você veio e se você voltou.** Quando você cria uma conta, seu navegador informa ao servidor que tipo de site trouxe você, em uma palavra de uma lista curta (como Reddit, Discord ou Steam), ou nada, se não souber. O jogo não envia a página de onde você veio nem o que você pesquisou, e não guarda nada disso no seu dispositivo. A palavra fica com a sua conta. Nos seus primeiros 31 dias, o servidor também anota em quais desses dias você abriu o jogo. Depois disso, ele soma você a uma contagem semanal e apaga a anotação. As contagens não identificam ninguém. Não enviamos nada disso a serviços de análise ou de publicidade. A palavra faz parte do endereço quando a página do jogo abre, então o GitHub Pages, que entrega nossos arquivos, a vê ali. Sua palavra e seus dias estão em Baixar meus dados. Para deixar a palavra de fora, adicione ?noanalytics=1 ao endereço do jogo antes de se cadastrar.

**Relatos de problemas.** Se você clicar em "Relatar um problema", recebemos o que você escreve, a versão do jogo, o que precisamos para achar o problema (seu aparelho e o tamanho da tela, as janelas abertas, o espaço e o nome do seu personagem, a caçada dele e o estado do jogo), os erros mais recentes e, se você deixar marcada a opção "Incluir uma imagem da tela do jogo", uma imagem da tela do jogo. O relato é salvo no nosso banco de dados e publicado em um canal do nosso servidor do Discord que nossa equipe lê. A imagem é publicada no Discord junto com o relato e não é salva no nosso banco de dados.

**Erros e travamentos (Sentry).** Quando o jogo encontra um erro, ou a página trava por vários segundos, nosso serviço de erros, o Sentry, recebe a mensagem de erro, em que parte do código ele aconteceu, a versão do jogo, seu navegador e tipo de aparelho e o ID da sua conta. Ele não recebe seu endereço de e-mail. O endereço da página é enviado sem nada do que vem depois de um "?" ou "#". Em um travamento, ele também recebe o que o jogo estava fazendo, como o ID da sua caçada aberta.

**Dados de uso do jogo (PostHog).** Nosso serviço de análise, o PostHog, recebe eventos com nome ligados ao ID da sua conta (não ao seu e-mail) e à versão do jogo: quando uma caçada começa e termina (em qual área, quantos no grupo, quanto tempo, por que terminou), quando você sai de uma caçada, cria um herói ou compra um espaço de herói, marcos (sua primeira visita à cidade, primeira caçada, primeira venda, primeira peça de equipamento equipada, passos do tutorial, níveis alcançados e quantos minutos você ficou ausente antes de voltar) e tempos técnicos (quanto o jogo demorou para carregar e telas lentas ou travadas). Ele também recebe "cliques de raiva" e "cliques mortos": muitos cliques rápidos, ou um clique que não fez nada. Eles são descritos pelo tipo e pelos nomes de estilo do botão, nunca pelas palavras dele. Nada é enviado das telas de login, e cliques comuns não são enviados. O PostHog está configurado para não guardar nada no seu aparelho.

## 3. Gravações de sessão

Esta é a única coisa que coletamos que muita gente não esperaria, então aqui vai com todas as letras.

**O que é.** Enquanto a opção está ligada e a tela do jogo aparece, o gravador do PostHog faz uma gravação que pode ser reproduzida como um vídeo: o que é desenhado na sua tela, por onde seu mouse passa e o que você clica e rola. Assistimos às gravações para descobrir por que algo quebrou ou onde os jogadores ficam presos.

**Quando grava.** Só na tela do jogo. Nunca nas telas de entrar, criar conta, redefinir senha, aviso de fechado ou personagens (a tela de personagens mostra seu endereço de e-mail). A gravação começa quando seus personagens carregam e para quando você deixa a tela do jogo ou sai da conta.

**O que fica oculto.** Tudo o que você digita em uma caixa é trocado por asteriscos na gravação, inclusive o nome do seu herói, as buscas e o formulário de relato de problemas. O texto da janela de chat, com o chat público, o chat do grupo e os sussurros, também fica oculto.

**O que não fica oculto.** Todo o resto da tela do jogo: o nome e o nível do seu herói, seus itens e ouro, as janelas que você abre e os nomes de outros jogadores onde o jogo os mostra, como no seu grupo, na sua lista de amigos, no Mercado e nas classificações.

**O que não inclui.** Nenhum som, nenhuma câmera, nenhum microfone. O jogo não pede acesso a eles no seu aparelho.

**Para onde vai e por quanto tempo.** Para o PostHog, nos Estados Unidos, ligada ao ID da sua conta. Configuramos o PostHog para apagar as gravações depois de 30 dias.

**Vem desligada por padrão.** Você não é gravado, a menos que ligue. Para ligar, abra Ajustes (pressione Escape), busque **Compartilhar Gravações da Sessão** e ative a opção. Desligue no mesmo lugar. A gravação para na hora, e nada mais é gravado depois disso. A escolha é salva com seus personagens, então vale também nos seus outros aparelhos. As gravações já feitas são apagadas no prazo acima, ou antes, se você pedir.

**Como desligar todos os dados de uso e relatos de erro em uma visita.** Adicione ?noanalytics=1 ao final do endereço do jogo na web, por exemplo https://hearthrise.net/play.html?noanalytics=1. Nessa visita, nada é enviado ao PostHog nem ao Sentry. Você precisa fazer isso cada vez que abrir o jogo.

## 4. Como usamos

* Para manter o jogo funcionando, guardar seu progresso e decidir o que seus heróis fizeram enquanto você estava ausente.
* Para limitar trapaças, abusos e o número de heróis jogando ao mesmo tempo, e para corrigir erros.
* Para encontrar e corrigir bugs e telas lentas ou travadas, e para ver onde jogadores novos ficam presos.
* Para responder quando você fala com a gente.
* Para cumprir a lei e fazer valer nossos Termos de Serviço.

Não vendemos suas informações, não montamos perfis de publicidade e não usamos suas informações para mostrar anúncios.

## 5. Quem mais trata suas informações

Estes serviços trabalham para nós. Supabase, PostHog, Sentry e GitHub Pages veem seu endereço IP, como qualquer site a que seu navegador se conecta. As fontes do jogo vêm dos nossos próprios arquivos, então nenhum serviço de fontes vê você.

* **Supabase** cuida do nosso banco de dados, do nosso login e da nossa conexão ao vivo com o jogo. Tudo da seção 2 que é sobre sua conta e seu jogo fica lá.
* **Resend** envia os e-mails de confirmação e de redefinição de senha.
* **PostHog** (Estados Unidos) recebe os eventos de uso e as gravações de sessão.
* **Sentry** (Estados Unidos) recebe os relatos de erro.
* **GitHub Pages** entrega os arquivos do jogo ao seu navegador.
* **Discord** recebe os relatos de problemas (em um canal da nossa equipe). Nosso servidor da comunidade também fica no Discord, sob as políticas do próprio Discord. Nosso bot mostra lá os personagens e os grandes momentos de quem ligou essa opção (seção 2) e dá cargos às contas vinculadas.

Podemos compartilhar informações se a lei exigir, ou para proteger a segurança dos jogadores ou do público.

## 6. Onde as informações são tratadas

Nossos fornecedores podem tratar informações nos Estados Unidos e em outros países. Onde a lei exige, usamos cláusulas contratuais padrão ou proteções equivalentes para as transferências.

## 7. Por quanto tempo guardamos

* **Sua conta e seus personagens:** até a conta ser excluída, ou até uma limpeza (seção 8).
* **Mensagens do chat público e do grupo:** apagadas depois de 60 dias.
* **Sussurros:** apagados depois de 30 dias.
* **Histórico de caçadas:** cada personagem mantém mais ou menos as últimas 20 caçadas.
* **O registro de dinheiro** (cada movimento de ouro e itens): as linhas detalhadas são guardadas por 90 dias. Depois disso, elas viram totais mensais de cada herói, que guardamos pelo tempo necessário para o jogo.
* **Um registro dos pedidos que o servidor recusou:** 180 dias.
* **Relatos de problemas:** pelo tempo necessário para corrigir o problema.
* **Gravações de sessão:** apagadas depois de 30 dias.
* **Vínculo com o Discord:** até você desvincular ou apagar a conta. Se o bot ainda tiver cargos para retirar, o ID do Discord fica guardado até isso ser feito, por no máximo 30 dias.
* **Relatos de erro e eventos de uso:** guardados pelo Sentry e pelo PostHog dentro dos limites que definimos com eles.
* **Seu endereço de rede em forma embaralhada:** enquanto sua conta existir.
* **Tentativas de cadastro:** 90 dias.
* **A palavra de onde você veio:** enquanto a sua conta existir. **Os dias em que você abriu o jogo:** seus primeiros 31 dias. As contagens semanais, que não identificam ninguém, são mantidas.
* **Registros mantidos depois que uma conta é excluída:** veja a seção 9. Eles não levam nome, e-mail nem ID de conta.
* **E-mails que você nos envia:** pelo tempo necessário para responder.

## 8. Limpezas: seu progresso será apagado

Hearthrise está em teste. Seus personagens, e tudo o que eles têm e fizeram, podem ser apagados a qualquer momento durante os testes e **serão apagados antes de Hearthrise abrir no Acesso Antecipado da Steam**. Quando acontece uma limpeza, o progresso guardado desses personagens é apagado e todos começam de novo. Avisaremos antes no nosso servidor do Discord quando pudermos. Não jogue esperando que dure o que você conquistar, e não gaste dinheiro de verdade com nada por causa disso. O jogo não tem compras com dinheiro real hoje.

## 9. Suas escolhas e seus direitos

Dependendo de onde você mora, você pode ter o direito de:

* **Ver** as informações que temos sobre você.
* **Corrigir** essas informações.
* **Excluir** essas informações.
* **Receber uma cópia** delas em um formato de arquivo comum.
* **Se opor** a alguns usos, ou pedir que os limitemos.
* **Retirar o consentimento** para algo com que você concordou, como as gravações de sessão (use o botão da seção 3).
* **Reclamar** à autoridade de proteção de dados do seu país.

**Para pedir qualquer uma dessas coisas,** mande uma mensagem a um moderador no Discord. Podemos pedir que você prove que a conta é sua. Respondemos em até 30 dias.

**Como receber uma cópia dos seus dados.** Em Ajustes, em Conta, clique em **Baixar meus dados**. Você recebe um arquivo com o que o jogo guarda sobre sua conta e seus heróis. As informações privadas de outros jogadores ficam de fora, como os sussurros que eles enviaram a você e qualquer coisa dita sobre você em uma denúncia, e também as nossas verificações internas de segurança. Históricos muito longos são cortados e mantêm só os registros mais recentes, e o arquivo diz quais foram cortados. Você pode baixar até 3 vezes por dia.

**Como excluir sua conta.** Em Ajustes, em Conta, clique em **Excluir conta**, digite DELETE e informe sua senha. Antes, traga todos os heróis de volta da caçada: o pedido é recusado enquanto um herói ainda estiver caçando. Sua conta então para de jogar na hora: seus heróis saem dos grupos assim que voltam, e seus anúncios do Mercado voltam para você. Ninguém mais perde nada: um grupo em que você estava continua, e um clã que você liderava passa para o próximo membro. Você tem então 7 dias para mudar de ideia. Entre e clique em **Manter minha conta**, e tudo fica como você deixou. Depois de 7 dias, a conta é excluída de vez. Quando os 7 dias passam e a exclusão começa, não é mais possível manter a conta. Isso remove seu login, endereço de e-mail, heróis, itens, ouro, Coroas não gastas, casa, fazenda, amigos, sussurros, as mensagens de chat que você escreveu e seus ajustes. Coroas não gastas não são reembolsadas.

Alguns registros ficam, sem seu nome, seu e-mail e o ID da sua conta, trocados por um número aleatório que não leva a ninguém:

* **O registro de dinheiro** e os totais mensais dele, porque é com eles que pegamos trapaças e corrigimos erros. As linhas detalhadas são apagadas no prazo de 90 dias da seção 7.
* **As vendas do Mercado**, porque o registro do outro jogador sobre o que comprou ou vendeu precisa continuar verdadeiro. Elas são apagadas depois de 180 dias.
* **As compras e os gastos de Coroas**, porque são registros de compras com dinheiro real.
* **As aberturas de baús e a reputação com as facções do jogo**, que alimentam as verificações de equilíbrio do próprio jogo.
* **Os registros de clã** de que o clã ainda precisa, como votações e obras que você iniciou e retiradas do tesouro que você fez.
* **Os registros de moderação** sobre sua conta, sem o motivo escrito pelo moderador.
* **As tentativas de cadastro**, até serem apagadas aos 90 dias.
* **Os relatos de problemas** que você enviou ficam, mas deixam de estar ligados à sua conta.

**Se sua conta foi banida,** você ainda pode excluí-la, mas um hash com sal do seu endereço de e-mail é mantido para que o mesmo endereço seja banido de novo se fizer um cadastro. Se você trocou de endereço de e-mail durante os 7 dias, os dois endereços são mantidos assim. Nada é mantido se você ficar com a conta ou se o banimento for retirado antes da exclusão. O hash não é o endereço e não pode ser transformado de volta nele.

Se você pedir, também apagamos as gravações de sessão que acharmos com o ID da sua conta.

Duas coisas não são removidas pela exclusão em si. O ID da sua conta pode continuar dentro dos registros de outros jogadores, como uma troca no registro de dinheiro deles, até esses registros serem apagados no prazo deles. Uma foto de perfil enviada durante o início do teste não é apagada com a conta. Peça a um moderador e nós apagamos.

Residentes da Califórnia: não vendemos nem compartilhamos suas informações pessoais, no sentido que a lei da Califórnia dá a esses termos.

## 10. Crianças

Hearthrise não é feito para crianças menores de 13 anos (ou menores de 16 onde a lei define essa idade). Não coletamos informações de crianças de propósito. Se você é pai, mãe ou responsável e acha que seu filho ou sua filha nos deu informações, fale com a gente e nós apagaremos tudo.

## 11. Segurança

O jogo e os servidores dele conversam por conexões criptografadas (HTTPS e WebSockets seguros). Cada conta só consegue ler os próprios dados. As decisões importantes do jogo, como o que uma caçada rendeu, são tomadas nos nossos servidores, não no seu navegador. Nenhum sistema é perfeitamente seguro. Se você acha que sua conta foi invadida, fale com a gente imediatamente.

## 12. Mudanças nesta política

Quando esta política mudar de um jeito que importa, vamos publicar a mudança no nosso servidor do Discord e atualizar a data no topo desta página. Quando pudermos, faremos isso pelo menos 14 dias antes de a mudança valer.

## 13. Contato

* **Dúvidas e pedidos sobre privacidade:** mande uma mensagem a um moderador no Discord.
* **Nosso servidor do Discord:** [https://discord.gg/NH44eMUYDK](https://discord.gg/NH44eMUYDK)
