// Astronauta 3D acima do formulário. Ele acena, segue o mouse e o que você digita,
// e tapa os olhos na hora da senha.
// A forma é calculada na placa de vídeo (WebGL): para cada pixel, o "shader" abaixo
// descobre qual parte do boneco está ali e como a luz bate nela.
// Fica dentro de uma função para os nomes não baterem com os do espaco.js.
(function () {
    const tela = document.querySelector("#emblema");
    const gl = tela.getContext("webgl", { premultipliedAlpha: true });
    if (!gl) {
        tela.style.display = "none"; // navegador sem WebGL: fica sem o boneco
        return;
    }

    const semMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cadastro = tela.dataset.tela === "cadastro";
    const senha = document.querySelector("#senha");
    const erro = document.querySelector(".mensagem.erro");

    /* ---------- Shader: o desenho do boneco ---------- */

    const VERTICES = "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }";

    const PIXELS = `
    precision highp float;
    uniform vec2 uTela;
    uniform vec2 uGiro;      // rotação do corpo
    uniform vec2 uOlhar;     // para onde os olhos apontam
    uniform float uAberto;   // olhos abertos (1) ou piscando (0)
    uniform float uTempo;
    uniform float uChegada;
    uniform float uCadastro;
    uniform vec3 uCotoveloE, uMaoE, uCotoveloD, uMaoD;

    float juntar(float a, float b, float k) {
        float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
        return mix(b, a, h) - k * h * (1.0 - h);
    }
    float capsula(vec3 p, vec3 a, vec3 b, float r) {
        vec3 pa = p - a, ba = b - a;
        return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
    }
    float caixa(vec3 p, vec3 b, float r) {
        vec3 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }
    float elipse(vec3 p, vec3 r) {
        float k = length(p / r);
        return k * (k - 1.0) / max(length(p / (r * r)), 0.0001);
    }
    mat2 girar(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }

    vec2 menor(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

    // Distância até o boneco e o material: 1 traje, 2 detalhe roxo, 3 capacete, 4 luz
    vec2 mapa(vec3 p) {
        // Capacete e "fones"
        vec2 d = vec2(length(p - vec3(0.0, 0.47, 0.0)) - 0.6, 3.0);
        vec3 f = p - vec3(0.0, 0.47, 0.0);
        f.x = abs(f.x) - 0.6;
        d = menor(d, vec2(caixa(f, vec3(0.08, 0.17, 0.17), 0.08), 2.0));

        // Tronco, pernas e braços se fundem num traje só
        float t = elipse(p - vec3(0.0, -0.42, 0.0), vec3(0.37, 0.42, 0.29));
        vec3 s = vec3(abs(p.x), p.yz);
        float balanco = sign(p.x) * sin(uTempo * 1.4) * 0.06;
        t = juntar(t, capsula(s, vec3(0.16, -0.66, 0.0), vec3(0.2, -0.96, balanco), 0.13), 0.08);
        t = juntar(t, capsula(p, vec3(-0.3, -0.22, 0.0), uCotoveloE, 0.115), 0.07);
        t = juntar(t, capsula(p, vec3(0.3, -0.22, 0.0), uCotoveloD, 0.115), 0.07);
        t = juntar(t, capsula(p, uCotoveloE, uMaoE, 0.105), 0.03);
        t = juntar(t, capsula(p, uCotoveloD, uMaoD, 0.105), 0.03);
        d = menor(d, vec2(t, 1.0));

        // Luvas, botas, gola e mochila
        float r = min(length(p - uMaoE), length(p - uMaoD)) - 0.155;
        r = min(r, elipse(s - vec3(0.21, -1.04, 0.05 + balanco), vec3(0.16, 0.12, 0.2)));
        vec3 g = p - vec3(0.0, -0.07, 0.0);
        r = min(r, length(vec2(length(g.xz) - 0.3, g.y)) - 0.075);
        r = min(r, caixa(p - vec3(0.0, -0.3, -0.36), vec3(0.36, 0.36, 0.14), 0.1));
        d = menor(d, vec2(r, 2.0));

        if (uCadastro > 0.5) {
            // Sinal de "+" flutuando: conta nova
            vec3 q = p - vec3(-1.12, 0.3 + sin(uTempo * 1.6) * 0.05, 0.1);
            q.xz *= girar(sin(uTempo * 0.9) * 0.7);
            float mais = min(caixa(q, vec3(0.26, 0.085, 0.085), 0.06), caixa(q, vec3(0.085, 0.26, 0.085), 0.06));
            d = menor(d, vec2(mais, 4.0));
        } else {
            // Luazinha em órbita
            float a = uTempo * 0.8;
            d = menor(d, vec2(length(p - vec3(cos(a) * 1.3, 0.05 - cos(a) * 0.25, sin(a) * 1.0)) - 0.1, 4.0));
        }
        return d;
    }

    vec3 normal(vec3 p) {
        vec2 e = vec2(0.002, -0.002);
        return normalize(e.xyy * mapa(p + e.xyy).x + e.yyx * mapa(p + e.yyx).x
                       + e.yxy * mapa(p + e.yxy).x + e.xxx * mapa(p + e.xxx).x);
    }

    vec3 pintar(vec3 p, vec3 rd, float material) {
        vec3 n = normal(p);
        vec3 luz = normalize(vec3(0.5, 0.75, 0.75));
        vec3 v = -rd, refl = reflect(rd, n);
        float difusa = clamp(dot(n, luz) * 0.6 + 0.4, 0.0, 1.0);
        float borda = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        float brilho = pow(clamp(dot(refl, luz), 0.0, 1.0), 40.0);
        float sombra = clamp(0.35 + 0.65 * mapa(p + n * 0.12).x / 0.12, 0.0, 1.0);

        vec3 cor = vec3(0.86, 0.86, 0.98);
        if (material > 1.5 && material < 2.5) cor = vec3(0.4, 0.36, 0.95);
        if (material > 3.5) {
            return vec3(0.3, 0.78, 0.95) * (0.65 + 0.5 * difusa) + brilho * 0.6 + borda * 0.4;
        }

        if (material > 2.5 && p.z > 0.0) {
            // Visor do capacete, com moldura, reflexo e olhos
            vec2 q = p.xy - vec2(0.0, 0.45);
            float forma = length(q / vec2(0.47, 0.37));
            if (forma < 1.0) {
                vec3 vidro = mix(vec3(0.05, 0.02, 0.16), vec3(0.17, 0.12, 0.45), clamp(q.y * 1.6 + 0.5, 0.0, 1.0));
                vidro += vec3(0.35, 0.25, 0.8) * borda;
                float janela = smoothstep(0.03, 0.0, abs(length(q - vec2(0.06, -0.1)) - 0.4) - 0.022)
                             * smoothstep(0.1, 0.2, q.y) * smoothstep(0.02, -0.1, q.x);
                vidro += janela * 0.55;
                vec2 o = q - uOlhar;
                o.x = abs(o.x) - 0.165;
                float olho = length(o / vec2(0.062, 0.115 * uAberto + 0.012));
                vidro = mix(vidro, vec3(0.55, 0.93, 1.0), smoothstep(1.12, 0.92, olho));
                vidro += vec3(0.1, 0.4, 0.6) * exp(-olho * 1.3) * 0.6;
                return vidro * smoothstep(1.0, 0.95, forma) + vec3(0.2, 0.17, 0.5) * smoothstep(0.95, 1.0, forma);
            }
            if (forma < 1.14) cor = vec3(0.4, 0.36, 0.95);
        }
        if (material < 1.5 && p.z > 0.15) {
            // Painel no peito
            vec2 q = abs(p.xy - vec2(0.0, -0.4)) - vec2(0.13, 0.075);
            float painel = length(max(q, 0.0)) - 0.02;
            if (painel < 0.0) cor = vec3(0.2, 0.16, 0.45);
            if (length(p.xy - vec2(-0.07, -0.4)) < 0.032) return vec3(0.4, 0.9, 1.0);
            if (length(p.xy - vec2(0.02, -0.4)) < 0.032) return vec3(0.75, 0.5, 1.0);
        }

        vec3 c = cor * (vec3(0.2, 0.17, 0.42) + vec3(0.88, 0.86, 0.82) * difusa) * mix(0.55, 1.0, sombra);
        c += brilho * 0.35;
        c += borda * mix(vec3(0.3, 0.75, 1.0), vec3(0.65, 0.35, 1.0), n.x * 0.5 + 0.5) * 0.6;
        return c;
    }

    void main() {
        vec2 uv = (gl_FragCoord.xy * 2.0 - uTela) / uTela.y;
        vec3 ro = vec3(0.0, 0.0, 7.0);
        vec3 rd = normalize(vec3(uv * 1.3 / uChegada, -7.0));
        ro.y += 0.03 + sin(uTempo * 1.3) * 0.035;

        // Brilho suave atrás dele
        float halo = exp(-dot(uv, uv) * 2.6) * 0.3;
        halo *= smoothstep(1.0, 0.6, abs(uv.y));
        vec4 fundo = vec4(vec3(0.5, 0.45, 0.97) * halo, halo * 0.5) * min(uChegada, 1.0);

        // Em vez de girar o boneco, gira a câmera em volta dele
        ro.yz *= girar(uGiro.y); rd.yz *= girar(uGiro.y);
        ro.xz *= girar(uGiro.x); rd.xz *= girar(uGiro.x);

        float t = 5.2, perto = 1.0, tPerto = t;
        for (int i = 0; i < 56; i++) {
            float d = mapa(ro + rd * t).x;
            if (d / t < perto) { perto = d / t; tPerto = t; }
            if (d < 0.0008 || t > 9.0) break;
            t += d * 0.9;
        }

        // Suaviza o contorno: pixels quase encostando ficam meio transparentes
        float pixel = 2.6 / (7.0 * uTela.y);
        float cobre = 1.0 - smoothstep(0.0003, 0.0003 + pixel * 1.5, perto);
        vec4 final = fundo;
        if (cobre > 0.0) {
            vec3 p = ro + rd * tPerto;
            final = mix(fundo, vec4(clamp(pintar(p, rd, mapa(p).y), 0.0, 1.0), 1.0), cobre);
        }
        gl_FragColor = final;
    }`;

    function compilar(tipo, codigo) {
        const parte = gl.createShader(tipo);
        gl.shaderSource(parte, codigo);
        gl.compileShader(parte);
        return parte;
    }
    const programa = gl.createProgram();
    gl.attachShader(programa, compilar(gl.VERTEX_SHADER, VERTICES));
    gl.attachShader(programa, compilar(gl.FRAGMENT_SHADER, PIXELS));
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
        tela.style.display = "none";
        return;
    }
    gl.useProgram(programa);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const posicao = gl.getAttribLocation(programa, "p");
    gl.enableVertexAttribArray(posicao);
    gl.vertexAttribPointer(posicao, 2, gl.FLOAT, false, 0, 0);

    const u = {};
    for (const nome of ["uTela", "uGiro", "uOlhar", "uAberto", "uTempo", "uChegada", "uCadastro", "uCotoveloE", "uMaoE", "uCotoveloD", "uMaoD"]) {
        u[nome] = gl.getUniformLocation(programa, nome);
    }

    /* ---------- Poses e reações ---------- */

    // Valores atuais, que vão deslizando até o alvo de cada momento
    const agora = {
        cotoveloE: [-0.52, -0.45, 0.08], maoE: [-0.6, -0.66, 0.2],
        cotoveloD: [0.52, -0.45, 0.08], maoD: [0.6, -0.66, 0.2],
        olhar: [0, 0], giro: [0, 0],
    };
    let mouseX = 0, mouseY = 0, proximaPiscada = 2.5;

    function deslizar(atual, alvo, forca) {
        for (let i = 0; i < atual.length; i++) atual[i] += (alvo[i] - atual[i]) * forca;
    }

    function escolherPose(tempo) {
        const pose = {
            cotoveloE: [-0.52, -0.45, 0.08], maoE: [-0.6, -0.66, 0.2],
            cotoveloD: [0.52, -0.45, 0.08], maoD: [0.6, -0.66, 0.2],
            olhar: [mouseX * 0.2, -mouseY * 0.14], giro: [mouseX * 0.7, mouseY * 0.3],
        };
        const campo = document.activeElement;

        if (campo === senha || (campo && campo.classList.contains("mostrar"))) {
            // Tapa os olhos; com "Mostrar" ligado, espia por cima das mãos.
            // Só olha qual campo está em uso, nunca o que está escrito na senha
            const y = senha.type === "password" ? 0.46 : 0.12;
            pose.cotoveloE = [-0.6, -0.12, 0.4];
            pose.cotoveloD = [0.6, -0.12, 0.4];
            pose.maoE = [-0.18, y, 0.72];
            pose.maoD = [0.18, y, 0.72];
            pose.olhar = [0, 0.03];
            pose.giro = [0, 0.05];
        } else if (campo && campo.classList.contains("campo")) {
            // Olha para o campo e acompanha o texto da esquerda para a direita
            const avanco = Math.min(campo.value.length / 26, 1);
            pose.olhar = [-0.13 + avanco * 0.26, -0.1];
            pose.giro = [-0.3 + avanco * 0.6, 0.22];
        } else if (tempo < 6 || tempo % 12 < 3) {
            // Acena ao chegar e de vez em quando
            pose.cotoveloD = [0.66, -0.2, 0.1];
            pose.maoD = [0.93 + Math.sin(tempo * 7) * 0.12, 0.2, 0.15];
        }

        if (erro && tempo > 0.8 && tempo < 2.4) {
            pose.giro = [Math.sin((tempo - 0.8) * 12) * 0.6, 0.1]; // balança a cabeça: "não"
        }
        return pose;
    }

    /* ---------- Animação ---------- */

    let qualidade = 1;
    function ajustarTamanho() {
        const escala = Math.min(window.devicePixelRatio || 1, 2) * qualidade;
        tela.width = Math.round(tela.clientWidth * escala);
        tela.height = Math.round(tela.clientHeight * escala);
        gl.viewport(0, 0, tela.width, tela.height);
        if (semMovimento) desenhar(1, 1, 1);
    }

    function desenhar(tempo, chegada, aberto) {
        if (!tela.width || !tela.height) return;
        gl.uniform2f(u.uTela, tela.width, tela.height);
        gl.uniform2f(u.uGiro, agora.giro[0] + Math.sin(tempo * 0.8) * 0.12, agora.giro[1]);
        gl.uniform2fv(u.uOlhar, agora.olhar);
        gl.uniform1f(u.uAberto, aberto);
        gl.uniform1f(u.uTempo, tempo);
        gl.uniform1f(u.uChegada, chegada);
        gl.uniform1f(u.uCadastro, cadastro ? 1 : 0);
        gl.uniform3fv(u.uCotoveloE, agora.cotoveloE);
        gl.uniform3fv(u.uMaoE, agora.maoE);
        gl.uniform3fv(u.uCotoveloD, agora.cotoveloD);
        gl.uniform3fv(u.uMaoD, agora.maoD);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    let inicio = null, anterior = 0, lentos = 0;
    function animar(relogio) {
        requestAnimationFrame(animar);
        if (inicio === null) inicio = anterior = relogio;
        const tempo = (relogio - inicio) / 1000;
        const passo = (relogio - anterior) / 1000;
        anterior = relogio;

        // Computador sofrendo? Diminui a resolução do boneco
        lentos = passo > 0.045 && passo < 0.2 ? lentos + 1 : 0;
        if (lentos > 40 && qualidade > 0.75) {
            qualidade -= 0.25;
            lentos = 0;
            ajustarTamanho();
        }

        const pose = escolherPose(tempo);
        const forca = 1 - Math.pow(0.0008, Math.min(passo, 0.1));
        for (const parte in pose) deslizar(agora[parte], pose[parte], forca);

        let aberto = 1;
        if (tempo > proximaPiscada) {
            aberto = Math.abs(1 - (tempo - proximaPiscada) / 0.08);
            if (tempo > proximaPiscada + 0.16) proximaPiscada = tempo + 2 + Math.random() * 3;
        }

        // Entra crescendo, com um leve exagero no final (efeito de mola)
        const c = Math.min(tempo / 0.9, 1) - 1;
        const chegada = Math.max(0.01, 1 + 2.2 * c * c * c + 1.2 * c * c);
        desenhar(tempo, chegada, Math.min(aberto, 1));
    }

    ajustarTamanho();
    window.addEventListener("resize", ajustarTamanho);
    if (!semMovimento) {
        window.addEventListener("pointermove", function (evento) {
            mouseX = evento.clientX / window.innerWidth * 2 - 1.6;
            mouseY = evento.clientY / window.innerHeight * 2 - 0.4;
        });
        requestAnimationFrame(animar);
    }
})();
