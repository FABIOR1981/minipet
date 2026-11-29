import { Minigames } from './juegos-base.js';
import { AudioEffects } from '../sonidos.js';
// =========================================================
// SOPA-LETRAS.JS — Encontrar las palabras escondidas en la
// grilla arrastrando el dedo sobre las letras.
// =========================================================
const TAM = 8;
const CANTIDAD = 6;
const TIEMPO = 120;
const DIRECCIONES = [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1], [-1, 1]];
const COLORES = ['#ff8fb1', '#8ee6c0', '#ffd45e', '#a9c4ff', '#d3a8ff', '#ffb27a'];
const ABC = 'AAAEEIIOOUBCDFGLMNÑPRSTV';

const normalizar = (s) => s
  .replace(/Ñ/g, '\u0001')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/\u0001/g, 'Ñ');

const azar = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Ubica cada palabra en una dirección al azar; las letras pueden cruzarse si coinciden
const armarGrilla = (palabras) => {
  const g = Array.from({ length: TAM }, () => Array(TAM).fill(''));
  const ubicadas = [];
  for (const palabra of palabras) {
    let puesta = false;
    for (let intento = 0; intento < 200 && !puesta; intento++) {
      const [dr, dc] = azar(DIRECCIONES);
      const r = Math.floor(Math.random() * TAM);
      const c = Math.floor(Math.random() * TAM);
      const fr = r + dr * (palabra.length - 1);
      const fc = c + dc * (palabra.length - 1);
      if (fr < 0 || fr >= TAM || fc < 0 || fc >= TAM) continue;
      const cabe = [...palabra].every((l, i) => {
        const x = g[r + dr * i][c + dc * i];
        return x === '' || x === l;
      });
      if (!cabe) continue;
      [...palabra].forEach((l, i) => { g[r + dr * i][c + dc * i] = l; });
      ubicadas.push(palabra);
      puesta = true;
    }
    if (!puesta) return null;
  }
  for (let r = 0; r < TAM; r++) {
    for (let c = 0; c < TAM; c++) if (!g[r][c]) g[r][c] = azar([...ABC]);
  }
  return g;
};

Object.assign(Minigames, {
  sopa: null,
  sopaTimer: null,

  async startWordSearchGame() {
    const lista = await this.cargarPalabras();
    this.showCountdown(() => {
      let palabras = null;
      let grilla = null;
      while (!grilla) {
        palabras = [...lista].sort(() => Math.random() - 0.5).slice(0, CANTIDAD);
        grilla = armarGrilla(palabras.map((p) => normalizar(p.palabra)));
      }
      const content = document.getElementById('modal-content');
      const best = Minigames.getBestScore('sopa');
      content.innerHTML = `
        ${Minigames.renderHeader('Sopa de Letras', Minigames.renderHUD('🔎', best, TIEMPO))}
        <div class="game-stage stage-dom stage-sopa">
          <p class="sopa-consigna">Encontrá las palabras. Arrastrá el dedo sobre las letras, en cualquier dirección.</p>
          <div class="sopa-grilla" id="sopa-grilla">
            ${grilla.map((fila, r) => fila.map((l, c) => `<span class="sopa-celda" data-r="${r}" data-c="${c}">${l}</span>`).join('')).join('')}
          </div>
          <div class="sopa-lista" id="sopa-lista">
            ${palabras.map((p) => `<span class="sopa-palabra" data-palabra="${normalizar(p.palabra)}">${p.palabra}</span>`).join('')}
          </div>
        </div>
      `;
      Minigames.mountSpectator();
      Minigames.mountHost(content.querySelector('.game-stage'), 40, 'minijuegos');

      this.sopa = {
        grilla,
        palabras: palabras.map((p) => normalizar(p.palabra)),
        encontradas: [],
        puntos: 0,
        restante: TIEMPO,
        inicio: null,
        celdas: [],
      };
      this.enlazarSopa();

      Minigames.inProgress = true;
      Minigames.exitHandler = () => {
        this.limpiarSopa();
        return this.sopa ? this.sopa.puntos : 0;
      };
      this.sopaTimer = setInterval(() => this.tickSopa(), 1000);
    });
  },

  limpiarSopa() {
    clearInterval(this.sopaTimer);
    this.sopaTimer = null;
  },

  tickSopa() {
    const st = this.sopa;
    if (!st || !document.getElementById('sopa-grilla')) return this.limpiarSopa();
    st.restante--;
    Minigames.updateHudTimer(st.restante);
    if (st.restante <= 0) this.terminarSopa();
  },

  celdaEn(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.classList.contains('sopa-celda') ? el : null;
  },

  // Celdas en línea recta desde el inicio hasta la celda actual (vacío si no es una línea válida)
  lineaSopa(a, b) {
    const dr = b.r - a.r;
    const dc = b.c - a.c;
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return [a];
    const pasos = Math.max(Math.abs(dr), Math.abs(dc));
    const sr = Math.sign(dr);
    const sc = Math.sign(dc);
    return Array.from({ length: pasos + 1 }, (_, i) => ({ r: a.r + sr * i, c: a.c + sc * i }));
  },

  pintarSeleccion(linea) {
    document.querySelectorAll('.sopa-celda.sel').forEach((el) => el.classList.remove('sel'));
    linea.forEach(({ r, c }) => {
      const el = document.querySelector(`.sopa-celda[data-r="${r}"][data-c="${c}"]`);
      if (el) el.classList.add('sel');
    });
  },

  enlazarSopa() {
    const grilla = document.getElementById('sopa-grilla');
    const st = this.sopa;
    const posicion = (el) => ({ r: Number(el.dataset.r), c: Number(el.dataset.c) });

    grilla.onpointerdown = (e) => {
      const el = this.celdaEn(e.clientX, e.clientY);
      if (!el) return;
      st.inicio = posicion(el);
      st.celdas = [st.inicio];
      this.pintarSeleccion(st.celdas);
    };
    grilla.onpointermove = (e) => {
      if (!st.inicio) return;
      const el = this.celdaEn(e.clientX, e.clientY);
      if (!el) return;
      st.celdas = this.lineaSopa(st.inicio, posicion(el));
      this.pintarSeleccion(st.celdas);
    };
    const soltar = () => {
      if (!st.inicio) return;
      this.revisarSopa(st.celdas);
      st.inicio = null;
      st.celdas = [];
      this.pintarSeleccion([]);
    };
    grilla.onpointerup = soltar;
    grilla.onpointercancel = soltar;
  },

  revisarSopa(celdas) {
    const st = this.sopa;
    if (celdas.length < 2) return;
    const texto = celdas.map(({ r, c }) => st.grilla[r][c]).join('');
    const alReves = [...texto].reverse().join('');
    const palabra = st.palabras.find((p) => !st.encontradas.includes(p) && (p === texto || p === alReves));
    if (!palabra) {
      AudioEffects.playTone(220, 'sawtooth', 0.08);
      Minigames.hostReact('oops');
      return;
    }
    const color = COLORES[st.encontradas.length % COLORES.length];
    st.encontradas.push(palabra);
    celdas.forEach(({ r, c }) => {
      const el = document.querySelector(`.sopa-celda[data-r="${r}"][data-c="${c}"]`);
      el.classList.add('hallada');
      el.style.setProperty('--c', color);
    });
    const chip = document.querySelector(`.sopa-palabra[data-palabra="${palabra}"]`);
    chip.classList.add('hallada');
    chip.style.setProperty('--c', color);
    st.puntos += 10;
    Minigames.updateHudScore(st.puntos);
    Minigames.spectate('cheer');
    Minigames.hostReact('cheer');
    Minigames.celebrar(document.querySelector('.game-stage'), '✨');
    AudioEffects.playTone(760, 'triangle', 0.15);
    if (st.encontradas.length === st.palabras.length) {
      st.puntos += Math.floor(st.restante / 4); // premia terminar rápido
      this.terminarSopa();
    }
  },

  terminarSopa() {
    const st = this.sopa;
    this.limpiarSopa();
    const completa = st.encontradas.length === st.palabras.length;
    const isRecord = Minigames.saveBestScore('sopa', st.puntos);
    const n = st.encontradas.length;
    const titulo = completa
      ? '¡Encontraste todas las palabras!'
      : `Encontraste ${n} de ${st.palabras.length} palabras.`;
    Minigames.showResult(titulo, '🔎', st.puntos, () => Minigames.startWordSearchGame(), isRecord);
  },
});
