import { Minigames } from './juegos-base.js';
import { AudioEffects } from '../sonidos.js';
// =========================================================
// PALABRAS.JS — Adivinar la palabra de 5 letras en 6 intentos.
// Cada palabra acertada suma puntos y pasa a la siguiente;
// el juego termina cuando una palabra no se adivina.
// =========================================================
const INTENTOS = 6;
const LARGO = 5;
const TECLAS = ['QWERTYUIOP', 'ASDFGHJKLÑ', '+ZXCVBNM-'];

// Compara sin tildes, pero conserva la Ñ como letra propia
const normalizar = (s) => s
  .replace(/Ñ/g, '\u0001')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/\u0001/g, 'Ñ');

// Marca cada letra: 'ok' (lugar justo), 'casi' (está en otro lugar) o 'no'
const evaluar = (intento, secreta) => {
  const res = Array(LARGO).fill('no');
  const libres = {};
  for (let i = 0; i < LARGO; i++) {
    if (intento[i] === secreta[i]) res[i] = 'ok';
    else libres[secreta[i]] = (libres[secreta[i]] || 0) + 1;
  }
  for (let i = 0; i < LARGO; i++) {
    if (res[i] === 'ok') continue;
    if (libres[intento[i]] > 0) {
      res[i] = 'casi';
      libres[intento[i]]--;
    }
  }
  return res;
};

Object.assign(Minigames, {
  palabrasLista: null,
  palabrasEstado: null,

  async cargarPalabras() {
    if (this.palabrasLista) return this.palabrasLista;
    const resp = await fetch('data/palabras.json');
    this.palabrasLista = await resp.json();
    return this.palabrasLista;
  },

  async startWordGame() {
    const lista = await this.cargarPalabras();
    this.showCountdown(() => {
      const content = document.getElementById('modal-content');
      const best = Minigames.getBestScore('palabras');
      content.innerHTML = `
        ${Minigames.renderHeader('Palabras', Minigames.renderHUD('🔤', best))}
        <div class="game-stage stage-dom stage-palabras">
          <p class="pal-consigna">Adiviná la palabra secreta de <b>5 letras</b>. ¡Tenés 6 intentos!</p>
          <div class="pal-pista" id="pal-pista"></div>
          <div class="pal-leyenda">
            <span><i class="pal-chip" data-estado="ok"></i>Bien ubicada</span>
            <span><i class="pal-chip" data-estado="casi"></i>Está, pero en otro lugar</span>
            <span><i class="pal-chip" data-estado="no"></i>No está</span>
          </div>
          <div class="pal-grilla" id="pal-grilla" role="grid" aria-label="Intentos"></div>
          <div class="pal-teclado" id="pal-teclado"></div>
        </div>
      `;
      Minigames.mountSpectator();
      Minigames.mountHost(content.querySelector('.game-stage'), 40, 'minijuegos');

      this.palabrasEstado = {
        lista: [...lista].sort(() => Math.random() - 0.5),
        indice: 0,
        puntos: 0,
        racha: 0,
        activo: false,
      };
      this.armarTeclado();
      this.palabrasTeclaFisica = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Enter') this.palabrasTecla('+');
        else if (e.key === 'Backspace') this.palabrasTecla('-');
        else if (/^[a-zñA-ZÑ]$/.test(e.key)) this.palabrasTecla(e.key.toUpperCase());
      };
      document.addEventListener('keydown', this.palabrasTeclaFisica);

      Minigames.inProgress = true;
      Minigames.exitHandler = () => {
        this.limpiarPalabras();
        return this.palabrasEstado ? this.palabrasEstado.puntos : 0;
      };
      this.nuevaPalabra();
    });
  },

  limpiarPalabras() {
    if (this.palabrasTeclaFisica) document.removeEventListener('keydown', this.palabrasTeclaFisica);
    this.palabrasTeclaFisica = null;
    clearTimeout(this.palabrasTimer);
    if (this.palabrasEstado) this.palabrasEstado.activo = false;
  },

  armarTeclado() {
    const tec = document.getElementById('pal-teclado');
    tec.innerHTML = TECLAS.map((fila) => `
      <div class="pal-fila-teclas">
        ${[...fila].map((t) => {
          if (t === '+') return '<button class="pal-tecla pal-tecla-ancha" data-tecla="+" aria-label="Enviar">Enviar</button>';
          if (t === '-') return '<button class="pal-tecla pal-tecla-ancha" data-tecla="-" aria-label="Borrar">⌫</button>';
          return `<button class="pal-tecla" data-tecla="${t}" data-letra="${t}">${t}</button>`;
        }).join('')}
      </div>`).join('');
    tec.querySelectorAll('[data-tecla]').forEach((b) => {
      b.onclick = () => this.palabrasTecla(b.dataset.tecla);
    });
  },

  nuevaPalabra() {
    const st = this.palabrasEstado;
    if (!st || !document.getElementById('pal-grilla')) return;
    const item = st.lista[st.indice % st.lista.length];
    st.item = item;
    st.secreta = normalizar(item.palabra);
    st.filas = [];
    st.actual = '';
    st.activo = true;

    document.getElementById('pal-grilla').innerHTML = Array.from({ length: INTENTOS }, (_, f) =>
      `<div class="pal-fila" data-fila="${f}">${'<span class="pal-celda"></span>'.repeat(LARGO)}</div>`).join('');
    st.pista = false;
    document.getElementById('pal-pista').innerHTML = '<button class="pal-btn-pista" id="pal-pedir-pista">💡 Ver pista (−5 puntos)</button>';
    document.getElementById('pal-pedir-pista').onclick = () => this.mostrarPista();
    document.querySelectorAll('.pal-tecla[data-letra]').forEach((t) => { t.removeAttribute('data-estado'); });
  },

  mostrarPista() {
    const st = this.palabrasEstado;
    if (!st || !st.item || st.pista) return;
    st.pista = true;
    document.getElementById('pal-pista').textContent = `💡 Pista: ${st.item.pista}`;
  },

  palabrasTecla(t) {
    const st = this.palabrasEstado;
    if (!st || !st.activo || !document.getElementById('pal-grilla')) return;
    if (t === '-') st.actual = st.actual.slice(0, -1);
    else if (t === '+') return this.enviarIntento();
    else if (st.actual.length < LARGO) st.actual += t;
    else return;
    if (t !== '-') AudioEffects.playTone(500 + st.actual.length * 40, 'sine', 0.05);
    this.pintarFilaActual();
  },

  pintarFilaActual() {
    const st = this.palabrasEstado;
    const fila = document.querySelector(`.pal-fila[data-fila="${st.filas.length}"]`);
    if (!fila) return;
    fila.querySelectorAll('.pal-celda').forEach((c, i) => {
      c.textContent = st.actual[i] || '';
      c.classList.toggle('llena', !!st.actual[i]);
    });
  },

  enviarIntento() {
    const st = this.palabrasEstado;
    const fila = document.querySelector(`.pal-fila[data-fila="${st.filas.length}"]`);
    if (st.actual.length < LARGO) {
      Minigames.sacudir(fila);
      Minigames.hostReact('oops');
      return;
    }
    const res = evaluar(st.actual, st.secreta);
    st.filas.push(st.actual);
    const intento = st.actual;
    st.actual = '';
    st.activo = false;

    fila.querySelectorAll('.pal-celda').forEach((c, i) => {
      setTimeout(() => {
        c.dataset.estado = res[i];
        AudioEffects.playTone(res[i] === 'ok' ? 700 : 380, 'triangle', 0.07);
      }, i * 130);
    });
    // Los colores del teclado se actualizan recién cuando terminó de girar la fila
    setTimeout(() => {
      if (!document.getElementById('pal-grilla')) return;
      this.pintarTeclado(intento, res);
      this.resolverIntento(res);
    }, LARGO * 130 + 150);
  },

  pintarTeclado(intento, res) {
    const rango = { no: 1, casi: 2, ok: 3 };
    [...intento].forEach((letra, i) => {
      const tecla = document.querySelector(`.pal-tecla[data-letra="${letra}"]`);
      if (!tecla) return;
      const actual = tecla.dataset.estado;
      if (!actual || rango[res[i]] > rango[actual]) tecla.dataset.estado = res[i];
    });
  },

  resolverIntento(res) {
    const st = this.palabrasEstado;
    if (res.every((r) => r === 'ok')) {
      const restantes = INTENTOS - st.filas.length;
      const ganados = 10 + restantes * 4 - (st.pista ? 5 : 0);
      st.puntos += Math.max(5, ganados);
      st.racha++;
      Minigames.updateHudScore(st.puntos);
      Minigames.spectate('cheer');
      Minigames.hostReact('cheer');
      Minigames.celebrar(document.querySelector('.game-stage'), '✨');
      AudioEffects.playTone(880, 'triangle', 0.2);
      st.indice++;
      this.palabrasTimer = setTimeout(() => this.nuevaPalabra(), 1100);
      return;
    }
    if (st.filas.length >= INTENTOS) return this.terminarPalabras();
    st.activo = true;
    // Tras el 3.er intento fallido la pista aparece sola
    if (st.filas.length === 3) this.mostrarPista();
  },

  terminarPalabras() {
    const st = this.palabrasEstado;
    this.limpiarPalabras();
    const isRecord = Minigames.saveBestScore('palabras', st.puntos);
    Minigames.hostReact('oops');
    Minigames.spectate('oops');
    const titulo = `Era “${st.item.palabra}”. Acertaste ${st.racha} ${st.racha === 1 ? 'palabra' : 'palabras'}.`;
    Minigames.showResult(titulo, '🔤', st.puntos, () => Minigames.startWordGame(), isRecord);
  },
});
