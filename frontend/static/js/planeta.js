// Planeta 3D da dashboard: pontos em uma esfera, um anel e uma lua em órbita.
const tela = document.querySelector("#planeta");
const ctx = tela.getContext("2d");
const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TOTAL = 1500;
const ROLAGEM = -0.3; // inclinação do anel
let largura, altura, raio;
let mouseX = 0, mouseY = 0, giroX = 0, giroY = 0;

// Espalha os pontos por igual na esfera (espiral de Fibonacci)
const pontos = [];
for (let i = 0; i < TOTAL; i++) {
    const y = 1 - (2 * (i + 0.5)) / TOTAL;
    const r = Math.sqrt(1 - y * y);
    const angulo = i * 2.399963;
    const x = Math.cos(angulo) * r;
    const z = Math.sin(angulo) * r;
    const relevo = Math.sin(3 * x + 1) + Math.sin(4 * y + 2 * z) + Math.sin(3 * z - 2 * x);
    pontos.push({ x, y, z, continente: relevo > 0.5, longe: 0.5 + Math.random() * 2 });
}

function ajustarTamanho() {
    const escala = Math.min(window.devicePixelRatio || 1, 2);
    largura = tela.clientWidth;
    altura = tela.clientHeight;
    tela.width = largura * escala;
    tela.height = altura * escala;
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    raio = Math.min(largura * 0.4, altura * 0.38);
}

function circulo(x, y, r, cor) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = cor;
    ctx.fill();
}

// Metade do anel: a de trás é desenhada antes do planeta, a da frente depois
function anel(tamanho, inicio, cor) {
    ctx.beginPath();
    ctx.ellipse(0, 0, raio * tamanho, raio * tamanho * 0.28, ROLAGEM, inicio, inicio + Math.PI);
    ctx.strokeStyle = cor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
}

function lua(angulo) {
    const a = Math.cos(angulo) * raio * 1.3;
    const b = Math.sin(angulo) * raio * 1.3 * 0.28;
    const x = a * Math.cos(ROLAGEM) - b * Math.sin(ROLAGEM);
    const y = a * Math.sin(ROLAGEM) + b * Math.cos(ROLAGEM);
    const r = raio * 0.075 * (1 + 0.3 * Math.sin(angulo)); // maior quando está perto

    const brilho = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 3);
    brilho.addColorStop(0, "rgba(160, 75, 224, 0.55)");
    brilho.addColorStop(1, "rgba(160, 75, 224, 0)");
    circulo(x, y, r * 3, brilho);

    const cor = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    cor.addColorStop(0, "#4a2378");
    cor.addColorStop(0.6, "#a57cc4");
    cor.addColorStop(1, "#ead2f0");
    circulo(x, y, r, cor);
}

function planeta(tempo, chegada) {
    const luz = ctx.createRadialGradient(0, 0, raio * 0.9, 0, 0, raio * 1.35);
    luz.addColorStop(0, "rgba(99, 90, 240, " + 0.35 * chegada + ")");
    luz.addColorStop(1, "rgba(99, 90, 240, 0)");
    circulo(0, 0, raio * 1.35, luz);

    // Corpo escuro com luz vindo de baixo, à direita, para dar volume
    const corpo = ctx.createRadialGradient(raio * 0.55, raio * 0.6, 0, 0, 0, raio * 1.1);
    corpo.addColorStop(0, "#3d3a9e");
    corpo.addColorStop(0.55, "#1f1050");
    corpo.addColorStop(1, "#140830");
    ctx.globalAlpha = 0.95 * chegada;
    circulo(0, 0, raio, corpo);

    const ry = tempo * 0.25 + giroY;
    const rx = 0.35 + giroX;
    const cosY = Math.cos(ry), senY = Math.sin(ry);
    const cosX = Math.cos(rx), senX = Math.sin(rx);

    for (const p of pontos) {
        // Gira o ponto na horizontal e depois na vertical
        const x = p.x * cosY + p.z * senY;
        const z1 = p.z * cosY - p.x * senY;
        const y = p.y * cosX - z1 * senX;
        const z = p.y * senX + z1 * cosX;
        if (z < 0 && chegada === 1) continue; // está atrás do planeta

        // Mais forte na borda e mais suave no centro, onde fica o nome
        const borda = 1 - Math.abs(z);
        const distancia = raio * (1 + (1 - chegada) * p.longe);
        ctx.globalAlpha = chegada * (0.3 + 0.7 * borda) * (p.continente ? 1 : 0.5);
        circulo(x * distancia, y * distancia, raio * (p.continente ? 0.0085 : 0.005), p.continente ? "#5ccbf0" : "#818cf8");
    }
    ctx.globalAlpha = 1;
}

function desenhar(tempo, chegada) {
    ctx.clearRect(0, 0, largura, altura);
    ctx.save();
    ctx.translate(largura / 2, altura / 2);

    const angulo = tempo * 0.5 + 0.6;
    const luaNaFrente = Math.sin(angulo) > 0;
    const corAnel = "rgba(203, 216, 255, " + 0.45 * chegada + ")";

    ctx.globalAlpha = chegada;
    anel(1.3, Math.PI, corAnel);
    anel(1.42, Math.PI, corAnel);
    if (!luaNaFrente) lua(angulo);
    planeta(tempo, chegada);
    ctx.globalAlpha = chegada;
    anel(1.3, 0, corAnel);
    anel(1.42, 0, corAnel);
    if (luaNaFrente) lua(angulo);

    ctx.restore();
}

let inicio = null;
function animar(agora) {
    if (inicio === null) inicio = agora;
    const tempo = (agora - inicio) / 1000;
    const chegada = 1 - Math.pow(1 - Math.min(tempo / 1.8, 1), 3); // pontos se juntando

    giroY += (mouseX * 0.5 - giroY) * 0.05;
    giroX += (mouseY * 0.35 - giroX) * 0.05;
    desenhar(tempo, chegada);
    requestAnimationFrame(animar);
}

ajustarTamanho();
window.addEventListener("resize", function () {
    ajustarTamanho();
    if (semMovimento) desenhar(0, 1);
});

if (semMovimento) {
    desenhar(0, 1);
} else {
    window.addEventListener("pointermove", function (evento) {
        mouseX = evento.clientX / window.innerWidth - 0.5;
        mouseY = evento.clientY / window.innerHeight - 0.5;
    });
    requestAnimationFrame(animar);
}
