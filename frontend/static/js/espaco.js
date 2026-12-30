// Cena 3D do login e do cadastro: planeta, anel de poeira, luas e estrelas.
// Usa as mesmas medidas da arte (espaco.svg): 900 de largura por 928 de altura.
const tela = document.querySelector("#espaco");
const ctx = tela.getContext("2d");
const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const nascimento = tela.dataset.entrada === "nascimento"; // cadastro: o planeta se forma
const DURACAO = nascimento ? 3 : 2.4; // segundos da entrada

const PLANETA = { x: 130, y: 82, r: 348 };
const LUA = { x: 560, y: 395, r: 88 };
const LUA_MENOR = { x: 330, y: 712, r: 56 };
const ROLAGEM = 0.49; // inclinação do anel
const LUZ = { x: 0.62, y: 0.62, z: 0.48 }; // de onde vem a luz

let mouseX = 0, mouseY = 0, camX = 0, camY = 0;
let giro = 0, impulso = 0;

/* ---------- Pontos sorteados uma vez só ---------- */

function sortear(min, max) {
    return min + Math.random() * (max - min);
}

// Espalha os pontos por igual na esfera (espiral de Fibonacci)
const pontos = [];
const TOTAL = 6500;
for (let i = 0; i < TOTAL; i++) {
    const y = 1 - (2 * (i + 0.5)) / TOTAL;
    const r = Math.sqrt(1 - y * y);
    const x = Math.cos(i * 2.399963) * r;
    const z = Math.sin(i * 2.399963) * r;
    const relevo = Math.sin(5 * x + 1 + 2 * Math.sin(3 * y)) + Math.sin(6 * y + 3 * z) + Math.sin(5 * z - 3 * x);
    const continente = relevo > 0.4;
    if (!continente && i % 2) continue; // no mar bastam metade dos pontos
    pontos.push({ x, y, z, continente, longe: sortear(0.6, 2.6), atraso: sortear(0, 0.35) });
}

const poeira = [];
for (let i = 0; i < 1500; i++) {
    const faixa = Math.random() < 0.6 ? sortear(1.4, 1.52) : sortear(1.57, 1.66);
    poeira.push({ angulo: sortear(0, Math.PI * 2), faixa, altura: sortear(-0.012, 0.012), r: sortear(0.6, 2), brilho: sortear(0.35, 1) });
}

const estrelas = [];
for (let i = 0; i < 170; i++) {
    estrelas.push({ x: sortear(-900, 900), y: sortear(-900, 900), z: sortear(0.15, 2) });
}

function criarCrateras(quantidade) {
    const lista = [];
    for (let i = 0; i < quantidade; i++) {
        const y = 1 - (2 * (i + 0.5)) / quantidade;
        const r = Math.sqrt(1 - y * y);
        lista.push({ x: Math.cos(i * 2.4) * r, y, z: Math.sin(i * 2.4) * r, r: sortear(0.07, 0.24) });
    }
    return lista;
}
const crateras = criarCrateras(26);
const craterasMenor = criarCrateras(18);

/* ---------- Desenho ---------- */

function circulo(x, y, r, cor) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = cor;
    ctx.fill();
}

// Pontos minúsculos viram quadradinhos: ninguém nota e é bem mais leve que círculos
function ponto(x, y, r, cor) {
    if (r > 1.4) {
        circulo(x, y, r, cor);
    } else {
        ctx.fillStyle = cor;
        ctx.fillRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
    }
}

function brilho(x, y, dentro, fora, cor, forca) {
    const luz = ctx.createRadialGradient(x, y, dentro, x, y, fora);
    luz.addColorStop(0, "rgba(" + cor + ", " + forca + ")");
    luz.addColorStop(1, "rgba(" + cor + ", 0)");
    circulo(x, y, fora, luz);
}

// Estrelas vindo na nossa direção; na entrada do login viram riscos de luz
const emCodigo = tela.dataset.pontos === "codigo"; // telas de verificação: 0 e 1 no lugar das estrelas

function desenharEstrelas(passo, velocidade) {
    ctx.textAlign = "center";
    ctx.lineCap = "round";
    for (const e of estrelas) {
        e.z -= velocidade * passo;
        if (e.z < 0.15) {
            e.x = sortear(-900, 900);
            e.y = sortear(-900, 900);
            e.z = 2;
        }
        const zAntes = e.z + Math.min(velocidade * 0.05, 0.4);
        const x = 450 + (e.x + camX * 60) / e.z;
        const y = 420 + (e.y + camY * 60) / e.z;
        ctx.globalAlpha = Math.min(1, (2 - e.z) * 1.5) * 0.75;
        if (emCodigo) {
            ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 1.5);
            e.digito = e.digito || (Math.random() < 0.5 ? "0" : "1");
            if (Math.random() < passo * 0.4) e.digito = e.digito === "0" ? "1" : "0";
            ctx.fillStyle = "#7dffb0";
            ctx.font = "700 " + Math.min(40, 17 / e.z) + "px monospace";
            ctx.fillText(e.digito, x, y);
            continue;
        }
        ctx.strokeStyle = "#dfe6ff";
        ctx.lineWidth = Math.min(3, 1.5 / e.z);
        ctx.beginPath();
        ctx.moveTo(450 + (e.x + camX * 60) / zAntes, 420 + (e.y + camY * 60) / zAntes);
        ctx.lineTo(x, y + 0.01);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

// Metade de trás (frente = false) é desenhada antes do planeta; a outra, depois
function desenharAnel(tempo, chegada, frente) {
    const cos = Math.cos(ROLAGEM), sen = Math.sin(ROLAGEM);
    const abertura = 0.2 + camY * 0.12;
    const abrir = nascimento ? 1 + (1 - chegada) * 1.2 : 1;
    for (const p of poeira) {
        const a = p.angulo + tempo * 0.16 / p.faixa + (1 - chegada) * 2;
        const fundo = Math.sin(a);
        if (fundo > 0 !== frente) continue;
        const d = PLANETA.r * p.faixa * abrir;
        const u = Math.cos(a) * d;
        const v = fundo * d * abertura + p.altura * PLANETA.r;
        const perto = 1 + fundo * 0.35; // maior quando está mais perto
        ctx.globalAlpha = p.brilho * chegada * (0.65 + fundo * 0.3);
        ponto(u * cos - v * sen, u * sen + v * cos, p.r * perto, "#cbd8ff");
    }
    ctx.globalAlpha = 1;
}

// Satélite pequeno que corre pelo anel e some atrás do planeta
function desenharSatelite(tempo, chegada, frente) {
    const a = tempo * 0.45 - 0.9;
    const fundo = Math.sin(a);
    if (fundo > 0 !== frente) return;
    const cos = Math.cos(ROLAGEM), sen = Math.sin(ROLAGEM);
    const abertura = 0.2 + camY * 0.12;
    for (let i = 14; i >= 0; i--) { // rastro
        const b = a - i * 0.022;
        const u = Math.cos(b) * PLANETA.r * 1.54;
        const v = Math.sin(b) * PLANETA.r * 1.54 * abertura;
        const x = u * cos - v * sen, y = u * sen + v * cos;
        const r = (8 + 3 * fundo) * (1 - i / 16);
        ctx.globalAlpha = chegada * (i === 0 ? 1 : 0.22 * (1 - i / 15));
        if (i === 0) brilho(x, y, 0, r * 4, "92, 203, 240", 0.6);
        circulo(x, y, r, i === 0 ? "#dff7ff" : "#5ccbf0");
    }
    ctx.globalAlpha = 1;
}

// O corpo e o brilho do planeta não mudam: desenha uma vez, guarda e reaproveita
let corpoPronto = null;
function prepararCorpo() {
    const R = PLANETA.r, meio = R * 1.25;
    const escala = tela.width / 900;
    corpoPronto = document.createElement("canvas");
    corpoPronto.width = corpoPronto.height = Math.ceil(meio * 2 * escala);
    const pincel = corpoPronto.getContext("2d");
    pincel.scale(escala, escala);
    pincel.translate(meio, meio);

    const luz = pincel.createRadialGradient(0, 0, R * 0.93, 0, 0, R * 1.22);
    luz.addColorStop(0, "rgba(70, 185, 220, 0.5)");
    luz.addColorStop(1, "rgba(70, 185, 220, 0)");
    pincel.fillStyle = luz;
    pincel.fillRect(-meio, -meio, meio * 2, meio * 2);

    const corpo = pincel.createRadialGradient(R * 0.75, R * 0.75, 0, R * 0.2, R * 0.2, R * 1.3);
    corpo.addColorStop(0, "#58c6e6");
    corpo.addColorStop(0.28, "#3579b4");
    corpo.addColorStop(0.62, "#29307c");
    corpo.addColorStop(1, "#1a1450");
    pincel.fillStyle = corpo;
    pincel.beginPath();
    pincel.arc(0, 0, R, 0, Math.PI * 2);
    pincel.fill();
}

function desenharPlaneta(chegada) {
    const R = PLANETA.r;
    const solido = nascimento ? Math.pow(chegada, 4) : 1; // no cadastro o corpo aparece por último

    ctx.globalAlpha = solido;
    ctx.drawImage(corpoPronto, -R * 1.25, -R * 1.25, R * 2.5, R * 2.5);
    if (impulso > 0.05) brilho(0, 0, R * 0.96, R * 1.25, "92, 203, 240", impulso * 0.35);

    const ry = giro + camX * 0.5;
    const rx = 0.35 + camY * 0.35;
    const cosY = Math.cos(ry), senY = Math.sin(ry);
    const cosX = Math.cos(rx), senX = Math.sin(rx);

    for (const p of pontos) {
        // Gira o ponto na horizontal e depois na vertical
        const x = p.x * cosY + p.z * senY;
        const z1 = p.z * cosY - p.x * senY;
        const y = p.y * cosX - z1 * senX;
        const z = p.y * senX + z1 * cosX;
        if (z < 0 && chegada === 1) continue; // está atrás do planeta

        let px = x * R, py = y * R, visivel = 1;
        if (nascimento && chegada < 1) {
            // Poeira em espiral que vai se juntando na esfera
            const c = Math.max(0, Math.min(1, (chegada - p.atraso) / (1 - p.atraso)));
            const falta = 1 - c;
            const volta = falta * 2.6;
            const d = 1 + falta * p.longe;
            const ex = px * d, ey = py * d;
            px = ex * Math.cos(volta) - ey * Math.sin(volta);
            py = ex * Math.sin(volta) + ey * Math.cos(volta);
            visivel = z < 0 ? falta : 1;
        } else if (z < 0) {
            continue;
        }

        if (px < -PLANETA.x - 90 || py < -PLANETA.y - 90) continue; // fora da tela

        const luz = Math.max(0, x * LUZ.x + y * LUZ.y + z * LUZ.z);
        const forca = p.continente ? 0.35 + 0.65 * luz : 0.14 + 0.2 * luz;
        ctx.globalAlpha = Math.min(1, forca + impulso * 0.25) * visivel;
        const tamanho = (p.continente ? 2.5 : 1.1) * (0.55 + 0.45 * Math.abs(z));
        ponto(px, py, tamanho, p.continente ? (luz > 0.55 ? "#d3f6ff" : "#7fd6f5") : "#a5b4fc");
    }
    ctx.globalAlpha = 1;
}

function desenharLua(lua, lista, rotacao, cores) {
    const r = lua.r;
    brilho(0, 0, r * 0.7, r * 1.9, "160, 75, 224", 0.5);

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    const corpo = ctx.createRadialGradient(r * 0.5, r * 0.6, 0, r * 0.1, r * 0.1, r * 1.25);
    corpo.addColorStop(0, cores[0]);
    corpo.addColorStop(0.45, cores[1]);
    corpo.addColorStop(1, cores[2]);
    circulo(0, 0, r, corpo);

    // As crateras giram junto e achatam perto da borda, como numa bola de verdade
    const cos = Math.cos(rotacao), sen = Math.sin(rotacao);
    for (const c of lista) {
        const x = c.x * cos + c.z * sen;
        const z = c.z * cos - c.x * sen;
        if (z < 0.05) continue;
        const direcao = Math.atan2(c.y, x);
        ctx.globalAlpha = 0.5 * Math.min(1, z * 2);
        ctx.fillStyle = cores[3];
        ctx.beginPath();
        ctx.ellipse(x * r, c.y * r, c.r * r * z, c.r * r, direcao, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.35 * Math.min(1, z * 2); // borda iluminada
        ctx.strokeStyle = cores[0];
        ctx.lineWidth = r * 0.02;
        ctx.beginPath();
        ctx.ellipse(x * r, c.y * r, c.r * r * z, c.r * r, direcao, -direcao - 0.4, -direcao + 1.9);
        ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
}

// Estrela cadente de tempos em tempos
let cadente = null, proximaCadente = 3.5;
function desenharCadente(tempo) {
    if (!cadente && tempo > proximaCadente) {
        cadente = { x: sortear(420, 640), y: sortear(20, 160), inicio: tempo };
    }
    if (!cadente) return;
    const t = (tempo - cadente.inicio) / 0.9;
    if (t >= 1) {
        cadente = null;
        proximaCadente = tempo + sortear(3, 7);
        return;
    }
    const x = cadente.x + t * 260, y = cadente.y + t * 300;
    const risco = ctx.createLinearGradient(x - 90, y - 104, x, y);
    risco.addColorStop(0, "rgba(255, 255, 255, 0)");
    risco.addColorStop(1, "rgba(255, 255, 255, 0.9)");
    ctx.globalAlpha = Math.sin(t * Math.PI);
    ctx.strokeStyle = risco;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 90, y - 104);
    ctx.lineTo(x, y);
    ctx.stroke();
    circulo(x, y, 3, "#ffffff");
    ctx.globalAlpha = 1;
}

/* ---------- Foguete: sai debaixo do texto, pousa na lua e gira junto com ela ---------- */

let legenda = null; // o texto vem depois deste script na página, então é buscado ao desenhar
const VIAGEM = 11; // segundos de voo; a parte final é a mais lenta
const GIRO_DA_LUA = 0.22;
const POUSO = { altura: -0.72, giro: -0.35 }; // lugar da lua onde ele desce
const GRANDE = 1.7;

// Um ponto da superfície da lua, visto de frente. z negativo está do lado de trás
function chaoDaLua(giro) {
    const raio = Math.sqrt(1 - POUSO.altura * POUSO.altura);
    return { x: Math.sin(giro) * raio, y: POUSO.altura, z: Math.cos(giro) * raio };
}

function suavizar(n) {
    const v = Math.max(0, Math.min(n, 1));
    return v * v * (3 - 2 * v);
}

function curva(a, b, c, d, v) {
    const w = 1 - v;
    const eixo = (e) => w * w * w * a[e] + 3 * w * w * v * b[e] + 3 * w * v * v * c[e] + v * v * v * d[e];
    return { x: eixo("x"), y: eixo("y") };
}

// Caminho em duas curvas: do texto até o lado da lua, e dali por cima até o chão
function tracarCaminho(lua, chao) {
    const texto = legenda.getBoundingClientRect();
    const area = tela.getBoundingClientRect();
    const escala = 900 / area.width;
    const inicio = { x: (texto.left - area.left) * escala + 4, y: (texto.bottom - area.top) * escala + 34 };
    const lado = { x: lua.x + LUA.r + 85, y: lua.y - 10 };
    const fora = Math.hypot(chao.x, chao.y);
    const pe = LUA.r + 11 * GRANDE; // o corpo fica acima do chão, apoiado nas asas
    const fim = { x: lua.x + chao.x * pe, y: lua.y + chao.y * pe };
    const alto = { x: fim.x + (chao.x / fora) * 130, y: fim.y + (chao.y / fora) * 130 };

    const pontos = [];
    for (let i = 0; i <= 70; i++) {
        pontos.push(curva(inicio, { x: inicio.x + 330, y: inicio.y + 70 }, { x: lado.x, y: lado.y + 230 }, lado, i / 70));
    }
    for (let i = 1; i <= 50; i++) {
        pontos.push(curva(lado, { x: lado.x, y: lado.y - 130 }, alto, fim, i / 50));
    }
    // Distância percorrida até cada ponto, para a velocidade não mudar entre as curvas
    let total = 0;
    pontos.forEach(function (p, i) {
        if (i) total += Math.hypot(p.x - pontos[i - 1].x, p.y - pontos[i - 1].y);
        p.distancia = total;
    });
    return { pontos, total, ladoEm: pontos[70].distancia / total };
}

function desenharRastro(pontos, lugar, transparencia) {
    ctx.save();
    ctx.globalAlpha = transparencia;
    ctx.lineCap = "round";
    ctx.lineWidth = 3;
    ctx.setLineDash([0.1, 13]);
    ctx.strokeStyle = "#bec4ff";
    ctx.beginPath();
    for (const p of pontos) {
        if (p.distancia > lugar.distancia) break;
        ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
}

// "volta" é o quanto ele girou em pé: as asas e a janela mudam de lado como num objeto 3D
function desenharCorpoDoFoguete(x, y, angulo, comprimento, volta, fogo) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angulo);
    ctx.scale(GRANDE * comprimento, GRANDE);
    if (fogo > 0.02) {
        ctx.fillStyle = "#7fd6f5";
        ctx.beginPath();
        ctx.moveTo(-9, -3);
        ctx.quadraticCurveTo(-9 - fogo * 13, 0, -9, 3);
        ctx.fill();
    }
    const asa = function (frente) {
        for (let i = 0; i < 4; i++) {
            const a = volta + Math.PI / 4 + (i * Math.PI) / 2;
            if (Math.cos(a) > 0 !== frente) continue;
            const lado = Math.sin(a) * 10;
            ctx.fillStyle = frente ? "#818cf8" : "#4f46b5";
            ctx.beginPath();
            ctx.moveTo(1, lado * 0.45);
            ctx.lineTo(-11, lado);
            ctx.lineTo(-8, lado * 0.3);
            ctx.fill();
        }
    };
    asa(false);
    const casco = ctx.createLinearGradient(0, -7, 0, 7);
    casco.addColorStop(0, "#9d94cf");
    casco.addColorStop(0.55, "#efecff");
    casco.addColorStop(1, "#ffffff");
    ctx.fillStyle = casco;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.quadraticCurveTo(5, -8, -9, -4.5);
    ctx.lineTo(-9, 4.5);
    ctx.quadraticCurveTo(5, 8, 15, 0);
    ctx.fill();
    if (Math.cos(volta) > 0.05) {
        ctx.fillStyle = "#4f46e5";
        ctx.beginPath();
        ctx.ellipse(3, Math.sin(volta) * 4.6, 2.5, 2.5 * Math.cos(volta), 0, 0, Math.PI * 2);
        ctx.fill();
    }
    asa(true);
    ctx.restore();
}

// É chamada duas vezes: antes da lua (parte de trás) e depois dela (parte da frente)
function desenharFoguete(tempo, lua, frente) {
    legenda = legenda || document.querySelector(".legenda");
    const partida = DURACAO + 0.4;
    if (!legenda || !legenda.offsetWidth || tempo < partida) return; // no celular a legenda fica escondida

    const t = (tempo - partida) / VIAGEM;
    const parado = Math.max(0, tempo - partida - VIAGEM); // segundos desde o pouso
    const alvo = chaoDaLua(POUSO.giro);

    if (frente) {
        const { pontos, total, ladoEm } = tracarCaminho(lua, alvo);
        const v = 1 - Math.pow(1 - suavizar(t), 1.4); // acelera no começo e freia bem antes do chão
        let i = 1;
        while (i < pontos.length - 1 && pontos[i].distancia < v * total) i++;
        const a = pontos[i - 1], b = pontos[i];
        const entre = Math.min((v * total - a.distancia) / (b.distancia - a.distancia), 1);
        const lugar = { x: a.x + (b.x - a.x) * entre, y: a.y + (b.y - a.y) * entre, distancia: v * total };
        desenharRastro(pontos, lugar, 0.55 - 0.35 * suavizar(parado / 3));

        if (t < 1) {
            // Ao passar do lado da lua, para de seguir a curva e desce de ré, com o bico para fora
            const rumo = Math.atan2(b.y - a.y, b.x - a.x);
            const dePe = Math.atan2(alvo.y, alvo.x);
            const vira = suavizar((v - ladoEm + 0.04) / 0.16);
            const noLado = -Math.PI / 2;
            const angulo = v < ladoEm ? rumo + (noLado - rumo) * vira : noLado + (dePe - noLado) * vira;
            const achatar = 1 + (Math.hypot(alvo.x, alvo.y) - 1) * suavizar((v - 0.8) / 0.2);
            const fogo = (0.85 + Math.sin(tempo * 40) * 0.15) * (1 - suavizar((t - 0.93) / 0.07));
            desenharCorpoDoFoguete(lugar.x, lugar.y, angulo, achatar, 0, fogo);
            return;
        }
    }
    if (t < 1) return;

    // Pousado: preso ao chão da lua, gira com as crateras, some atrás e volta
    const volta = parado * GIRO_DA_LUA;
    const chao = chaoDaLua(POUSO.giro + volta);
    if (chao.z >= 0 !== frente) return;
    const x = lua.x + chao.x * LUA.r, y = lua.y + chao.y * LUA.r;
    const angulo = Math.atan2(chao.y, chao.x);

    if (frente) {
        ctx.save(); // sombra no chão
        ctx.globalAlpha = 0.35 * Math.min(1, chao.z * 3);
        ctx.fillStyle = "#2a1147";
        ctx.beginPath();
        ctx.ellipse(x, y, 15 * Math.max(chao.z, 0.15), 15, angulo, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    if (parado < 1.6) { // poeira que sobe no pouso
        const p = parado / 1.6;
        for (let i = 0; i < 8; i++) {
            const lado = (i % 2 ? 1 : -1) * (8 + i * 2.5) * (0.4 + p * 1.6);
            ctx.globalAlpha = (1 - p) * 0.4;
            circulo(x + lado, y - Math.sin(p * Math.PI * 0.6) * (4 + (i % 3) * 5), 2 + p * 4, "#d9c6ea");
        }
        ctx.globalAlpha = 1;
    }
    const altura = Math.hypot(chao.x, chao.y);
    const base = 11 * GRANDE * altura;
    desenharCorpoDoFoguete(x + Math.cos(angulo) * base, y + Math.sin(angulo) * base, angulo, altura, volta, 0);
}

// Coloca um corpo no lugar dele. "perto" muda quanto ele se move com o mouse
function posicionar(corpo, perto, zoom, desenho) {
    ctx.save();
    ctx.translate(450, 420);
    ctx.scale(zoom, zoom);
    ctx.translate(corpo.x - 450 - camX * perto, corpo.y - 420 - camY * perto);
    desenho();
    ctx.restore();
}

function desenhar(tempo, passo) {
    const t = Math.min(tempo / DURACAO, 1);
    const chegada = nascimento ? 1 - Math.pow(1 - t, 2.2) : 1 - Math.pow(1 - t, 4);
    const zoom = nascimento ? 1 : 0.12 + 0.88 * chegada; // login: a câmera chega no planeta
    const aparecer = Math.min(1, tempo / 0.5);

    ctx.clearRect(0, 0, 900, 928);
    desenharEstrelas(passo, 0.035 + (nascimento ? 0 : 3 * Math.pow(1 - t, 2)));
    desenharCadente(tempo);

    tela.style.opacity = aparecer;
    posicionar(PLANETA, 14, zoom, function () {
        desenharAnel(tempo, chegada, false);
        desenharSatelite(tempo, chegada, false);
        desenharPlaneta(chegada);
        desenharAnel(tempo, chegada, true);
        desenharSatelite(tempo, chegada, true);
    });

    // As luas flutuam devagar; no cadastro elas crescem depois do planeta
    const crescer = nascimento ? Math.max(0.001, 1 - Math.pow(1 - Math.max(0, Math.min((tempo - 1.6) / 1.4, 1)), 3)) : 1;
    const menor = { x: LUA_MENOR.x + Math.cos(tempo * 0.4) * 8, y: LUA_MENOR.y + Math.sin(tempo * 0.5) * 8 };
    posicionar(menor, 30, zoom, function () {
        ctx.scale(crescer, crescer);
        desenharLua(LUA_MENOR, craterasMenor, -tempo * 0.3, ["#c07ab8", "#5a2470", "#220540", "#1d0338"]);
    });
    const maior = { x: LUA.x + Math.sin(tempo * 0.35) * 12, y: LUA.y + Math.cos(tempo * 0.45) * 10 };
    const lugarDaLua = { x: maior.x - camX * 46, y: maior.y - camY * 46 };
    desenharFoguete(tempo, lugarDaLua, false);
    posicionar(maior, 46, zoom, function () {
        ctx.scale(crescer, crescer);
        desenharLua(LUA, crateras, tempo * GIRO_DA_LUA, ["#f0dcf5", "#a57cc4", "#43206f", "#5b2f86"]);
    });
    desenharFoguete(tempo, lugarDaLua, true);
}

/* ---------- Animação ---------- */

function ajustarTamanho() {
    const escala = Math.min(window.devicePixelRatio || 1, 2);
    tela.width = tela.clientWidth * escala;
    tela.height = tela.clientHeight * escala;
    ctx.setTransform(tela.width / 900, 0, 0, tela.height / 928, 0, 0);
    prepararCorpo();
}

let inicio = null, anterior = 0;
function animar(agora) {
    if (inicio === null) inicio = anterior = agora;
    const passo = Math.min((agora - anterior) / 1000, 0.05);
    anterior = agora;

    camX += (mouseX - camX) * 0.05;
    camY += (mouseY - camY) * 0.05;
    impulso *= Math.pow(0.15, passo); // o impulso vai perdendo força
    giro += passo * (0.12 + impulso * 0.9);

    desenhar((agora - inicio) / 1000, passo);
    requestAnimationFrame(animar);
}

// Quem desativa animações no sistema continua vendo a arte parada
if (!semMovimento) {
    tela.parentElement.classList.add("animada");
    ajustarTamanho();
    window.addEventListener("resize", ajustarTamanho);
    window.addEventListener("pointermove", function (evento) {
        mouseX = evento.clientX / window.innerWidth - 0.5;
        mouseY = evento.clientY / window.innerHeight - 0.5;
    });
    // Cada letra digitada dá um empurrão no planeta (só percebe que digitou, não lê o texto)
    document.addEventListener("input", function () {
        impulso = Math.min(1, impulso + 0.3);
    });
    requestAnimationFrame(animar);
}
