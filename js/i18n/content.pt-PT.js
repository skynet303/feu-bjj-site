/*
 * Português (Portugal) - conteúdo: os 62 exercícios, sessões, rondas e categorias.
 * Traduzido dos textos originais de Ritchie Yip, tratamento por "tu", com os termos de BJJ
 * usados nos tatamis (guarda, passagem, fuga de anca, ponte, double leg, sprawl...).
 * `spoken` (opcional) é como o treinador por voz diz o nome.
 */
window.BJJ.i18n.registerContent('pt-PT', {
  categories: {
    guard: 'Guarda',
    passing: 'Passagem de Guarda',
    submissions: 'Finalizações',
    takedowns: 'Projeções',
    escapes: 'Fugas e Pontes',
    movement: 'Rolamentos e Quedas',
  },

  sourceLabels: {
    'Workout #': 'Treino #',
    'Solo Drills Guide': 'Guia de Exercícios a Solo',
  },

  parts: {
    1: { title: 'Parte 1 · Aprende todos os exercícios', text: 'As sessões 1 e 2 cobrem os 62 exercícios, das variações mais fáceis às mais difíceis.' },
    2: { title: 'Parte 2 · Remix', text: 'As sessões 3 e 4 repetem os 62 em combinações totalmente novas.' },
  },

  sessions: {
    1: {
      title: 'Fundamentos',
      subtitle: 'Rolamentos, fugas de anca, pontes, passagem de joelho e a tua primeira projeção',
      rounds: ['Aprender a mexer', 'Construir a base', 'Juntar tudo'],
    },
    2: {
      title: 'Subir de Nível',
      subtitle: 'Moinhos de pimenta, a série do triângulo, fugas com um pé e passagem explosiva',
      rounds: ['Equilíbrio e controlo', 'Potência explosiva', 'Variações mais difíceis'],
    },
    3: {
      title: 'Remix: Fluxo e Passagem',
      subtitle: 'Toda a movimentação de guarda misturada com a passagem mais exigente',
      rounds: ['Fluxo', 'Anca e potência', 'Queima final'],
    },
    4: {
      title: 'Remix: Fuga e Projeção',
      subtitle: 'Fugas, levantar técnico e projeções misturados com os fundamentos',
      rounds: ['Fundamentos', 'Construção', 'Acabar em força'],
    },
  },

  exercises: {
    // ------------------------------------------------------------ plano de 4 semanas
    'rock-and-kick': {
      name: 'Balanço e Pontapé',
      text: 'O Balanço e Pontapé é um movimento fundamental do Jiu-Jitsu que te ensina a levar as pernas ao alto para preparar os ataques da guarda, como o triângulo, a omoplata e a chave de braço.',
      cues: ['Balança para trás e leva as pernas ao alto', 'Usa o embalo para tirar a anca do chão', 'Prepara triângulo, omoplata e chave de braço'],
    },
    'backward-shoulder-roll': {
      name: 'Rolamento à Retaguarda',
      text: 'Um movimento essencial no Jiu-Jitsu. Ao treino chama-se "rolar"; por isso, saber enrolar-te como uma bola, manter cotovelos e joelhos juntos e criar embalo é a chave do Jiu-Jitsu.',
      cues: ['Enrola-te como uma bola', 'Cotovelos e joelhos juntos', 'Rola pelo ombro e cria embalo'],
    },
    'shoulder-shuffle': {
      name: 'Andar de Ombros',
      text: 'No Jiu-Jitsu tens de aprender a andar outra vez. Mexer-te de costas é muito estranho ao início, e andar com os ombros é a forma mais simples de aprender. Tenta manter sempre a anca fora do chão.',
      cues: ['"Anda" com os ombros', 'Anca fora do chão', 'Aprende a mexer-te de costas'],
    },
    'the-short-knee-cut': {
      name: 'Passagem de Joelho Curta',
      text: 'A passagem de joelho é a passagem de guarda mais usada no BJJ. Este exercício ensina-te a rodar a anca para fazeres a passagem de joelho.',
      cues: ['Roda a anca para cortar com o joelho', 'Repetições curtas e controladas', 'A base da passagem mais usada'],
    },
    'kicking-up': {
      name: 'Pontapé para Cima',
      text: 'Isolar a parte de cima do corpo e levar as pernas ao alto é fundamental para atacar da guarda. Durante os pontapés, tenta manter a cabeça parada!',
      cues: ['Cabeça parada', 'Leva as pernas ao alto', 'Isola a parte de cima do corpo'],
    },
    'the-knee-cut': {
      name: 'Passagem de Joelho',
      text: 'O movimento completo da passagem de joelho, também conhecido como sit-out no wrestling. Basicamente, dás um pontapé cruzado - o pé direito vai para onde estava a mão esquerda - voltas e trocas de lado.',
      cues: ['Pontapé cruzado: pé direito para onde estava a mão esquerda', 'O mesmo movimento do sit-out do wrestling', 'Troca de lado em cada repetição'],
    },
    'the-bear-crawl': {
      name: 'Andar de Urso',
      text: 'O Andar de Urso desenvolve velocidade e agilidade para passar a guarda. Fica na ponta dos pés e mantém os pés rápidos!',
      cues: ['Na ponta dos pés', 'Pés rápidos', 'Velocidade e agilidade para passar'],
    },
    'step-up-from-kneeling': {
      name: 'Pôr um Pé à Frente (de Joelhos)',
      text: 'Pôr um pé à frente é uma parte fundamental de abrir a guarda fechada do parceiro. Mantém as costas direitas e um ritmo constante.',
      cues: ['Põe um pé à frente', 'Costas direitas', 'Ritmo constante'],
    },
    '180-rock': {
      name: 'Balanço 180°',
      spoken: 'Balanço cento e oitenta',
      text: 'Quando o parceiro tenta passar a tua guarda, tens de mudar o ângulo da anca para que a guarda aponte sempre para ele. O Balanço 180° ensina-te a mudar de direção rapidamente de costas.',
      cues: ['Balança e roda a anca 180°', 'Guarda sempre virada para o parceiro', 'Muda de direção depressa'],
    },
    'quick-knee-cut': {
      name: 'Passagem de Joelho Rápida',
      text: 'A passagem de joelho é a mais popular do mundo e costuma ser feita com velocidade e surpresa. Repete o exercício da passagem de joelho, agora o mais rápido que conseguires!',
      cues: ['A mesma passagem - o mais rápido possível', 'Velocidade e surpresa', 'Mãos leves no chão'],
    },
    'technical-standup-left': {
      name: 'Levantar Técnico (Mão Esquerda à Frente)',
      text: 'O levantar técnico é a técnica mais importante do BJJ. Saber levantar-te do chão com segurança e eficácia é a parte mais crítica do Jiu-Jitsu. Mantém as costas direitas durante todo o movimento.',
      cues: ['Apoia a mão, tira a anca do chão e passa a perna por baixo', 'Costas direitas o tempo todo', 'Acaba com a mão esquerda à frente'],
    },
    'technical-standup-right': {
      name: 'Levantar Técnico (Mão Direita à Frente)',
      text: 'É indispensável fazer o levantar técnico para os dois lados. Tal como antes, mantém as costas direitas.',
      cues: ['O mesmo levantar - para o outro lado', 'Costas direitas o tempo todo', 'Acaba com a mão direita à frente'],
    },
    'rocking-s-sit': {
      name: 'Sentar em S com Balanço',
      text: 'O sentar em S imita o movimento da omoplata. Além disso, é um ótimo alongamento dinâmico para os glúteos!',
      cues: ['Imita a omoplata', 'Balança com controlo', 'Alongamento dinâmico dos glúteos'],
    },
    'knee-cut-follow-through': {
      name: 'Passagem de Joelho Completa',
      text: 'Uma versão mais avançada da passagem de joelho. Dá um pontapé cruzado com a perna esquerda e depois passa a perna direita por cima. Isto simula acabar a passagem e estabilizar o controlo lateral (cem quilos).',
      cues: ['Pontapé cruzado com a perna esquerda', 'Depois passa a direita por cima', 'Acaba a estabilizar o controlo lateral'],
    },
    'the-sprawl': {
      name: 'Sprawl',
      text: 'O sprawl é a defesa eficaz contra o double leg. Também é uma ótima forma de pôr o coração e os pulmões a trabalhar! Um clássico do grappling.',
      cues: ['Atira as pernas para trás, anca ao chão', 'Defende o double leg', 'Coração e pulmões a mil'],
    },
    'alternating-technical-standups': {
      name: 'Levantar Técnico Alternado',
      text: 'O levantar técnico outra vez; agora a alternar a mão direita e a mão esquerda à frente.',
      cues: ['Alterna o lado em cada repetição', 'Mão direita à frente, depois a esquerda', 'Costas direitas o tempo todo'],
    },
    'alternating-s-sit': {
      name: 'Sentar em S Alternado',
      text: 'O equilíbrio e a força do core são fundamentais no Jiu-Jitsu. O Sentar em S Alternado desenvolve os dois e ainda melhora a coordenação das pernas.',
      cues: ['Troca de lado com controlo', 'Equilíbrio + força do core', 'Coordenação das pernas'],
    },
    'monkey-shuffle': {
      name: 'Passada do Macaco',
      text: 'A Passada do Macaco ajuda na passagem de guarda. Tens de trocar de um lado para o outro rapidamente enquanto contornas a guarda do parceiro.',
      cues: ['Troca de lado depressa', 'Mãos baixas, anca baixa', 'Contorna a guarda do parceiro'],
    },
    'triangle-choke': {
      name: 'Triângulo',
      text: 'O triângulo é uma das finalizações mais poderosas da guarda. Leva as duas pernas ao alto e, na descida, encaixa o pé atrás do joelho. Coordenar as pernas e subir a anca é fundamental no Jiu-Jitsu.',
      cues: ['As duas pernas ao alto', 'Na descida, pé atrás do joelho', 'Sobe a anca'],
    },
    'rope-pull': {
      name: 'Puxar a Corda',
      text: 'Puxar a Corda imita os ataques da guarda borboleta. Imagina que estás a fazer um arm drag ou a atacar uma single leg sentado enquanto puxas.',
      cues: ['Puxa mão sobre mão na tua direção', 'Pensa num arm drag ou numa single leg sentado', 'Liga logo ao Empurrar a Parede'],
    },
    'push-the-wall': {
      name: 'Empurrar a Parede',
      text: 'Ao Empurrar a Parede estás a defender uma passagem de guarda ou a criar espaço contra uma tentativa de projeção. Junta o Puxar a Corda com o Empurrar a Parede numa sequência de 2 minutos!',
      cues: ['Empurra para fazer frame e criar espaço', 'Defende passagens e projeções', 'Corda + Parede = sequência de 2 minutos'],
    },
    'long-step': {
      name: 'Passo Longo',
      text: 'A passagem de passo longo é uma forma dinâmica de passar a guarda. Imagina que estás a controlar o pescoço do parceiro enquanto dás o passo para trás para acabar a passagem.',
      cues: ['Leva a perna bem para trás', 'Imagina que controlas o pescoço do parceiro', 'Dinâmico - mantém-te baixo'],
    },
    'standing-up-from-kneeling': {
      name: 'Levantar de Joelhos',
      text: 'Uma das formas mais práticas de passar a guarda fechada é pores-te de pé. Treina a começar de joelhos e a subir para os pés.',
      cues: ['Começa com os dois joelhos no chão', 'Sobe para os pés', 'Costas direitas, postura alta'],
    },
    bridging: {
      name: 'Ponte',
      text: 'A ponte é a base para criares força quando estás de costas. Crava as pontas dos pés no chão, sobe a anca e leva o olhar até ao tatami. Trabalha os dois lados!',
      cues: ['Crava as pontas dos pés no chão', 'Sobe bem a anca', 'Olhar no tatami - os dois lados'],
    },
    'crab-walk': {
      name: 'Andar de Caranguejo',
      text: 'Basicamente um andar de urso de barriga para cima. Mantém a anca fora do chão enquanto andas para a frente e para trás, apoiado nos calcanhares e nas mãos.',
      cues: ['Andar de urso ao contrário', 'Anca fora do chão', 'Para a frente e para trás nos calcanhares e nas mãos'],
    },
    'donkey-kick': {
      name: 'Coice de Burro',
      text: 'O Coice de Burro é um movimento explosivo que simula como saltarias por cima da guarda do parceiro.',
      cues: ['Mãos no chão, atira os calcanhares para cima', 'Explosivo!', 'Simula saltar por cima da guarda'],
    },
    'one-legged-bridge-left': {
      name: 'Ponte com Uma Perna (Esquerda)',
      text: 'Uma ponte explosiva e repentina tira-te de muitas situações difíceis no Jiu-Jitsu. Faz só com o pé esquerdo no chão, levando a ponte para o ombro direito.',
      cues: ['Só o pé esquerdo no chão', 'Ponte para o ombro direito', 'Explosiva e repentina'],
    },
    'one-legged-bridge-right': {
      name: 'Ponte com Uma Perna (Direita)',
      text: 'Igual à anterior, agora só com o pé direito. Concentra-te em subir bem a anca enquanto olhas para a esquerda!',
      cues: ['Só o pé direito no chão', 'Anca bem lá em cima', 'Olha para a esquerda'],
    },
    'leg-circles-right': {
      name: 'Círculos com a Perna (Direita)',
      text: 'Os círculos com a perna ajudam a repor a guarda e a preparar ataques da guarda aranha. Imagina que estás a desenhar um círculo grande com o dedo grande do pé, no sentido dos ponteiros do relógio e no sentido contrário.',
      cues: ['Desenha um círculo grande com o dedo grande do pé', 'Nos dois sentidos', 'Reposição de guarda e guarda aranha'],
    },
    'leg-circles-left': {
      name: 'Círculos com a Perna (Esquerda)',
      text: 'Igual ao anterior, agora com a perna esquerda. Para dificultar, mantém a anca fora do chão o tempo todo.',
      cues: ['Agora a perna esquerda - círculos grandes', 'Nos dois sentidos', 'Mais difícil: anca fora do chão'],
    },
    'double-leg-takedown': {
      name: 'Double Leg',
      spoken: 'Double leg',
      text: 'O double leg é a principal projeção do wrestling e uma técnica fundamental no Jiu-Jitsu. Numa base baixa, põe o joelho esquerdo no chão, avança com a perna direita e sobe com força! Para complicar, faz com a perna esquerda à frente e depois com a direita.',
      cues: ['Começa numa base baixa', 'Joelho esquerdo no chão, avança a perna direita', 'Sobe com força! Depois troca a perna da frente'],
    },
    'forward-shoulder-rolls': {
      name: 'Rolamento à Frente',
      text: 'Antes vimos o rolamento à retaguarda. Este é igual, mas para a frente. Corpo como uma bola, queixo encostado ao peito e cabeça fora do tatami. Rola pelos dois ombros!',
      cues: ['Corpo como uma bola, queixo ao peito', 'Cabeça fora do tatami', 'Rola pelos dois ombros'],
    },
    'ski-slopes': {
      name: 'Esqui',
      text: 'O Esqui desenvolve a agilidade para mudares de direção rapidamente durante a passagem de guarda.',
      cues: ['Mãos no chão, salta com os pés de um lado para o outro', 'Muda de direção depressa', 'Agilidade para passar'],
    },
    '180-triangle-choke': {
      name: 'Triângulo 180°',
      spoken: 'Triângulo cento e oitenta',
      text: 'Antes vimos o exercício simples de triângulo. Agora faz o triângulo com uma rotação de 180 graus. A rotação imita o ângulo de que precisas para finalizar o triângulo no treino.',
      cues: ['Triângulo + rotação de 180°', 'Pernas ao alto, pé atrás do joelho', 'Imita o ângulo da finalização'],
    },
    'bridge-and-turn': {
      name: 'Ponte e Virar',
      text: 'A Ponte e Virar imita a fuga do controlo lateral por baixo para chegares aos quatro apoios. Faz para o lado direito e para o esquerdo.',
      cues: ['Ponte, depois vira para os quatro apoios', 'Fuga do controlo lateral por baixo', 'Os dois lados'],
    },
    'sumo-step': {
      name: 'Passo de Sumo',
      text: 'Ter pernas fortes é indispensável no grappling. Para passar a guarda ou para projetar, pernas fortes ajudam sempre. Costas direitas, anca baixa e pés sempre em movimento.',
      cues: ['Costas direitas, anca baixa', 'Pés sempre em movimento', 'Força de pernas para passagens e projeções'],
    },
    'egg-beaters': {
      name: 'Batedeira',
      text: 'Antes fizemos os círculos com a perna. A Batedeira é a evolução: círculos com as duas pernas ao mesmo tempo. Mexe a anca de um lado para o outro!',
      cues: ['Círculos com as duas pernas', 'Mexe a anca de um lado para o outro', 'Movimento contínuo'],
    },
    'shrimping-right': {
      name: 'Fuga de Anca (Lado Direito)',
      text: 'Tal como o trabalho de pés no boxe, a fuga de anca é o trabalho de pés de quem está de costas. Serve para manter a distância do parceiro e deve ser treinada em todas as aulas. Faz duas para a frente e duas para trás.',
      cues: ['Duas para a frente, duas para trás', 'Trabalho de pés de costas - mantém a distância', 'Cotovelo e joelho juntos'],
    },
    'shrimping-left': {
      name: 'Fuga de Anca (Lado Esquerdo)',
      text: 'Igual à anterior, agora para o lado esquerdo. Mantém o cotovelo esquerdo e o joelho esquerdo juntos.',
      cues: ['Agora para o lado esquerdo', 'Cotovelo esquerdo junto ao joelho esquerdo', 'Duas para a frente, duas para trás'],
    },
    'seated-break-fall': {
      name: 'Queda Amortecida (Sentado)',
      text: 'Saber cair em segurança é importante no judo, no wrestling e no jiu-jitsu. A primeira etapa é começar sentado e bater com a mão no tatami enquanto rolas para trás.',
      cues: ['Começa sentado', 'Rola para trás e bate com a mão no tatami', 'Queixo ao peito'],
    },
    'sprawl-double-leg-combo': {
      name: 'Sprawl + Double Leg',
      spoken: 'Sprawl e double leg',
      text: 'Aqui juntamos um movimento de defesa com um de ataque. Logo a seguir ao sprawl, põe o joelho esquerdo no chão e sobe para o double leg. Um movimento fundamental do grappling!',
      cues: ['Primeiro o sprawl', 'Logo a seguir, joelho esquerdo no chão', 'Sobe para o double leg'],
    },
    'stationary-shrimp-left': {
      name: 'Fuga de Anca Parada (Pé Esquerdo)',
      text: 'O segredo da fuga de anca parada é manter os joelhos perto do peito. Para dificultar, mantém a anca fora do chão. O mais importante: cotovelo e joelho juntos - com o pé esquerdo no chão, cotovelo direito e joelho direito ligados.',
      cues: ['Pé esquerdo no chão', 'Joelhos perto do peito', 'Cotovelo direito colado ao joelho direito'],
    },
    'stationary-shrimp-right': {
      name: 'Fuga de Anca Parada (Pé Direito)',
      text: 'Agora só com o pé direito no chão! Mantém o cotovelo esquerdo e o joelho esquerdo juntos. Para complicar, deixa a anca fora do chão o tempo todo!',
      cues: ['Pé direito no chão', 'Cotovelo esquerdo colado ao joelho esquerdo', 'Mais difícil: anca sempre fora do chão'],
    },
    'breakfall-from-feet': {
      name: 'Queda Amortecida (de Pé)',
      text: 'A etapa seguinte para aprenderes a cair em segurança: agora começa de pé, numa base baixa. Mais perto do chão, a queda assusta muito menos.',
      cues: ['Começa de pé, numa base baixa', 'Senta-te para trás e bate no tatami', 'Queixo ao peito, cabeça fora do tatami'],
    },

    // ------------------------------------------------------------ guia de exercícios a solo
    'the-gyro': {
      name: 'Giro (Gyro)',
      spoken: 'Giro',
      text: 'O Giro parece simples, mas não é fácil. Exige bastante força do core e coordenação. Em compensação, é ótimo para desenvolveres a tua guarda fechada.',
      cues: ['Balança para trás, pernas no ar e roda', 'Core firme - é mais difícil do que parece', 'Desenvolve a guarda fechada'],
    },
    'the-granby': {
      name: 'Granby',
      text: 'Pensa no Granby como uma roda de ginástica, mas em vez de passares por cima das mãos passas por cima dos ombros. É ótimo para repor a guarda e para defender projeções e tentativas de te apanharem as costas.',
      cues: ['Uma roda por cima dos ombros, não das mãos', 'Cabeça fora do tatami', 'Repõe a guarda e defende as costas'],
    },
    'explosive-bridge': {
      name: 'Ponte Explosiva',
      text: 'Parecida com a ponte, mas aqui começas com os pés fora do chão e bates com força no tatami. Uma ponte explosiva e repentina tira-te de muitas situações difíceis no Jiu-Jitsu.',
      cues: ['Começa com os pés fora do chão', 'Bate com os pés e faz a ponte com força', 'Força repentina tira-te de apuros'],
    },
    'shrimping-one-foot': {
      name: 'Fuga de Anca com Um Pé',
      text: 'Quando estás a rolar com um parceiro, normalmente fazes a fuga de anca só com um pé. O outro pé fica a fazer frame para o parceiro não te esmagar.',
      cues: ['Empurra só com um pé', 'A outra perna no ar a fazer frame', 'Anca para fora, cotovelo ao joelho'],
    },
    'shrimping-alternate-foot': {
      name: 'Fuga de Anca com Pé Alternado',
      text: 'Treina a fuga de anca com o pé esquerdo quando estás apoiado no ombro direito. Saber lutar com os dois pés é fundamental no Jiu-Jitsu.',
      cues: ['No ombro direito, empurra com o pé esquerdo', 'Depois troca de lado', 'Luta com os dois pés'],
    },
    'double-triangle-choke': {
      name: 'Triângulo Duplo',
      text: 'Duplica o exercício de triângulo: encaixa o triângulo do lado direito e do lado esquerdo numa única subida da anca. Este exercício desenvolve a coordenação e a velocidade do teu triângulo.',
      cues: ['Uma subida da anca, dois triângulos', 'Encaixa o direito, depois o esquerdo', 'Velocidade + coordenação'],
    },
    'single-side-knee-cut': {
      name: 'Passagem de Joelho (Um Lado)',
      text: 'Continuando a série da passagem de joelho, aqui isolamos uma só perna. Este é puxado e põe o coração a bater num instante!',
      cues: ['Passagem de joelho com uma só perna', 'Corta com o joelho, volta e repete', 'Puxado - mantém o ritmo'],
    },
    'standing-knee-cut': {
      name: 'Passagem de Joelho de Pé',
      text: 'O último da série da passagem de joelho: a passagem a partir de pé. Simula uma passagem rápida e oportunista contra qualquer guarda aberta.',
      cues: ['Começa de pé', 'Desce diretamente para a passagem de joelho', 'Rápido e oportunista'],
    },
    'pepper-mill': {
      name: 'Moinho de Pimenta',
      text: 'O Moinho de Pimenta simula correr à volta da guarda do parceiro. Também simula apanhar as costas quando o parceiro se vira para os quatro apoios para defender a passagem.',
      cues: ['Mãos fixas no chão, roda os pés à volta', 'Como correr à volta da guarda', 'Também treina apanhar as costas'],
    },
    'pepper-mill-elbow': {
      name: 'Moinho de Pimenta no Cotovelo',
      text: 'Uma variação um pouco mais difícil do Moinho de Pimenta. Lembra-te: a anca tem de ficar alta para o movimento funcionar.',
      cues: ['Apoio no cotovelo', 'Anca alta o tempo todo', 'Mais difícil do que a versão com a mão'],
    },
    'pepper-mill-shoulder': {
      name: 'Moinho de Pimenta no Ombro',
      text: 'Agora faz o Moinho de Pimenta apoiado no ombro. É a variação mais difícil do exercício. Mantém a anca o mais alta possível durante o movimento.',
      cues: ['Apoio no ombro', 'Anca o mais alta possível', 'O moinho mais difícil'],
    },
    'scorpion-kick': {
      name: 'Pontapé Escorpião',
      text: 'O Pontapé Escorpião ensina-te a criar força com as pernas enquanto estás apoiado nas mãos. É um movimento fundamental para passar a guarda borboleta ou fazer a passagem a dobrar (folding pass).',
      cues: ['Mãos no chão, leva uma perna por cima', 'A força vem da anca', 'Guarda borboleta e passagem a dobrar'],
    },
    'spiderman-pushups': {
      name: 'Flexões Homem-Aranha',
      text: 'Na passagem de guarda tens de subir e passar por cima da guarda do parceiro de forma rápida e explosiva. As Flexões Homem-Aranha desenvolvem a preparação física para te mexeres depressa.',
      cues: ['Fica baixo, joelho em direção ao cotovelo', 'Alterna os lados enquanto avanças', 'Rápido e explosivo'],
    },
    'inch-worm': {
      name: 'Lagarta',
      text: 'A Lagarta é mais um exercício de peso corporal do que uma simulação de passagem. Mesmo assim, em muitas passagens, como a de body lock, tens de manter a anca baixa enquanto puxas com os braços.',
      cues: ['Anca baixa', 'Puxa o corpo com os braços', 'Força para a passagem de body lock'],
    },
    'army-crawl': {
      name: 'Rastejar à Militar',
      text: 'Passagens como a passagem a dobrar exigem a anca o mais baixa possível enquanto continuas a avançar. O Rastejar à Militar ensina-te a avançar colado ao chão.',
      cues: ['Colado ao chão', 'Avança com cotovelos e joelhos', 'Anca o mais baixa possível'],
    },
    'walrus-walk': {
      name: 'Andar de Morsa',
      text: 'O Andar de Morsa simula o sprawl como defesa do double leg. O sprawl pode ser difícil de aprender, porque tens de cair logo com a anca mais baixa do que a cabeça - o Andar de Morsa cria esse instinto primeiro.',
      cues: ['Anca baixa - mais baixa do que a cabeça', 'Anda com as mãos e arrasta as pernas', 'Cria o instinto do sprawl'],
    },
    'single-foot-hop': {
      name: 'Saltos num Pé Só',
      text: 'Equilibrares-te num só pé é fundamental para defender projeções. Se o parceiro controla uma das tuas pernas, não quer dizer que vá conseguir projetar-te. Trabalha o equilíbrio e a tua defesa vai disparar!',
      cues: ['Salta num pé só, postura alta', 'Mantém o equilíbrio', 'Troca de pé a meio'],
    },
    'seated-breakfall-hands-feet': {
      name: 'Queda Amortecida (Mão e Pé)',
      text: 'Na queda amortecida, queres bater no tatami com a maior área possível para não magoares a anca, o ombro ou o cotovelo. Bate com a mão e com o pé para espalhar o impacto ao máximo.',
      cues: ['Rola para trás a partir de sentado', 'Bate com a mão E com o pé', 'Espalha o impacto, queixo ao peito'],
    },
  },
});
