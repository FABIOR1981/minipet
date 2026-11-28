import { Minigames } from './juegos-base.js';
import { AudioEffects } from '../sonidos.js';
// =========================================================
// TORRE-POSTRES.JS — Apilar capas de pastel tocando en el
// momento justo; si la capa cae mal apilada, se acaba el juego.
// =========================================================
Object.assign(Minigames, {
  startCakeGame() {
    this.showCountdown(() => {
      const content = document.getElementById('modal-content');
      const best = Minigames.getBestScore('cake');
      content.innerHTML = `
        ${Minigames.renderHeader('🍰 Torre de Postres', Minigames.renderHUD('🍰', best))}
        <div class="game-stage">
          <canvas id="cakeCanvas"></canvas>
        </div>
        <p class="game-hint">Toca la pantalla para apilar el pastel</p>
      `;

      Minigames.mountSpectator();
      const canvas = document.getElementById('cakeCanvas');
      const ctx = canvas.getContext('2d');
      const { W, H } = Minigames.prepararLienzo(canvas);
      let layers = [{ x: 100, width: 100, y: H - 30 }];
      let currentX = 0;
      let currentSpeed = 3;
      let score = 0;
      let gameOver = false;

      // El pastelero del staff sostiene la capa que se mueve y la suelta cuando tocás
      const STAFF_SIZE = 40;
      const tirador = Minigames.createStaffActor(canvas, STAFF_SIZE, 'tienda');

      const dropLayer = (e) => {
        if (e && e.cancelable) e.preventDefault();
        if (gameOver) return;
        const prev = layers[layers.length - 1];
        const diff = currentX - prev.x;

        if (Math.abs(diff) > prev.width) {
          gameOver = true;
          if (tirador) { tirador.oops(); tirador.destroy(); }
          Minigames.sacudir(canvas.parentElement);
          const isRecord = Minigames.saveBestScore('cake', score);
          Minigames.showResult('La torre cayó. ¿Otra?', '🍰', score, () => Minigames.startCakeGame(), isRecord);
          return;
        }

        score += 10;
        Minigames.updateHudScore(score);
        AudioEffects.playTone(700, 'sine', 0.1);
        Minigames.spectate('cheer');
        if (tirador) tirador.cheer();
        Minigames.celebrar(canvas.parentElement, '✨', '+10');
        const newWidth = prev.width - Math.abs(diff);
        const newX = diff > 0 ? currentX : prev.x;

        layers.push({ x: newX, width: newWidth, y: prev.y - 25 });
        currentX = 0;

        if (layers.length > 8) {
          layers.forEach(l => l.y += 25);
        }
      };

      canvas.addEventListener('touchstart', dropLayer, { passive: false });
      canvas.onclick = dropLayer;

      const handleSpace = (e) => { if (e.code === 'Space') dropLayer(); };
      window.addEventListener('keydown', handleSpace);

      Minigames.inProgress = true;
      Minigames.exitHandler = () => {
        canvas.removeEventListener('touchstart', dropLayer);
        canvas.onclick = null;
        window.removeEventListener('keydown', handleSpace);
        gameOver = true;
        if (tirador) tirador.destroy();
        return score;
      };

      const frameClock = Minigames.createFrameClock();

      function loop(now) {
        const f = frameClock(now); // 1 = un frame a 60 Hz
        if (gameOver) {
          window.removeEventListener('keydown', handleSpace);
          return;
        }

        const prevWidth = layers[layers.length - 1].width;
        const maxX = W - prevWidth;
        currentX += currentSpeed * f;
        if (currentX > maxX) {
          currentX = maxX;
          currentSpeed = -Math.abs(currentSpeed);
        } else if (currentX < 0) {
          currentX = 0;
          currentSpeed = Math.abs(currentSpeed);
        }

        // Si la torre sube demasiado, toda la escena baja para seguir viéndola
        Minigames.paisaje(ctx, W, H, 'torre');
        const topY = Math.min(...layers.map((l) => l.y));
        const camY = Math.max(0, H * 0.45 - topY);
        ctx.save();
        ctx.translate(0, camY);

        layers.forEach((l, i) => {
          ctx.fillStyle = i % 2 === 0 ? '#ff80ab' : '#80cbc4';
          ctx.beginPath();
          ctx.roundRect(l.x, l.y, l.width, 22, 6);
          ctx.fill();
        });

        const currentY = layers[layers.length - 1].y - 25;
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.roundRect(currentX, currentY, prevWidth, 22, 6);
        ctx.fill();
        ctx.restore();
        // El pastelero lleva la capa por encima
        if (tirador) tirador.place(currentX + prevWidth / 2, currentY - 2 + camY);

        requestAnimationFrame(loop);
      }

      requestAnimationFrame(loop);
    });
  }
});
