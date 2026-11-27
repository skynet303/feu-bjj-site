/*
 * Técnica -> exercícios que a preparam (curado à mão, revisto contra o texto de cada vídeo e o
 * texto original de cada exercício). Cada ligação: [id do exercício, força, porquê].
 *   'direct'  o exercício é um passo da técnica (o mesmo gesto, dito no texto da técnica ou do exercício)
 *   'part'    o exercício treina uma parte concreta da técnica - o "porquê" diz qual
 * Sem ligação forçada: pegadas, pressão e finalizações sem gesto a solo ficam sem exercícios
 * (a ficha diz que se treinam com parceiro). Ids: js/data/exercises.js; slugs:
 * scripts/import_techniques.py. scripts/verify_plan.cjs confirma ids, forças e textos.
 */
window.BJJ = window.BJJ || {};

window.BJJ.techniqueLinks = {
  // ------------------------------------------------------------------ guarda fechada
  'chave-de-braco-guarda': [
    ['rock-and-kick', 'direct', '"Sobe a guarda e fecha as pernas bem alto, por cima do ombro dele": é este o gesto, e o exercício existe para preparar a chave de braço'],
    ['180-rock', 'part', '"Roda a anca para o lado do braço preso": o exercício treina mudar o ângulo da anca deitado de costas'],
  ],
  'triangulo-guarda': [
    ['triangle-choke', 'direct', '"Tranca a canela atrás do joelho": o mesmo encaixe do exercício, pé atrás do joelho na descida'],
    ['180-triangle-choke', 'direct', '"Roda a anca para o lado para mudar o ângulo": a rotação do exercício imita esse ângulo de finalização'],
    ['double-triangle-choke', 'part', 'Encaixar o triângulo depressa e com coordenação, dos dois lados'],
    ['rock-and-kick', 'part', 'Levar as pernas ao alto para montar o triângulo; o exercício prepara-o explicitamente'],
  ],
  'kimura-guarda': [
    ['shrimping-right', 'part', '"Depois foge a anca, volta a fechar a guarda": é a fuga de anca do exercício'],
  ],
  'estrangulamento-lapela-guarda': [
    ['shrimping-one-foot', 'part', '"Põe o pé na anca dele e sai com a cabeça para o lado contrário": empurrar com um pé para ganhar ângulo, como na fuga de anca com um pé'],
  ],
  omoplata: [
    ['shrimping-left', 'direct', '"Estica as pernas, fazendo duas ou três fugas de anca" para o deitar: são as fugas de anca do exercício'],
    ['rocking-s-sit', 'direct', 'O Sentar em S imita a posição da omoplata - a mesma em que te sentas para finalizar'],
    ['rock-and-kick', 'part', 'Levar as pernas ao alto para entrar na omoplata; o exercício prepara-a explicitamente'],
  ],
  'abrir-passar-guarda-fechada': [
    ['donkey-kick', 'part', '"Quando ele abrir o cadeado dos pés, salta por cima da perna dele e passa": o exercício simula esse salto por cima da guarda'],
  ],
  'raspagem-pendulo': [
    ['180-rock', 'part', '"Faz uma barrigada para o lado contrário": rodar a anca deitado de costas para mudar o ângulo, como no exercício'],
    ['rock-and-kick', 'part', '"Usa a outra perna como pêndulo": balançar a perna para cima com embalo e tirar a anca do chão é o motor do exercício'],
  ],
  'raspagem-tesoura': [
    ['shrimping-left', 'direct', '"Abre a guarda, foge a anca para o lado e mete a canela atravessada": essa fuga de anca é o exercício'],
  ],
  // ------------------------------------------------------------------ montada
  'chave-de-braco-montada': [
    ['seated-break-fall', 'part', '"Ao sentar ... finaliza levantando a anca": sentar e deitar para trás com controlo e queixo ao peito'],
  ],
  'estrangulamento-cruzado-montada': [],
  'ezequiel-montada': [],
  katagatame: [
    ['the-sprawl', 'part', '"Empurra o chão com os pés" e mantém a anca baixa para fechar o espaço: o gesto de estender as pernas para trás do sprawl'],
  ],
  'saida-montada-upa': [
    ['one-legged-bridge-left', 'direct', '"Ponte forte na diagonal, por cima do teu ombro": o exercício é essa ponte para o ombro contrário'],
    ['one-legged-bridge-right', 'direct', 'A mesma ponte na diagonal, para o outro lado'],
    ['bridging', 'part', 'A base da ponte: pontas dos pés cravadas, anca bem alta e olhar para o tatami (para o lado, não para cima)'],
    ['explosive-bridge', 'part', 'A força repentina que o tira de cima'],
  ],
  // ------------------------------------------------------------------ costas e tartaruga
  'mata-leao': [],
  'arco-e-flecha': [
    ['shrimping-right', 'part', '"Sai para o lado da mão que estrangula" em vez de ficar atrás dele: deslocar a anca de costas, como na fuga de anca'],
  ],
  'pegar-costas-tartaruga': [
    ['pepper-mill', 'part', 'Andar à volta de quem está nos quatro apoios sem largar o contacto - o exercício simula apanhar as costas na tartaruga'],
  ],
  'relogio-tartaruga': [
    ['pepper-mill', 'part', '"Vai andando à volta dele como os ponteiros de um relógio": mãos fixas e pés a rodar'],
    ['walrus-walk', 'part', '"Com a anca muito baixa": deslocar-te com a anca mais baixa do que a cabeça'],
  ],
  // ------------------------------------------------------------------ cem quilos e norte-sul
  'americana-cem-quilos': [
    ['knee-cut-follow-through', 'part', 'Posição de partida: o exercício acaba a estabilizar os cem quilos, de onde se ataca a americana'],
  ],
  'chave-de-braco-cem-quilos': [
    ['knee-cut-follow-through', 'part', '"Antes de atacares, estabiliza": o exercício simula chegar aos cem quilos e estabilizar'],
    ['seated-break-fall', 'part', '"Já sentado ... levanta a anca": sentar e deitar para trás com controlo na finalização'],
  ],
  'cortador-de-papel': [
    ['knee-cut-follow-through', 'part', 'Posição de partida: chegar aos cem quilos e estabilizar'],
    ['pepper-mill', 'part', '"Vai caminhando para o norte-sul": rodar à volta dele com os pés, sem largar o apoio'],
  ],
  'estrangulamento-norte-sul': [
    ['army-crawl', 'part', '"Cola o peito todo ao chão" e vai escorregando: avançar colado ao chão, anca baixa (o erro comum é ficar alto)'],
  ],
  'saida-cem-quilos': [
    ['stationary-shrimp-left', 'direct', '"Liga o teu joelho ao teu cotovelo": o segredo do exercício, cotovelo e joelho colados'],
    ['shrimping-right', 'direct', '"Faz uma barrigada e uma fuga de anca para criar espaço": a fuga de anca do exercício'],
    ['bridge-and-turn', 'part', 'A barrigada para virar de lado; o exercício imita a fuga dos cem quilos (aqui voltas à guarda em vez de ires aos quatro apoios)'],
  ],
  // ------------------------------------------------------------------ meia-guarda
  'raspagem-meia-guarda': [
    ['shrimping-right', 'part', '"Senta-te de lado ... nunca de costas no chão": a fuga de anca põe-te de lado'],
    ['bridge-and-turn', 'part', '"Sobe com os joelhos até ficares por cima": virar e subir para os joelhos, como no exercício'],
  ],
  'passagem-meia-guarda': [
    ['scorpion-kick', 'part', '"Ao rodar por cima, atira as tuas pernas para cima": levar a perna por cima com força da anca, apoiado'],
    ['pepper-mill-shoulder', 'part', '"Aponta a tua cabeça para o tapete" e roda com a anca alta: peso no ombro e anca o mais alta possível'],
  ],
  // ------------------------------------------------------------------ em pé e outros
  'guilhotina-em-pe': [
    ['the-sprawl', 'part', 'A guilhotina entra "quando o adversário baixa a cabeça para entrar numa queda": o sprawl trava essa entrada e deixa-te por cima da cabeça dele'],
  ],
  botinha: [
    ['seated-break-fall', 'part', '"Finaliza deixando-te cair para trás e arqueando as costas": cair para trás com controlo e queixo ao peito'],
  ],
  'fuga-de-quadril': [
    ['shrimping-right', 'direct', 'É a mesma fuga de anca, para a direita'],
    ['shrimping-left', 'direct', 'A mesma fuga de anca, para a esquerda'],
    ['shrimping-one-foot', 'direct', '"Apoia no chão o pé da perna de cima e usa essa perna para empurrar": a fuga de anca com um pé'],
    ['stationary-shrimp-left', 'direct', 'Fuga de anca parada: joelhos perto do peito e cotovelo colado ao joelho'],
  ],
  'retencao-de-guarda': [
    ['shrimping-right', 'part', 'Com a manga presa ganhas tempo "para fugir a anca e repor a guarda": essa fuga de anca é o exercício'],
  ],
  'passagem-joelho-cruzado': [
    ['the-short-knee-cut', 'direct', '"Espeta o joelho por cima da coxa dele": o exercício treina rodar a anca para cortar com o joelho'],
    ['the-knee-cut', 'direct', 'O movimento completo da passagem de joelho'],
    ['knee-cut-follow-through', 'direct', '"Assim que passares ... estabilizar nos cem quilos": o exercício simula acabar a passagem e estabilizar'],
    ['standing-knee-cut', 'part', 'A mesma passagem a partir de pé, contra guarda aberta'],
  ],
  'passagem-toreando': [
    ['pepper-mill', 'part', '"Corre à volta da guarda": o exercício simula correr à volta da guarda do parceiro'],
    ['ski-slopes', 'part', '"Atira-lhe as pernas para um lado e corre para o lado oposto": mudar de direção depressa'],
    ['monkey-shuffle', 'part', 'Trocar de lado depressa enquanto contornas a guarda'],
  ],
};
