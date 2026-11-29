import { Minigames } from './juegos-base.js';
import { AudioEffects } from '../sonidos.js';
// =========================================================
// HELADERIA.JS — Armar los helados que piden los clientes,
// bocha por bocha y en el orden pedido, antes de que se
// les acabe la paciencia.
// =========================================================
const azar = (arr) => arr[Math.floor(Math.random() * arr.length)];

Object.assign(Minigames, {
  heladeriaDatos: null,
  heladeriaTimers: [],
  heladeria: null,

  async cargarHeladeria() {
    if (this.heladeriaDatos) return this.heladeriaDatos;
    const resp = await fetch('data/heladeria.json');
    this.heladeriaDatos = await resp.json();
    return this.heladeriaDatos;
  },

  limpiarHeladeria() {
    this.heladeriaTimers.forEach((id) => { clearInterval(id); clearTimeout(id); });
    this.heladeriaTimers = [];
    if (this.heladeria) this.heladeria.activo = false;
  },

  // Cono con sus bochas apiladas (la primera queda abajo)
  helado(ids, sabores) {
    const color = (id) => sabores.find((s) => s.id === id).color;
    const bolas = ids.map((id) => `<span class="bola" style="--c:${color(id)}"></span>`).join('');
    return `<div class="helado"><div class="helado-bolas">${bolas}</div><span class="cono"></span></div>`;
  },

  async startIceCreamGame() {
    const datos = await this.cargarHeladeria();
    this.showCountdown(() => {
      this.limpiarHeladeria();
      const content = document.getElementById('modal-content');
      const best = Minigames.getBestScore('heladeria');
      content.innerHTML = `
        ${Minigames.renderHeader('Heladería', Minigames.renderHUD('🍦', best, datos.tiempo))}
        <div class="game-stage stage-dom stage-heladeria">
          <div class="hel-pedido">
            <div class="hel-cliente-col"><span class="hel-cliente" id="hel-cliente">🐱</span><span class="hel-frase" id="hel-frase"></span></div>
            <div class="hel-globo" id="hel-globo"></div>
          </div>
          <div class="hel-paciencia"><span id="hel-paciencia"></span></div>
          <div class="hel-armado" id="hel-armado"></div>
          <div class="hel-sabores" id="hel-sabores"></div>
        </div>
      `;
      Minigames.mountSpectator();
      Minigames.mountHost(content.querySelector('.game-stage'), 40, 'minijuegos');

      this.heladeria = {
        datos,
        sabores: datos.sabores,
        restante: datos.tiempo,
        puntos: 0,
        atendidos: 0,
        pedido: [],
        armado: [],
        paciencia: 0,
        pacienciaMax: 1,
        activo: true,
      };
      this.armarSabores();

      Minigames.inProgress = true;
      Minigames.exitHandler = () => {
        this.limpiarHeladeria();
        return this.heladeria ? this.heladeria.puntos : 0;
      };

      this.nuevoCliente();
      this.heladeriaTimers.push(setInterval(() => this.tickHeladeria(), 100));
    });
  },

  armarSabores() {
    const st = this.heladeria;
    const cont = document.getElementById('hel-sabores');
    cont.innerHTML = st.sabores.map((s) => `
      <button class="hel-sabor" data-sabor="${s.id}" style="--c:${s.color}" aria-label="${s.nombre}">
        <span class="hel-sabor-bola"></span>
        <span class="hel-sabor-nombre">${s.nombre}</span>
      </button>`).join('');
    cont.querySelectorAll('[data-sabor]').forEach((b) => {
      b.onclick = () => this.agregarBola(b.dataset.sabor, b);
    });
  },

  // Cuantos más clientes atendidos, más largo el pedido y más sabores en juego
  nuevoCliente() {
    const st = this.heladeria;
    if (!st || !document.getElementById('hel-globo')) return;
    const n = st.atendidos;
    const largo = Math.min(4, 1 + Math.floor(n / 3));
    const disponibles = st.sabores.slice(0, Math.min(st.sabores.length, 4 + Math.floor(n / 4)));
    st.pedido = Array.from({ length: largo }, () => azar(disponibles).id);
    st.armado = [];
    st.paciencia = st.pacienciaMax = Math.max(5, 4 + largo * 2.5 - n * 0.1);
    st.activo = true;

    document.querySelectorAll('.hel-sabor').forEach((b) => {
      b.hidden = !disponibles.some((s) => s.id === b.dataset.sabor);
    });
    const cliente = document.getElementById('hel-cliente');
    cliente.textContent = azar(st.datos.clientes);
    cliente.classList.remove('feliz', 'enojado');
    cliente.classList.add('llega');
    document.getElementById('hel-frase').textContent = '';
    document.getElementById('hel-globo').innerHTML = this.helado(st.pedido, st.sabores);
    this.dibujarArmado();
  },

  dibujarArmado() {
    const st = this.heladeria;
    document.getElementById('hel-armado').innerHTML = this.helado(st.armado, st.sabores);
  },

  agregarBola(id, boton) {
    const st = this.heladeria;
    if (!st || !st.activo) return;
    if (id !== st.pedido[st.armado.length]) {
      st.paciencia = Math.max(0, st.paciencia - 1);
      AudioEffects.playTone(200, 'sawtooth', 0.12);
      Minigames.hostReact('oops');
      Minigames.sacudir(boton);
      this.reaccionCliente('enojado', azar(st.datos.frasesMal));
      return;
    }
    st.armado.push(id);
    AudioEffects.playTone(520 + st.armado.length * 90, 'sine', 0.08);
    this.dibujarArmado();
    if (st.armado.length === st.pedido.length) this.servir();
  },

  reaccionCliente(clase, frase) {
    const cliente = document.getElementById('hel-cliente');
    if (!cliente) return;
    cliente.classList.remove('feliz', 'enojado', 'llega');
    cliente.offsetHeight;
    cliente.classList.add(clase);
    const f = document.getElementById('hel-frase');
    if (f) f.textContent = frase;
  },

  servir() {
    const st = this.heladeria;
    st.activo = false;
    // Premia la rapidez: más puntos si sobraba paciencia
    const bono = Math.ceil((st.paciencia / st.pacienciaMax) * 2);
    st.puntos += st.pedido.length * 2 + bono;
    st.atendidos++;
    Minigames.updateHudScore(st.puntos);
    Minigames.spectate('cheer');
    Minigames.hostReact('cheer');
    AudioEffects.playTone(880, 'triangle', 0.18);
    this.reaccionCliente('feliz', azar(st.datos.frasesOk));
    Minigames.celebrar(document.querySelector('.game-stage'), '🍦');
    this.heladeriaTimers.push(setTimeout(() => this.nuevoCliente(), 700));
  },

  tickHeladeria() {
    const st = this.heladeria;
    if (!st || !document.getElementById('hel-globo')) {
      this.limpiarHeladeria();
      return;
    }
    st.restante = Math.max(0, st.restante - 0.1);
    Minigames.updateHudTimer(Math.ceil(st.restante));
    if (st.activo) {
      st.paciencia -= 0.1;
      const barra = document.getElementById('hel-paciencia');
      if (barra) {
        const p = Math.max(0, st.paciencia / st.pacienciaMax);
        barra.style.width = `${p * 100}%`;
        barra.dataset.nivel = p < 0.3 ? 'bajo' : p < 0.6 ? 'medio' : 'alto';
      }
      if (st.paciencia <= 0) this.seVaCliente();
    }
    if (st.restante <= 0) this.terminarHeladeria();
  },

  seVaCliente() {
    const st = this.heladeria;
    st.activo = false;
    AudioEffects.playTone(160, 'sawtooth', 0.2);
    this.reaccionCliente('enojado', '¡Me voy!');
    Minigames.sacudir(document.querySelector('.game-stage'));
    this.heladeriaTimers.push(setTimeout(() => this.nuevoCliente(), 700));
  },

  terminarHeladeria() {
    const st = this.heladeria;
    this.limpiarHeladeria();
    const isRecord = Minigames.saveBestScore('heladeria', st.puntos);
    const n = st.atendidos;
    const titulo = n === 0
      ? 'Hoy no se vendió ningún helado. ¡A practicar!'
      : `Atendiste ${n} ${n === 1 ? 'cliente' : 'clientes'}.`;
    Minigames.showResult(titulo, '🍦', st.puntos, () => Minigames.startIceCreamGame(), isRecord);
  },
});
