import { ico, tituloPantalla } from './iconos.js';
import { PetState } from './mascota-estado.js';

const CLAVE = 'mipetkawaii-metas-v1';

// Metas del día: cada día se eligen 3 de este grupo
const DIARIAS = [
  { id: 'comer', texto: 'Dale de comer a tu mascota', meta: 2, premio: 15 },
  { id: 'jugar', texto: 'Juega minijuegos', meta: 3, premio: 25 },
  { id: 'dormir', texto: 'Acuesta a tu mascota a dormir', meta: 1, premio: 15 },
  { id: 'comprar', texto: 'Compra algo en la Tienda', meta: 1, premio: 20 },
  { id: 'look', texto: 'Guarda un look en el Armario', meta: 1, premio: 20 },
  { id: 'jugar5', evento: 'jugar', texto: 'Juega 5 minijuegos', meta: 5, premio: 40 },
];

// Logros: se ganan una vez y no vencen
const LOGROS = [
  { id: 'jugar-1', evento: 'jugar', texto: 'Tu primer minijuego', meta: 1, premio: 20 },
  { id: 'jugar-10', evento: 'jugar', texto: 'Jugar 10 minijuegos', meta: 10, premio: 50 },
  { id: 'jugar-50', evento: 'jugar', texto: 'Jugar 50 minijuegos', meta: 50, premio: 150 },
  { id: 'comer-25', evento: 'comer', texto: 'Dar de comer 25 veces', meta: 25, premio: 60 },
  { id: 'dormir-10', evento: 'dormir', texto: 'Dormir 10 veces', meta: 10, premio: 60 },
  { id: 'comprar-1', evento: 'comprar', texto: 'Tu primera compra', meta: 1, premio: 20 },
  { id: 'comprar-10', evento: 'comprar', texto: 'Comprar 10 cosas', meta: 10, premio: 100 },
  { id: 'look-3', evento: 'look', texto: 'Guardar 3 looks', meta: 3, premio: 50 },
];

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

// Mismas 3 metas durante todo el día, y cambian al siguiente
function elegirDelDia() {
  const d = new Date();
  const semilla = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const ids = [];
  for (let i = 0; ids.length < 3; i++) {
    const meta = DIARIAS[(semilla * 2 + i) % DIARIAS.length];
    if (!ids.includes(meta.id)) ids.push(meta.id);
  }
  return ids;
}

let datos = { dia: '', ids: [], progreso: {}, cobradas: [], totales: {}, logros: [] };

function cargar() {
  try { datos = { ...datos, ...JSON.parse(localStorage.getItem(CLAVE)) }; } catch { /* partida nueva */ }
  if (datos.dia !== hoy()) datos = { ...datos, dia: hoy(), ids: elegirDelDia(), progreso: {}, cobradas: [] };
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* se sigue sin guardar */ }
}

const eventoDe = (m) => m.evento || m.id;
const diariasHoy = () => datos.ids.map(id => DIARIAS.find(m => m.id === id));
const listaParaCobrar = () => [
  ...diariasHoy().filter(m => (datos.progreso[eventoDe(m)] || 0) >= m.meta && !datos.cobradas.includes(m.id)).map(m => ({ ...m, tipo: 'dia' })),
  ...LOGROS.filter(l => (datos.totales[l.evento] || 0) >= l.meta && !datos.logros.includes(l.id)).map(l => ({ ...l, tipo: 'logro' })),
];

export const Metas = {
  iniciar() {
    cargar();
    guardar();
    document.addEventListener('metas:evento', (e) => this.registrar(e.detail));
    this.actualizarAviso();
  },

  registrar(evento) {
    cargar();
    datos.progreso[evento] = (datos.progreso[evento] || 0) + 1;
    datos.totales[evento] = (datos.totales[evento] || 0) + 1;
    guardar();
    this.actualizarAviso();
    if (document.querySelector('.metas-lista')) this.render();
  },

  // Punto rojo en el botón de la cabecera cuando hay premios para recibir
  actualizarAviso() {
    const boton = document.querySelector('.btn-metas');
    if (boton) boton.classList.toggle('con-premio', listaParaCobrar().length > 0);
  },

  cobrar(tipo, id) {
    const meta = listaParaCobrar().find(m => m.tipo === tipo && m.id === id);
    if (!meta) return;
    (tipo === 'dia' ? datos.cobradas : datos.logros).push(id);
    guardar();
    PetState.addCoins(meta.premio);
    this.actualizarAviso();
    this.render();
  },

  render() {
    cargar();
    const fila = (m, hecho, progreso, tipo) => {
      const listo = progreso >= m.meta;
      const accion = hecho
        ? `<span class="meta-estado hecha">${ico('listo')}</span>`
        : listo
          ? `<button class="card-btn meta-cobrar" data-meta="${tipo}:${m.id}">+${m.premio}</button>`
          : `<span class="meta-premio">${ico('moneda')}${m.premio}</span>`;
      const pct = Math.min(100, Math.round(progreso / m.meta * 100));
      return `
        <li class="meta ${hecho ? 'cobrada' : ''}">
          <div class="meta-info">
            <span class="meta-texto">${m.texto}</span>
            <span class="meta-barra"><span style="width:${pct}%"></span></span>
            <span class="meta-cuenta">${Math.min(progreso, m.meta)} / ${m.meta}</span>
          </div>
          ${accion}
        </li>`;
    };
    const html = `
      ${tituloPantalla('trofeo', 'Metas', 'tienda')}
      <div class="metas-lista">
        <h3 class="metas-seccion">Metas de hoy</h3>
        <ul>${diariasHoy().map(m => fila(m, datos.cobradas.includes(m.id), datos.progreso[eventoDe(m)] || 0, 'dia')).join('')}</ul>
        <h3 class="metas-seccion">Logros</h3>
        <ul>${LOGROS.map(l => fila(l, datos.logros.includes(l.id), datos.totales[l.evento] || 0, 'logro')).join('')}</ul>
      </div>`;
    const contenido = document.getElementById('modal-content');
    contenido.innerHTML = html;
    contenido.querySelectorAll('[data-meta]').forEach(b => {
      b.onclick = () => this.cobrar(...b.dataset.meta.split(':'));
    });
  },
};
