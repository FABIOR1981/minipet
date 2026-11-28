import { ico } from './iconos.js';
import { PetState } from './mascota-estado.js';

const CLAVE = 'mipetkawaii-regalo-v1';
const PREMIOS = [20, 25, 30, 35, 40, 50, 100];

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const ayer = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

function leer() {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; }
}
function guardar(datos) {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch { /* sin almacenamiento: se sigue sin racha */ }
}

export const RegaloDiario = {
  // primeraVisita: el regalo empieza al día siguiente, para no pisar la bienvenida
  iniciar(primeraVisita) {
    const datos = leer();
    if (primeraVisita) {
      guardar({ ultimo: hoy(), racha: 0 });
      return;
    }
    if (datos.ultimo === hoy()) return;
    const racha = datos.ultimo === ayer() ? (datos.racha || 0) + 1 : 1;
    setTimeout(() => this.mostrar(racha), 700);
  },

  mostrar(racha) {
    const dia = (racha - 1) % PREMIOS.length;
    const premio = PREMIOS[dia];
    const fondo = document.createElement('div');
    fondo.className = 'aviso-fondo';
    const dias = PREMIOS.map((p, i) => `
      <li class="regalo-dia ${i < dia ? 'hecho' : ''} ${i === dia ? 'hoy' : ''}">
        <span class="regalo-num">${i + 1}</span>
        ${ico('moneda')}
        <span class="regalo-monto">${p}</span>
      </li>`).join('');
    fondo.innerHTML = `
      <section class="aviso-caja regalo-caja" role="dialog" aria-modal="true" aria-labelledby="regalo-titulo">
        <span class="aviso-ico tinte-tienda">${ico('moneda')}</span>
        <h3 id="regalo-titulo" class="aviso-titulo">Regalo del día</h3>
        <p class="aviso-texto">${racha > 1 ? `¡${racha} días seguidos! ` : ''}Volvé cada día para ganar más.</p>
        <ol class="regalo-lista">${dias}</ol>
        <div class="aviso-botones"><button class="card-btn aviso-principal">Recibir ${premio} monedas</button></div>
      </section>`;
    fondo.querySelector('button').onclick = () => {
      guardar({ ultimo: hoy(), racha });
      PetState.addCoins(premio);
      fondo.remove();
    };
    document.getElementById('app-container').appendChild(fondo);
  },
};
