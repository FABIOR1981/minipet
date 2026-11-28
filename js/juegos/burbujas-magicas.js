import { Dibujos } from '../dibujos.js';
import { Minigames } from './juegos-base.js';
import { AudioEffects } from '../sonidos.js';
// =========================================================
// BURBUJAS-MAGICAS.JS — Tocar burbujas antes de que se vayan;
// las doradas valen más puntos. Juego a contrarreloj (15s).
// =========================================================
Object.assign(Minigames, {
  startBubbleGame() {
    this.showCountdown(() => {
      const content = document.getElementById('modal-content');
      const best = Minigames.getBestScore('bubble');
      content.innerHTML = `
        ${Minigames.renderHeader('✨ Burbujas Mágicas', Minigames.renderHUD('✨', best, 15))}
        <div class="game-stage">
          <canvas id="bubbleCanvas"></canvas>
        </div>
        <p class="game-hint">Toca las burbujas para atraparlas</p>
      `;

      Minigames.mountSpectator();
      const canvas = document.getElementById('bubbleCanvas');
      const ctx = canvas.getContext('2d');
      const { W, H } = Minigames.prepararLienzo(canvas);
      let bubbles = [];
      let score = 0;
      let timeLeft = 15;
      let stopped = false;

      // Quien sopla las burbujas: la cuidadora del staff, abajo (si no hay, aparecen solas)
      const STAFF_SIZE = 44;
      const tirador = Minigames.createStaffActor(canvas, STAFF_SIZE, 'cuidados');
      let staffX = W / 2;
      let pendiente = null; // { x, y, r, isGolden } esperando que el staff llegue
      if (tirador) tirador.place(staffX, H - 8);

      const timer = setInterval(() => {
        timeLeft--;
        Minigames.updateHudTimer(timeLeft);
        if (timeLeft <= 0) {
          clearInterval(timer);
          if (tirador) tirador.destroy();
          const isRecord = Minigames.saveBestScore('bubble', score);
          Minigames.showResult('Se acabó el tiempo', '✨', score, () => Minigames.startBubbleGame(), isRecord);
        }
      }, 1000);

      const handleTouchBubble = (e) => {
        if (e && e.cancelable) e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const scale = Minigames.getCanvasScale(canvas);
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const mx = (clientX - rect.left) * scale.x;
        const my = (clientY - rect.top) * scale.y;

        // Recorrido hacia atrás: quitar una burbuja no saltea a la siguiente
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (Math.hypot(b.x - mx, b.y - my) < b.r + 8) { // Margen táctil
            score += b.isGolden ? 15 : 5;
            Minigames.updateHudScore(score);
            AudioEffects.playTone(b.isGolden ? 1000 : 750, 'sine', 0.1);
            Minigames.spectate('cheer');
            if (tirador) tirador.cheer();
            Minigames.celebrar(canvas.parentElement, b.isGolden ? '🌟' : '✨', `+${b.isGolden ? 15 : 5}`);
            bubbles.splice(i, 1);
          }
        }
      };

      canvas.addEventListener('touchstart', handleTouchBubble, { passive: false });
      canvas.onclick = handleTouchBubble;

      Minigames.inProgress = true;
      Minigames.exitHandler = () => {
        stopped = true;
        clearInterval(timer);
        if (tirador) tirador.destroy();
        canvas.removeEventListener('touchstart', handleTouchBubble);
        canvas.onclick = null;
        return score;
      };

      const frameClock = Minigames.createFrameClock();

      function loop(now) {
        const f = frameClock(now); // 1 = un frame a 60 Hz
        if (stopped || timeLeft <= 0) return;

        if (!pendiente && Math.random() < 0.08 * f && bubbles.length < 7) {
          pendiente = {
            x: Math.random() * 250 + 25,
            y: Math.random() * (H - 110) + 40,
            r: Math.random() * 8 + 16,
            isGolden: Math.random() < 0.3
          };
        }
        if (pendiente) {
          if (!tirador) {
            bubbles.push({ ...pendiente, tx: pendiente.x, ty: pendiente.y });
            pendiente = null;
          } else {
            // La cuidadora se desliza hasta debajo del lugar elegido y sopla; la burbuja sube hasta ahí
            staffX += (pendiente.x - staffX) * Math.min(1, 0.2 * f);
            if (Math.abs(pendiente.x - staffX) < 4) {
              bubbles.push({ x: staffX, y: H - 52, tx: pendiente.x, ty: pendiente.y, r: pendiente.r, isGolden: pendiente.isGolden });
              if (pendiente.isGolden) tirador.cheer(); else tirador.nod();
              pendiente = null;
            }
          }
        }
        if (tirador) tirador.place(staffX, H - 8);

        Minigames.paisaje(ctx, W, H, 'burbujas');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        bubbles.forEach(b => {
          // La burbuja soplada viaja hasta su lugar
          b.x += (b.tx - b.x) * Math.min(1, 0.1 * f);
          b.y += (b.ty - b.y) * Math.min(1, 0.1 * f);
          // Aro de vidrio detrás del dibujo, para que se lea como burbuja
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * 1.15, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.stroke();
          ctx.font = `${b.r * 2}px sans-serif`;
          Dibujos.dibujar(ctx, b.isGolden ? '🌟' : '🫧', b.x, b.y);
        });

        requestAnimationFrame(loop);
      }

      requestAnimationFrame(loop);
    });
  }
});
