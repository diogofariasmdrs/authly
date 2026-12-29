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
