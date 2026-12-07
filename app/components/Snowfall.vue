<!-- Новогодний снег поверх логотипа в шапке.
     Частицы — мягкие круги в три слоя глубины (боке): задний мелкий и размытый,
     средний, передний крупный. Движение — падение с синусоидальным покачиванием,
     оверлей не ловит курсор (pointer-events: none), будет ниже контента по z-index.
     Параметры генерируются детерминированно (без Math.random и без Date.now),
     чтобы серверный и клиентский рендер совпадали — иначе hydration-mismatch. -->
<template>
  <div
    class="snowfall pointer-events-none absolute inset-0 overflow-hidden"
    aria-hidden="true"
  >
    <span
      v-for="flake in flakes"
      :key="flake.id"
      class="snowflake"
      :class="`snowflake--${flake.layer}`"
      :style="flakeStyle(flake)"
    />
  </div>
</template>

<script setup lang="ts">
type Layer = 'back' | 'mid' | 'front';

interface Snowflake {
  id: number;
  layer: Layer;
  left: number;
  size: number;
  blur: number;
  dur: number;
  delay: number;
  sway: number;
  swayDur: number;
  opacity: number;
}

// Плотность низкая: 12 + 6 + 3 = 21 частица на логотип (по ТЗ ≤ 40–60 на широкий экран).
const LAYERS: { layer: Layer; count: number; size: number[]; blur: number; dur: number[]; opacity: number[] }[] = [
  { layer: 'back', count: 12, size: [1.5, 2], blur: 2, dur: [9, 14], opacity: [0.15, 0.25] },
  { layer: 'mid', count: 6, size: [3, 4], blur: 0.5, dur: [6, 9], opacity: [0.3, 0.4] },
  { layer: 'front', count: 3, size: [5, 6], blur: 0, dur: [4, 6], opacity: [0.4, 0.55] },
];

/** Дробный остаток последовательности золотого сечения — псевдослучайность без Math.random */
const frac = (i: number, seed: number): number => {
  const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

const flakes: Snowflake[] = LAYERS.flatMap((cfg, layerIndex) =>
  Array.from({ length: cfg.count }, (_, n) => {
    const id = layerIndex * 100 + n;
    // Позиции по горизонтали распределены равномерно, а не кучками
    const left = ((n + frac(n, layerIndex + 1) * 0.8) / cfg.count) * 100;
    const size = cfg.size[0] + frac(n, layerIndex + 3) * (cfg.size[1] - cfg.size[0]);
    const dur = cfg.dur[0] + frac(n, layerIndex + 5) * (cfg.dur[1] - cfg.dur[0]);
    const opacity = cfg.opacity[0] + frac(n, layerIndex + 7) * (cfg.opacity[1] - cfg.opacity[0]);
    return {
      id,
      layer: cfg.layer,
      left,
      size,
      blur: cfg.blur,
      dur,
      // Отрицательная задержка: частицы уже в пути, нет пустого старта
      delay: -(frac(n, layerIndex + 9) * dur),
      sway: 2 + frac(n, layerIndex + 11) * 4,
      swayDur: 3 + frac(n, layerIndex + 13) * 3,
      opacity,
    };
  }),
);

const flakeStyle = (flake: Snowflake): Record<string, string> => ({
  'left': `${flake.left}%`,
  '--size': `${flake.size.toFixed(2)}px`,
  '--blur': `${flake.blur}px`,
  '--dur': `${flake.dur.toFixed(2)}s`,
  '--delay': `${flake.delay.toFixed(2)}s`,
  '--sway': `${flake.sway.toFixed(2)}px`,
  '--sway-dur': `${flake.swayDur.toFixed(2)}s`,
  '--opacity': flake.opacity.toFixed(2),
});
</script>

<style scoped>
/* Анимация и частично-прозрачные слои — случай, где Tailwind-утилитами не обойтись
   (динамические CSS-переменные на каждую частицу), поэтому CSS здесь. */
.snowfall {
  /* ниже контента, но выше фона шапки */
  z-index: 0;
}

.snowflake {
  position: absolute;
  top: 0;
  display: block;
  width: var(--size, 2px);
  height: var(--size, 2px);
  border-radius: 9999px;
  background: #94a3b8;
  filter: blur(var(--blur, 0));
  opacity: 0;
  will-change: top, transform;
  animation:
    snow-fall var(--dur, 8s) linear infinite,
    snow-sway var(--sway-dur, 4s) ease-in-out infinite alternate;
  animation-delay: var(--delay, 0s);
}

/* Лёгкая имитация блика у крупных частиц — «мягкий круг», а не плоский кружок */
.snowflake--front {
  background: radial-gradient(circle at 35% 35%, #cbd5e1, #94a3b8 70%);
}

@keyframes snow-fall {
  0% {
    top: -8px;
    opacity: 0;
  }

  10% {
    opacity: var(--opacity, 0.3);
  }

  90% {
    opacity: var(--opacity, 0.3);
  }

  100% {
    top: 100%;
    opacity: 0;
  }
}

/* Покачивание: ease-in-out с alternate даёт синусоиду без резких порывов */
@keyframes snow-sway {
  from {
    transform: translateX(calc(-1 * var(--sway, 3px)));
  }

  to {
    transform: translateX(var(--sway, 3px));
  }
}

/* Тёмная тема (например, схема версии для слабовидящих): холодный белый */
:global(html[data-a11y-scheme='wb']) .snowflake,
:global(html.dark) .snowflake {
  background: #f8fafc;
}

@media (prefers-reduced-motion: reduce) {
  .snowflake {
    display: none;
  }
}
</style>
