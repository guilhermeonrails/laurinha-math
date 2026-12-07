// ---------- Configuração ----------

// Cada nível define quantos números aparecem e o valor máximo que a soma pode ter.
// Nos níveis 1 a 9 cada número tem um só algarismo (1 a 9).
// No nível 10 (`emDezenas`) os números são dezenas redondas: 10, 20 … 90.
// A dificuldade sobe bem devagar, pensando em crianças de 5 a 10 anos.
// Para ajustar, basta mudar esta tabela.
const NIVEIS = [
  { quantidade: 2, somaMaxima: 9,   cor: '#e63946' },
  { quantidade: 2, somaMaxima: 12,  cor: '#f3722c' }, // primeiras somas que passam de 10
  { quantidade: 3, somaMaxima: 12,  cor: '#d68c00' },
  { quantidade: 3, somaMaxima: 15,  cor: '#43aa8b' },
  { quantidade: 3, somaMaxima: 18,  cor: '#2a9d8f' },
  { quantidade: 4, somaMaxima: 20,  cor: '#277da1' },
  { quantidade: 4, somaMaxima: 24,  cor: '#4361ee' },
  { quantidade: 4, somaMaxima: 28,  cor: '#7209b7' },
  { quantidade: 5, somaMaxima: 30,  cor: '#b5179e' },
  { quantidade: 3, somaMaxima: 100, cor: '#f72585', emDezenas: true },
];

const RODADAS_POR_NIVEL = 8;      // quantas contas a criança faz em cada nível
const ACERTO_PARA_PASSAR = 0.75;  // 75% de acerto para subir de nível

// Tempo (ms) que cada número fica na tela.
const TEMPO_POR_NUMERO = 800;

// Tempo (ms) com o visor vazio entre um número e outro,
// para a criança perceber quando aparece o mesmo número duas vezes seguidas.
const PAUSA_ENTRE_NUMEROS = 350;
const PAUSA_ANTES_DE_COMECAR = 800;

const MAXIMO_DE_DIGITOS = 3; // a maior soma possível é 100
const CHAVE_NIVEL_SALVO = 'desafio-da-soma:nivel';

const CORES_NUMEROS = ['#7b5cff', '#ff6b6b', '#2ec46d', '#ff9f1c', '#1fa2ff', '#e056fd'];
const COR_SUAVE = '#a9b1cc';
const COR_RESPOSTA = '#2b2d42';
const COR_ACERTO = '#2ec46d';

const estado = {
  nivel: 0,          // posição em NIVEIS
  resultados: [],    // acertos (true) e erros (false) das rodadas do nível atual
  numeros: [],       // números da rodada atual
  resposta: '',      // o que a criança digitou
  fase: 'parado',    // 'parado' | 'mostrando' | 'aguardando' | 'resultado' | 'aviso'
};

const el = {
  infoNivel: document.getElementById('info-nivel'),
  seloNivel: document.getElementById('selo-nivel'),
  rodadas: document.getElementById('rodadas'),
  progresso: document.getElementById('progresso'),
  visor: document.getElementById('visor'),
  equacao: document.getElementById('equacao'),
  mensagem: document.getElementById('mensagem'),
  teclado: document.getElementById('teclado'),
  btnAcao: document.getElementById('btn-acao'),
  aviso: document.getElementById('aviso'),
  avisoEmoji: document.getElementById('aviso-emoji'),
  avisoTitulo: document.getElementById('aviso-titulo'),
  avisoTexto: document.getElementById('aviso-texto'),
  avisoBotao: document.getElementById('aviso-botao'),
};

// ---------- Geração dos números ----------

function sortear(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Gera os números de uma rodada. Cada número sai de um algarismo de 1 a 9;
// nos níveis `emDezenas` esse algarismo vira dezena redonda (3 → 30).
// A soma nunca passa de `somaMaxima`.
function gerarNumeros({ quantidade, somaMaxima, emDezenas = false }) {
  const escala = emDezenas ? 10 : 1;
  const limite = somaMaxima / escala;
  // Evita somas muito pequenas, que deixariam o nível sem graça.
  const somaMinima = Math.max(quantidade, Math.ceil(limite / 3));

  // Sorteia os algarismos e tenta de novo até a soma ficar dentro dos limites.
  let algarismos;
  let soma;
  do {
    algarismos = Array.from({ length: quantidade }, () => sortear(1, 9));
    soma = algarismos.reduce((total, n) => total + n, 0);
  } while (soma < somaMinima || soma > limite);

  return algarismos.map((n) => n * escala);
}

// ---------- Progresso salvo no aparelho ----------

function carregarNivelSalvo() {
  try {
    const salvo = Number(localStorage.getItem(CHAVE_NIVEL_SALVO));
    return Number.isInteger(salvo) && salvo >= 0 && salvo < NIVEIS.length ? salvo : 0;
  } catch {
    return 0; // navegador sem acesso ao armazenamento: começa do nível 1
  }
}

function salvarNivel(indice) {
  try {
    localStorage.setItem(CHAVE_NIVEL_SALVO, String(indice));
  } catch {
    // sem armazenamento disponível: o jogo segue normalmente, só não lembra o nível
  }
}

// ---------- Tela ----------

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function exibirNoVisor(valor, cor) {
  el.visor.textContent = valor;
  el.visor.style.color = cor;
  el.visor.classList.remove('visor--pop');
  void el.visor.offsetWidth; // força o navegador a reiniciar a animação
  el.visor.classList.add('visor--pop');
}

function limparVisor() {
  el.visor.textContent = '';
}

function mostrarResposta() {
  if (estado.resposta === '') {
    el.visor.textContent = '?';
    el.visor.style.color = COR_SUAVE;
  } else {
    el.visor.textContent = estado.resposta;
    el.visor.style.color = COR_RESPOSTA;
  }
}

function definirMensagem(texto, tipo = '') {
  el.mensagem.textContent = texto;
  el.mensagem.className = tipo ? `mensagem mensagem--${tipo}` : 'mensagem';
}

function desenharProgresso(quantosJaApareceram) {
  el.progresso.innerHTML = '';
  estado.numeros.forEach((_, i) => {
    const ponto = document.createElement('span');
    ponto.className = i < quantosJaApareceram ? 'ponto ponto--feito' : 'ponto';
    el.progresso.appendChild(ponto);
  });
}

function desenharRodadas() {
  el.rodadas.innerHTML = '';
  for (let i = 0; i < RODADAS_POR_NIVEL; i++) {
    const marca = document.createElement('span');
    marca.className = 'rodada';
    if (i < estado.resultados.length) {
      const acertou = estado.resultados[i];
      marca.classList.add(acertou ? 'rodada--certa' : 'rodada--errada');
      marca.textContent = acertou ? '✓' : '✗';
    } else if (i === estado.resultados.length) {
      marca.classList.add('rodada--atual');
    }
    el.rodadas.appendChild(marca);
  }

  const rodadaAtual = Math.min(estado.resultados.length + 1, RODADAS_POR_NIVEL);
  el.rodadas.setAttribute(
    'aria-label',
    `Conta ${rodadaAtual} de ${RODADAS_POR_NIVEL}. Acertos neste nível: ${contarAcertos()}.`
  );
}

function atualizarCabecalho() {
  const nivel = NIVEIS[estado.nivel];
  document.documentElement.style.setProperty('--cor-nivel', nivel.cor);
  el.seloNivel.textContent = `Nível ${estado.nivel + 1}`;
  const tipo = nivel.emDezenas ? 'dezenas' : 'números';
  el.infoNivel.textContent = `${nivel.quantidade} ${tipo} · soma até ${nivel.somaMaxima}`;
  desenharRodadas();
}

function mudarFase(fase) {
  estado.fase = fase;

  const digitando = fase === 'aguardando';
  el.teclado.querySelectorAll('button').forEach((tecla) => {
    tecla.disabled = !digitando;
  });

  atualizarBotaoAcao();
}

// O botão principal muda conforme a fase da rodada:
// Começar → (números aparecendo) → Resultado → Próxima.
// Enquanto a resposta não for conferida, não dá para ir para a próxima conta.
function atualizarBotaoAcao() {
  const botao = el.btnAcao;
  botao.dataset.tipo = '';

  switch (estado.fase) {
    case 'parado':
      botao.textContent = 'Começar';
      botao.disabled = false;
      break;
    case 'mostrando':
      botao.textContent = 'Preste atenção…';
      botao.disabled = true;
      break;
    case 'aguardando':
      botao.textContent = 'Resultado';
      botao.dataset.tipo = 'conferir';
      botao.disabled = estado.resposta === '';
      break;
    case 'resultado':
      botao.textContent = nivelTerminou() ? 'Ver como eu fui' : 'Próxima';
      botao.disabled = false;
      break;
    default: // 'aviso'
      botao.disabled = true;
  }
}

// ---------- Níveis ----------

function contarAcertos() {
  return estado.resultados.filter(Boolean).length;
}

function acertosNecessarios() {
  return Math.ceil(RODADAS_POR_NIVEL * ACERTO_PARA_PASSAR);
}

function nivelTerminou() {
  return estado.resultados.length >= RODADAS_POR_NIVEL;
}

function iniciarNivel(indice) {
  estado.nivel = indice;
  estado.resultados = [];
  estado.numeros = [];
  estado.resposta = '';
  salvarNivel(indice);

  atualizarCabecalho();
  mudarFase('parado');
  desenharProgresso(0);
  exibirNoVisor('?', COR_SUAVE);
  el.equacao.textContent = '';
  definirMensagem('Aperte Começar quando estiver pronto!');
}

function encerrarNivel() {
  const acertos = contarAcertos();
  const porcentagem = Math.round((acertos / RODADAS_POR_NIVEL) * 100);
  const passou = acertos / RODADAS_POR_NIVEL >= ACERTO_PARA_PASSAR;
  const nivelAtual = estado.nivel;
  const ultimoNivel = nivelAtual === NIVEIS.length - 1;

  if (passou && ultimoNivel) {
    salvarNivel(0); // da próxima vez que abrir, começa um desafio novo
    mostrarAviso({
      emoji: '🏆',
      titulo: 'Parabéns, você completou o desafio!',
      texto: `Você passou pelos ${NIVEIS.length} níveis e já faz somas até 100 de cabeça. Você é demais!`,
      botao: 'Jogar de novo',
      aoConfirmar: () => iniciarNivel(0),
    });
  } else if (passou) {
    salvarNivel(nivelAtual + 1);
    mostrarAviso({
      emoji: '⭐',
      titulo: `Nível ${nivelAtual + 1} completo!`,
      texto: `Você acertou ${acertos} de ${RODADAS_POR_NIVEL} contas (${porcentagem}%). Agora vamos para o nível ${nivelAtual + 2}!`,
      botao: `Ir para o nível ${nivelAtual + 2}`,
      aoConfirmar: () => iniciarNivel(nivelAtual + 1),
    });
  } else {
    mostrarAviso({
      emoji: '💪',
      titulo: 'Vamos treinar mais um pouco!',
      texto: `Você acertou ${acertos} de ${RODADAS_POR_NIVEL} contas (${porcentagem}%). Para passar, precisa acertar pelo menos ${acertosNecessarios()}. Vamos tentar o nível ${nivelAtual + 1} de novo!`,
      botao: 'Tentar de novo',
      aoConfirmar: () => iniciarNivel(nivelAtual),
    });
  }
}

let acaoDoAviso = null;

function mostrarAviso({ emoji, titulo, texto, botao, aoConfirmar }) {
  mudarFase('aviso');
  el.avisoEmoji.textContent = emoji;
  el.avisoTitulo.textContent = titulo;
  el.avisoTexto.textContent = texto;
  el.avisoBotao.textContent = botao;
  acaoDoAviso = aoConfirmar;
  el.aviso.hidden = false;
  el.avisoBotao.focus();
}

function fecharAviso() {
  el.aviso.hidden = true;
  const acao = acaoDoAviso;
  acaoDoAviso = null;
  if (acao) acao();
}

// ---------- Rodada ----------

async function mostrarNumeros() {
  mudarFase('mostrando');
  el.equacao.textContent = '';
  definirMensagem('Preste atenção!');
  desenharProgresso(0);
  limparVisor();
  await esperar(PAUSA_ANTES_DE_COMECAR);

  for (let i = 0; i < estado.numeros.length; i++) {
    desenharProgresso(i + 1);
    exibirNoVisor(estado.numeros[i], CORES_NUMEROS[i % CORES_NUMEROS.length]);
    await esperar(TEMPO_POR_NUMERO);
    limparVisor();
    await esperar(PAUSA_ENTRE_NUMEROS);
  }

  mudarFase('aguardando');
  exibirNoVisor('?', COR_SUAVE);
  definirMensagem('Quanto dá a soma? Digite no teclado.');
}

function comecarRodada() {
  estado.numeros = gerarNumeros(NIVEIS[estado.nivel]);
  estado.resposta = '';
  mostrarNumeros();
}

function digitar(tecla) {
  if (estado.fase !== 'aguardando') return;

  if (tecla === 'apagar') {
    estado.resposta = estado.resposta.slice(0, -1);
  } else if (estado.resposta === '0') {
    estado.resposta = tecla; // evita respostas como "07"
  } else if (estado.resposta.length < MAXIMO_DE_DIGITOS) {
    estado.resposta += tecla;
  }

  mostrarResposta();
  atualizarBotaoAcao();
}

function conferirResposta() {
  if (estado.fase !== 'aguardando' || estado.resposta === '') return;

  const soma = estado.numeros.reduce((total, n) => total + n, 0);
  const acertou = Number(estado.resposta) === soma;
  estado.resultados.push(acertou);

  mudarFase('resultado');
  desenharRodadas();
  el.equacao.textContent = `${estado.numeros.join(' + ')} = ${soma}`;

  if (acertou) {
    exibirNoVisor(soma, COR_ACERTO);
    definirMensagem('Muito bem, você acertou! 🎉', 'acerto');
  } else {
    exibirNoVisor(soma, CORES_NUMEROS[0]);
    definirMensagem(`Quase! Você disse ${estado.resposta}, mas a soma é ${soma}.`, 'erro');
  }
}

function aoClicarBotaoAcao() {
  if (estado.fase === 'parado') {
    comecarRodada();
  } else if (estado.fase === 'aguardando') {
    conferirResposta();
  } else if (estado.fase === 'resultado') {
    if (nivelTerminou()) encerrarNivel();
    else comecarRodada();
  }
}

// ---------- Início ----------

el.btnAcao.addEventListener('click', aoClicarBotaoAcao);
el.avisoBotao.addEventListener('click', fecharAviso);

el.teclado.addEventListener('click', (evento) => {
  const tecla = evento.target.closest('[data-tecla]');
  if (tecla) digitar(tecla.dataset.tecla);
});

// No computador, também dá para usar o teclado físico.
document.addEventListener('keydown', (evento) => {
  if (/^[0-9]$/.test(evento.key)) {
    digitar(evento.key);
  } else if (evento.key === 'Backspace') {
    digitar('apagar');
  } else if (evento.key === 'Enter' && estado.fase === 'aguardando') {
    evento.preventDefault(); // não deixa o Enter "clicar" numa tecla que esteja em foco
    conferirResposta();
  }
});

iniciarNivel(carregarNivelSalvo());
