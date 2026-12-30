// Astronauta 3D acima do formulário. Ele acena, segue o mouse e o que você digita,
// tapa os olhos na hora da senha e fica feliz quando recebe carinho (clique).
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
    const correio = tela.dataset.tela === "codigo"; // segura a carta com o código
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
    uniform float uCarta;    // tamanho do envelope nas mãos (0 = sem)
    uniform float uCarinho;  // 0 normal, 1 olhos de coração
    uniform float uContente; // olhinhos sorrindo: ^ ^
    uniform float uPulo;
    uniform float uEstica;   // estica no ar e amassa no chão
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

    // Coração de altura 1, com a ponta em y = 0
    float coracao(vec2 p) {
        p.x = abs(p.x);
        if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.3536;
        vec2 a = p - vec2(0.0, 1.0), b = p - 0.5 * max(p.x + p.y, 0.0);
        return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
    }

    vec2 menor(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

    // Distância até o boneco e o material: 1 traje, 2 detalhe roxo, 3 capacete, 4 luz, 5 bandeira, 6 carta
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

        if (uCarta > 0.02) {
            d = menor(d, vec2(caixa(p - vec3(0.0, -0.46, 0.56), vec3(0.34, 0.22, 0.035) * uCarta, 0.02 * uCarta), 6.0));
        }

        if (uCadastro > 0.5) {
            // Bandeira fincada: "este lugar agora é meu"
            float mastro = capsula(p, vec3(-0.86, -1.1, 0.2), vec3(-0.86, 0.98, 0.2), 0.03);
            mastro = min(mastro, elipse(p - vec3(-0.86, -1.1, 0.2), vec3(0.2, 0.06, 0.2)));
            d = menor(d, vec2(mastro, 2.0));
            vec3 q = p - vec3(-1.25, 0.66, 0.2);
            float solto = clamp((0.39 - q.x) / 0.78, 0.0, 1.0); // balança mais longe do mastro
            q.z += sin(q.x * 7.0 + uTempo * 3.0) * 0.07 * solto;
            d = menor(d, vec2(caixa(q, vec3(0.38, 0.27, 0.03), 0.025) * 0.8, 5.0));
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
        if (material > 5.5) {
            // Envelope: a aba em V e um selo
            vec2 q = p.xy - vec2(0.0, -0.46);
            float aba = abs(q.y - (abs(q.x) * 0.62 - 0.02));
            vec3 papel = mix(vec3(0.96, 0.95, 1.0), vec3(0.45, 0.4, 0.95), smoothstep(0.022, 0.01, aba));
            papel = mix(papel, vec3(1.0, 0.42, 0.64), smoothstep(0.052, 0.04, length(q - vec2(0.0, -0.025))));
            return papel * (0.6 + 0.42 * difusa) + borda * 0.15;
        }
        if (material > 4.5) {
            // Bandeira azul com o símbolo de uma conta (cabeça e ombros)
            vec2 q = p.xy - vec2(-1.25, 0.66);
            float pessoa = min(length(q - vec2(0.0, 0.085)) - 0.075,
                               max(length((q - vec2(0.0, -0.17)) * vec2(1.0, 1.15)) - 0.16, -0.17 - q.y));
            vec3 pano = mix(vec3(0.33, 0.8, 0.96), vec3(1.0), smoothstep(0.008, -0.008, pessoa));
            return pano * (0.5 + 0.55 * difusa) + borda * 0.15;
        }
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
                // Olho normal: fecha quando os corações ou o sorriso aparecem
                float abre = uAberto * (1.0 - uCarinho) * (1.0 - uContente);
                float some = smoothstep(0.02, 0.2, abre + (1.0 - uAberto) * (1.0 - max(uCarinho, uContente)));
                float olho = length(o / vec2(0.062, 0.115 * abre + 0.012));
                vidro = mix(vidro, vec3(0.55, 0.93, 1.0), smoothstep(1.12, 0.92, olho) * some);
                vidro += vec3(0.1, 0.4, 0.6) * exp(-olho * 1.3) * 0.6 * some;

                // Sorriso: a metade de cima de um anel
                vec2 r = o + vec2(0.0, 0.03);
                float arco = max(abs(length(r) - 0.068) - 0.018, -r.y);
                vidro = mix(vidro, vec3(0.55, 0.93, 1.0), smoothstep(0.008, -0.004, arco) * uContente);

                // Coração: cresce ao aparecer e encolhe ao sumir
                float tam = (0.25 + 0.03 * sin(uTempo * 14.0)) * uCarinho + 0.001;
                float amor = coracao(o / tam + vec2(0.0, 0.55));
                vidro = mix(vidro, vec3(1.0, 0.42, 0.64), smoothstep(0.05, -0.05, amor) * smoothstep(0.1, 0.4, uCarinho));
                vidro += vec3(0.7, 0.15, 0.35) * exp(-max(amor, 0.0) * 5.0) * 0.35 * uCarinho;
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
        vec3 rd = normalize(vec3(uv * vec2(1.0 + uEstica * 0.6, 1.0 - uEstica) * 1.3 / uChegada, -7.0));
        ro.y += 0.03 + sin(uTempo * 1.3) * 0.035 - uPulo;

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
    for (const nome of ["uTela", "uGiro", "uOlhar", "uAberto", "uTempo", "uChegada", "uCadastro", "uCarta", "uCarinho", "uContente", "uPulo", "uEstica", "uCotoveloE", "uMaoE", "uCotoveloD", "uMaoD"]) {
        u[nome] = gl.getUniformLocation(programa, nome);
    }

    /* ---------- Poses e reações ---------- */

    // Valores atuais, que vão deslizando até o alvo de cada momento
    const agora = {
        cotoveloE: [-0.52, -0.45, 0.08], maoE: [-0.6, -0.66, 0.2],
        cotoveloD: [0.52, -0.45, 0.08], maoD: [0.6, -0.66, 0.2],
        olhar: [0, 0], giro: [0, 0], amor: [0], contente: [0], pulinho: [0], zoom: [1], carta: [0],
    };
    let mouseX = 0, mouseY = 0, proximaPiscada = 2.5;

    // Carinho: corações, depois um tempinho sorrindo, e só então volta ao normal, sem pressa
    const TEMPO_SORRINDO = 2.2, TEMPO_VOLTANDO = 1.5;
    let segundos = 0, carinhoAte = -10;

    // Muitos cliques seguidos: três pulos, com uma pirueta no do meio
    const CLIQUES_PARA_EMPOLGAR = 6, TEMPO_DO_PULO = 0.95, PULOS = 3;
    let cliques = 0, ultimoClique = -10, empolgouEm = -10;
    function empolgado() {
        return segundos - empolgouEm < TEMPO_DO_PULO * PULOS;
    }

    // Espiadinha: enquanto a senha é digitada, abaixa uma mão e olha rapidinho.
    // Só volta a espiar se a pessoa for para outro campo e depois voltar para a senha.
    const ESPIADAS = 2, TEMPO_ESPIANDO = 1.2, PAROU_DE_DIGITAR = 1.6;
    let espiadas = 0, ultimaTecla = -10, proximaEspiada = 0, espiouEm = -10, espiouAte = -10, ladoDaEspiada = -1;
    senha?.addEventListener("input", function () { // só avisa que houve digitação, não lê a senha
        if (segundos - ultimaTecla > PAROU_DE_DIGITAR) {
            proximaEspiada = Math.max(segundos + 0.9, espiouAte + 2);
        }
        ultimaTecla = segundos;
    });
    function espiando(tempo) {
        const digitando = tempo - ultimaTecla < PAROU_DE_DIGITAR;
        if (tempo < espiouAte) {
            if (!digitando) espiouAte = tempo;
        } else if (digitando && espiadas < ESPIADAS && tempo > proximaEspiada) {
            espiadas++;
            espiouEm = tempo;
            espiouAte = tempo + TEMPO_ESPIANDO;
            proximaEspiada = espiouAte + 2.5 + Math.random() * 2;
            ladoDaEspiada = -ladoDaEspiada; // cada vez com um olho
        }
        return tempo < espiouAte;
    }

    // Quanto do campo o texto já ocupa: 0 no começo, 1 no fim
    const regua = document.createElement("canvas").getContext("2d");
    function avancoDoTexto(campo) {
        const estilo = getComputedStyle(campo);
        regua.font = estilo.fontSize + " " + estilo.fontFamily;
        const espaco = campo.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
        return Math.min(regua.measureText(campo.value).width / espaco, 1);
    }

    function deslizar(atual, alvo, forca) {
        for (let i = 0; i < atual.length; i++) atual[i] += (alvo[i] - atual[i]) * forca;
    }

    function escolherPose(tempo) {
        const pose = {
            cotoveloE: [-0.52, -0.45, 0.08], maoE: [-0.6, -0.66, 0.2],
            cotoveloD: [0.52, -0.45, 0.08], maoD: [0.6, -0.66, 0.2],
            olhar: [mouseX * 0.15, -mouseY * 0.12], giro: [mouseX * 0.6, mouseY * 0.35],
            amor: [0], contente: [0], pulinho: [0], zoom: [1], carta: [0],
        };
        if (correio) { // as duas mãos seguram a carta na frente do peito
            pose.cotoveloE = [-0.6, -0.48, 0.28];
            pose.cotoveloD = [0.6, -0.48, 0.28];
            pose.maoE = [-0.36, -0.53, 0.55];
            pose.maoD = [0.36, -0.53, 0.55];
            pose.carta = [1];
        }
        if (cadastro) { // segura o mastro da bandeira
            pose.cotoveloE = [-0.58, -0.42, 0.12];
            pose.maoE = [-0.84, -0.25, 0.25];
        }
        const campo = document.activeElement;

        if (tempo < carinhoAte) {
            // Recebeu carinho: bracinhos para cima, corações nos olhos e um rebolado
            const muito = empolgado();
            const balanco = Math.sin(tempo * (muito ? 16 : 8));
            const alto = muito ? 0.42 : 0.2;
            pose.cotoveloE = [-0.62, -0.16, 0.15];
            pose.cotoveloD = [0.62, -0.16, 0.15];
            pose.maoE = [-0.84, alto + balanco * 0.08, 0.25];
            pose.maoD = [0.84, alto - balanco * 0.08, 0.25];
            pose.olhar = [0, 0];
            pose.giro = [muito ? 0 : balanco * 0.28, -0.08];
            pose.amor = [1];
            pose.carta = [0]; // solta a carta para comemorar
            pose.pulinho = [muito ? 0 : 1];
            pose.zoom = [muito ? 0.79 : 1]; // afasta a câmera para o pulo caber
            return pose;
        }
        if (tempo < carinhoAte + TEMPO_SORRINDO) {
            // Ainda derretido: olhinhos sorrindo e balançando de leve
            pose.olhar = [0, 0];
            pose.giro = [Math.sin(tempo * 2.5) * 0.16, 0.05];
            pose.contente = [1];
            return pose;
        }

        if (campo && campo.closest(".campo-senha")) {
            pose.carta = [0]; // precisa das mãos para tapar os olhos
            // Tapa os olhos; com "Mostrar" ligado, espia por cima das mãos.
            // Só olha qual campo está em uso, nunca o que está escrito na senha
            const y = senha.type === "password" ? 0.46 : 0.12;
            pose.cotoveloE = [-0.6, -0.12, 0.4];
            pose.cotoveloD = [0.6, -0.12, 0.4];
            pose.maoE = [-0.18, y, 0.72];
            pose.maoD = [0.18, y, 0.72];
            pose.olhar = [0, 0.03];
            pose.giro = [0, 0.05];
            if (senha.type === "password" && espiando(tempo)) {
                const mao = ladoDaEspiada > 0 ? pose.maoD : pose.maoE;
                mao[0] = ladoDaEspiada * 0.22;
                mao[1] = 0.26;
                // Primeiro olha para o campo, depois disfarça olhando para você
                const disfarca = tempo - espiouEm > TEMPO_ESPIANDO * 0.6;
                pose.olhar = disfarca ? [ladoDaEspiada * 0.03, 0.05] : [0, -0.03];
                pose.giro = [-ladoDaEspiada * 0.22, disfarca ? 0.02 : 0.16];
            }
        } else if (campo && campo.classList.contains("campo")) {
            // Olha para o campo e acompanha o texto da esquerda para a direita
            espiadas = 0;
            const lado = avancoDoTexto(campo) * 2 - 1;
            pose.olhar = [lado * 0.11, -0.11];
            pose.giro = [lado * 0.4, 0.42];
        } else if (!correio && (tempo < 6 || tempo % 12 < 3)) {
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

    // Altura, giro e "esticada" do boneco em cada instante dos pulos empolgados
    function calcularSalto() {
        if (!empolgado()) return { altura: 0, pirueta: 0, estica: 0 };
        const t = segundos - empolgouEm;
        const qual = Math.floor(t / TEMPO_DO_PULO);
        const f = (t % TEMPO_DO_PULO) / TEMPO_DO_PULO;
        const suave = f * f * (3 - 2 * f);
        const arco = Math.sin(f * Math.PI);
        const borda = Math.min(t / 0.12, (TEMPO_DO_PULO * PULOS - t) / 0.12, 1); // começa e termina sem tranco
        return {
            altura: arco * 0.36,
            pirueta: qual === 1 ? suave * Math.PI * 2 : 0,
            estica: (arco * 0.17 - 0.09) * borda,
        };
    }

    function desenhar(tempo, chegada, aberto) {
        const salto = calcularSalto();
        if (!tela.width || !tela.height) return;
        gl.uniform2f(u.uTela, tela.width, tela.height);
        gl.uniform2f(u.uGiro, agora.giro[0] + Math.sin(tempo * 0.8) * 0.08 + salto.pirueta, -agora.giro[1]);
        gl.uniform2fv(u.uOlhar, agora.olhar);
        gl.uniform1f(u.uAberto, aberto);
        gl.uniform1f(u.uTempo, tempo);
        gl.uniform1f(u.uChegada, chegada * agora.zoom[0]);
        gl.uniform1f(u.uCadastro, cadastro ? 1 : 0);
        gl.uniform1f(u.uCarta, agora.carta[0]);
        gl.uniform1f(u.uCarinho, agora.amor[0]);
        gl.uniform1f(u.uContente, agora.contente[0]);
        gl.uniform1f(u.uPulo, agora.pulinho[0] * Math.abs(Math.sin(tempo * 5.5)) * 0.1 + salto.altura);
        gl.uniform1f(u.uEstica, salto.estica);
        gl.uniform3fv(u.uCotoveloE, agora.cotoveloE);
        gl.uniform3fv(u.uMaoE, agora.maoE);
        gl.uniform3fv(u.uCotoveloD, agora.cotoveloD);
        gl.uniform3fv(u.uMaoD, agora.maoD);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    let inicio = null, anterior = 0, lentos = 0;
    let tipoDaSenha = senha?.type, trocouTipoEm = -10;
    function animar(relogio) {
        requestAnimationFrame(animar);
        if (inicio === null) inicio = anterior = relogio;
        const tempo = segundos = (relogio - inicio) / 1000;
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
        // Depois do carinho os movimentos ficam bem mais lentos, para ele voltar com calma
        const voltando = tempo > carinhoAte && tempo < carinhoAte + TEMPO_SORRINDO + TEMPO_VOLTANDO;
        const espiadinha = tempo < espiouAte + 1.2; // abaixa e sobe a mão de mansinho
        if (senha && senha.type !== tipoDaSenha) { // clicou em "Mostrar" ou "Ocultar": abre e tapa os olhos com calma
            tipoDaSenha = senha.type;
            trocouTipoEm = tempo;
        }
        const trocando = tempo < trocouTipoEm + 3;
        const resta = voltando ? 0.05 : trocando ? 0.2 : espiadinha ? 0.015 : 0.0008;
        const forca = 1 - Math.pow(resta, Math.min(passo, 0.1));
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

    /* ---------- Carinho ---------- */

    // Som de bolhinha, criado na hora: cada "pop" começa agudo e desce rápido
    const TONS = [660, 740, 830, 930, 1050, 1180, 1320];
    let audio = null, saida = null;

    function prepararAudio() {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return false;
        if (!audio) {
            audio = new Audio();
            saida = audio.createGain();
            saida.gain.value = 0.45;
            saida.connect(audio.destination);
        }
        audio.resume();
        return true;
    }

    function pop(frequencia, atraso, forca) {
        const quando = audio.currentTime + 0.01 + atraso;
        const som = audio.createOscillator();
        const ganho = audio.createGain();
        som.type = "sine";
        som.frequency.setValueAtTime(frequencia * 1.6, quando);
        som.frequency.exponentialRampToValueAtTime(frequencia * 0.4, quando + 0.12);
        ganho.gain.setValueAtTime(0.0001, quando);
        ganho.gain.linearRampToValueAtTime(0.18 * forca, quando + 0.008);
        ganho.gain.exponentialRampToValueAtTime(0.0001, quando + 0.18);
        som.connect(ganho).connect(saida);
        som.start(quando);
        som.stop(quando + 0.22);
    }

    function somDeCarinho(degrau) {
        if (!prepararAudio()) return;
        const tom = Math.min(degrau, TONS.length - 1);
        pop(TONS[tom], 0, 1);
    }

    function somEmpolgado() {
        if (!prepararAudio()) return;
        TONS.forEach((f, i) => pop(f, i * 0.07, 0.9));
    }

    // Brilhos de quatro pontas, iguais aos da arte, que saem de trás dele e somem sozinhos
    function soltarBrilhos(quantos, alcance) {
        if (document.querySelectorAll(".brilhinho").length > 70) return;
        const area = tela.getBoundingClientRect();
        for (let i = 0; i < quantos; i++) {
            const angulo = (i / quantos) * Math.PI * 2 + Math.random() * 0.5;
            const longe = area.height * (0.45 + Math.random() * 0.3) * alcance;
            const x = Math.cos(angulo), y = Math.sin(angulo);
            const brilhinho = document.createElement("i");
            brilhinho.className = "brilhinho";
            if (correio) { // na verificação saem 0 e 1
                brilhinho.classList.add("digito");
                brilhinho.textContent = Math.random() < 0.5 ? "0" : "1";
            }
            brilhinho.style.left = area.left + area.width / 2 + "px";
            brilhinho.style.top = area.top + area.height / 2 + "px";
            brilhinho.style.setProperty("--tamanho", 12 + Math.random() * 20 + "px");
            document.body.append(brilhinho);

            const lugar = (d, escala, giro) =>
                `translate(-50%, -50%) translate(${x * d}px, ${y * d * 0.8}px) rotate(${giro}deg) scale(${escala})`;
            brilhinho.animate([ // aparece, pisca e some
                { transform: lugar(longe * 0.5, 0, -20), opacity: 0 },
                { transform: lugar(longe * 0.85, 1.2, 0), opacity: 1, offset: 0.3 },
                { transform: lugar(longe * 0.95, 0.6, 8), opacity: 0.7, offset: 0.5 },
                { transform: lugar(longe, 1.05, 14), opacity: 1, offset: 0.7 },
                { transform: lugar(longe * 1.08, 0, 25), opacity: 0 },
            ], { duration: 1400 + Math.random() * 900, delay: Math.random() * 300, easing: "ease-out", fill: "both" })
                .onfinish = () => brilhinho.remove();
        }
    }

    function receberCarinho() {
        if (empolgado()) { // já está pulando: só solta mais uns brilhos
            soltarBrilhos(4, 1.1);
            return;
        }
        cliques = segundos - ultimoClique < 1.2 ? cliques + 1 : 1;
        ultimoClique = segundos;

        if (cliques >= CLIQUES_PARA_EMPOLGAR) {
            cliques = 0;
            empolgouEm = segundos;
            carinhoAte = segundos + TEMPO_DO_PULO * PULOS + 0.8;
            somEmpolgado();
            for (let i = 0; i < PULOS; i++) {
                setTimeout(() => soltarBrilhos(14, 1.25), i * TEMPO_DO_PULO * 1000);
            }
            return;
        }
        carinhoAte = segundos + 2.4;
        somDeCarinho(cliques - 1);
        soltarBrilhos(10, 1);
    }

    // O canvas ocupa a largura toda; só conta se o mouse estiver em cima do boneco
    function emCimaDele(evento) {
        const area = tela.getBoundingClientRect();
        return Math.abs(evento.clientX - area.left - area.width / 2) < area.height * 0.42;
    }

    tela.addEventListener("mousemove", function (evento) {
        tela.style.cursor = emCimaDele(evento) ? "pointer" : "";
    });
    tela.addEventListener("mousedown", function (evento) {
        evento.preventDefault(); // não tira o cursor do campo que a pessoa está preenchendo
    });
    tela.addEventListener("click", function (evento) {
        if (!emCimaDele(evento)) return;
        if (semMovimento) {
            somDeCarinho(0);
            agora.amor[0] = 1;
            desenhar(1, 1, 1);
            setTimeout(function () { agora.amor[0] = 0; desenhar(1, 1, 1); }, 2000);
            return;
        }
        receberCarinho();
    });

    ajustarTamanho();
    window.addEventListener("resize", ajustarTamanho);
    if (!semMovimento) {
        window.addEventListener("pointermove", function (evento) {
            // Direção do mouse a partir dele: -1 a 1 em cada eixo
            const area = tela.getBoundingClientRect();
            const limitar = (n) => Math.max(-1, Math.min(1, n));
            mouseX = limitar((evento.clientX - area.left - area.width / 2) / (window.innerWidth * 0.35));
            mouseY = limitar((evento.clientY - area.top - area.height / 2) / (window.innerHeight * 0.6));
        });
        requestAnimationFrame(animar);
    }
})();
