const botao = document.querySelector(".mostrar");
const senhas = document.querySelectorAll(".campo-senha .campo"); // o botão mostra todas de uma vez

if (botao) {
    botao.addEventListener("click", function () {
        const escondida = senhas[0].type === "password";
        senhas.forEach(function (senha) {
            senha.type = escondida ? "text" : "password";
        });
        botao.textContent = escondida ? "Ocultar" : "Mostrar";
    });
}

// Contagem regressiva: o Python escreve "Espere 300 segundos" e aqui vira 5m, 4m 59s... 59s
function formatarTempo(total) {
    const minutos = Math.floor(total / 60), segundos = total % 60;
    if (!minutos) return segundos + "s";
    return segundos ? minutos + "m " + segundos + "s" : minutos + "m";
}

document.querySelectorAll(".mensagem").forEach(function (aviso) {
    const original = aviso.textContent.trim();
    const achado = original.match(/Espere (\d+) segundos/);
    if (!achado) return;

    const fim = Date.now() + Number(achado[1]) * 1000; // pela hora, para não atrasar em aba escondida
    function atualizar() {
        const faltam = Math.ceil((fim - Date.now()) / 1000);
        if (faltam > 0) {
            aviso.textContent = original.replace(achado[0], "Espere " + formatarTempo(faltam));
        } else {
            clearInterval(relogio);
            aviso.textContent = original.includes("código") ? "Pronto, já pode pedir outro código." : "Pronto, já pode tentar de novo.";
            aviso.classList.replace("erro", "sucesso"); // de vermelho para verde
        }
    }
    const relogio = setInterval(atualizar, 250);
    atualizar();
});
