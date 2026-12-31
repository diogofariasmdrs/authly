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

// Contagem regressiva do aviso "Espere 40 segundos..."
document.querySelectorAll(".mensagem").forEach(function (aviso) {
    const achado = aviso.textContent.match(/Espere (\d+)s/);
    if (!achado) return;

    const fim = Date.now() + Number(achado[1]) * 1000; // pela hora, para não atrasar em aba escondida
    const relogio = setInterval(function () {
        const faltam = Math.ceil((fim - Date.now()) / 1000);
        if (faltam > 0) {
            aviso.textContent = "Espere " + faltam + (faltam === 1 ? "s" : "s") + " para pedir outro código.";
        } else {
            clearInterval(relogio);
            aviso.textContent = "Pronto, já pode pedir outro código.";
            aviso.classList.replace("erro", "sucesso"); // de vermelho para verde
        }
    }, 250);
});
