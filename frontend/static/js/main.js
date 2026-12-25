const botao = document.querySelector(".mostrar");
const senha = document.querySelector("#senha");

if (botao) {
    botao.addEventListener("click", function () {
        const escondida = senha.type === "password";
        senha.type = escondida ? "text" : "password";
        botao.textContent = escondida ? "Ocultar" : "Mostrar";
    });
}
