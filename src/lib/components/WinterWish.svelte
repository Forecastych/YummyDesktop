<script lang="ts">
  import { CalendarDays, ChevronRight, Compass, Dice5, Flame, History, LibraryBig, MailOpen, X } from '@lucide/svelte'
  import { onDestroy } from 'svelte'
  import sheet0 from '../assets/winter-wish/sheet-0.webp'
  import sheet1 from '../assets/winter-wish/sheet-1.webp'
  import sheet2 from '../assets/winter-wish/sheet-2.webp'
  import { settings } from '../stores/settings.svelte'
  import { cardForDay, lightWishBadge, rollToday, spinToday, winterWish } from '../winterWish.svelte'

  const prizes = [
    { Icon: LibraryBig, title: 'Подборка на вечер', description: 'Найди историю на тихий зимний вечер.', path: '/collections', action: 'К коллекциям' },
    { Icon: Dice5, title: 'Тайтл-сюрприз', description: 'Вытяни случайное аниме для следующего вечера.', path: '/random', action: 'К случайному аниме' },
    { Icon: Flame, title: 'Зимний огонёк', description: 'Зажги маленький золотой огонёк на сегодняшней открытке.', action: 'Зажечь огонёк' },
    { Icon: History, title: 'Вечер без поиска', description: 'Продолжи с той серии, на которой остановился.', path: '/history', action: 'К истории просмотра' },
    { Icon: Compass, title: 'Выбор дня', description: 'Может быть, в рекомендациях уже ждёт новый любимый тайтл.', path: '/for-you', action: 'К рекомендациям' },
    { Icon: CalendarDays, title: 'Серия на вечер', description: 'Загляни в расписание и выбери, с чего начать просмотр.', path: '/schedule', action: 'К расписанию' },
  ]
  const sheets = [sheet0, sheet1, sheet2]
  const rimTicks = Array.from({ length: 48 }, (_, index) => index)

  let trigger: HTMLButtonElement
  let dialog: HTMLDialogElement
  let rotor: SVGGElement
  let animation: Animation | undefined
  let spinning = $state(false)
  let angle = $state(0)
  let shown = $state(rollToday())
  let card = $derived(shown && cardForDay(shown.day))
  let prize = $derived(shown && prizes[shown.pick])
  let lit = $derived(shown !== null && winterWish.badgeDay === shown.day)

  onDestroy(() => {
    animation?.cancel()
    animation = undefined
  })

  function showWheel() {
    shown = rollToday()
    angle = shown ? -shown.pick * 60 : 0
    dialog.showModal()
  }

  function onClose() {
    animation?.cancel()
    animation = undefined
    spinning = false
    shown = rollToday()
    trigger?.focus({ preventScroll: true })
  }

  async function spin() {
    if (spinning || shown) return

    const outcome = spinToday()
    const stop = -outcome.pick * 60
    if (!settings.reduceMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches && rotor.animate) {
      spinning = true
      const current = rotor.animate([
        { transform: 'rotate(0deg)' },
        { transform: `rotate(${4 * 360 + stop}deg)` },
      ], { duration: 1750, easing: 'cubic-bezier(.14,.66,.15,1)', fill: 'forwards' })
      animation = current
      await current.finished.catch(() => {})
      if (animation !== current) return
      animation = undefined
      current.cancel()
    }
    angle = stop
    shown = outcome
    spinning = false
    dialog.scrollTop = 0
  }
</script>

<button class="wish-trigger" type="button" aria-haspopup="dialog" bind:this={trigger} onclick={showWheel}>
  <svg class="trigger-mark" viewBox="0 0 42 46" aria-hidden="true" focusable="false" fill="none">
    <path d="M21 2v3M5 8h4M7 6v4M33 8h4M35 6v4" class="mark-frost" />
    <circle cx="21" cy="26" r="17" class="mark-rim" />
    <circle cx="21" cy="26" r="13.5" class="mark-inset" />
    <path d="M21 12.5v27M9.3 19.25l23.4 13.5m0-13.5L9.3 32.75" class="mark-spokes" />
    <path d="M17 7h8l-4 8z" class="mark-pointer" />
    <circle cx="21" cy="26" r="3.4" class="mark-hub" />
    <path d="M14 15.5h.01M28 15.5h.01M33.5 26h.01M28 36.5h.01M14 36.5h.01M8.5 26h.01" class="mark-dot" />
  </svg>
  <span class="trigger-copy">
    <strong>Колесо пожеланий</strong>
    <small>Новогодняя открытка и бонус дня</small>
  </span>
  <span class="trigger-action" aria-hidden="true">{shown ? 'Открыть' : 'Крутить'} <ChevronRight size={15} strokeWidth={1.7} /></span>
</button>

<dialog
  bind:this={dialog}
  aria-labelledby="wish-title"
  onclose={onClose}
  onclick={(event) => event.target === dialog && dialog.close()}
>
  <div class="wish-window">
    <header class="wish-header">
      <h2 id="wish-title">Колесо пожеланий</h2>
      <form method="dialog"><button class="icon-btn wish-close" aria-label="Закрыть" type="submit"><X size={19} /></button></form>
    </header>

    <div class="wish-layout" class:has-result={shown !== null}>
      <div class="wish-game">
        <svg class="wish-wheel" viewBox="0 0 280 284" aria-hidden="true" focusable="false">
          <circle class="wheel-rim" cx="140" cy="144" r="134" />
          <circle class="wheel-rim-line" cx="140" cy="144" r="129" />
          {#each rimTicks as tick (tick)}
            <path class:tick-major={tick % 4 === 0} class="rim-tick" d="M140 16v5" transform="rotate({tick * 7.5} 140 144)" />
          {/each}
          <circle class="wheel-face" cx="140" cy="144" r="118" />
          <g class="rotor" bind:this={rotor} style:transform="rotate({angle}deg)">
            {#each prizes as cell, index (cell.title)}
              <g transform="rotate({index * 60} 140 144)" class:selected={shown?.pick === index}>
                <path class="sector" d="M140 144 84 47 A112 112 0 0 1 196 47Z" />
                <path class="inner-arc" d="M99 62a92 92 0 0 1 82 0" />
                <circle class="sector-line" cx="140" cy="75" r="20" />
                <g transform="translate(128 63)"><cell.Icon size={24} strokeWidth={1.5} /></g>
              </g>
            {/each}
          </g>
          <circle class="wheel-hub" cx="140" cy="144" r="21" />
          <circle class="hub-ring" cx="140" cy="144" r="15.5" />
          <path class="hub-detail" d="M140 135v18m-8-13 16 8m0-8-16 8" />
          <path class="wheel-pointer" d="M126 5h28l-14 29z" />
          <path class="pointer-line" d="M140 11v12" />
        </svg>
        {#if !shown}
          <button class="btn accent wish-spin" type="button" disabled={spinning} onclick={spin}>
            {spinning ? 'Колесо крутится…' : 'Крутить колесо'}
          </button>
        {/if}
        <p>{shown ? 'Снова можно завтра' : 'Один раз в день'}</p>
      </div>

      <div class="wish-result" aria-live="polite" aria-atomic="true">
        {#if card && prize}
          <article class="wish-card">
            <div class="wish-paint" role="img" aria-label={card.art}
              style:background-image={'url(' + sheets[card.sheet] + ')'} style:background-position={card.x + '% ' + card.y + '%'}>
              {#if lit}<span class="card-flame" role="img" aria-label="Зимний огонёк"><Flame size={15} strokeWidth={1.8} /></span>{/if}
            </div>
            <div class="card-copy"><h3>{card.title}</h3><p>{card.wish}</p></div>
          </article>
          <div class="wish-bonus">
            <span class="bonus-icon" aria-hidden="true"><prize.Icon size={19} strokeWidth={1.6} /></span>
            <div><h3>{prize.title}</h3><p>{prize.description}</p></div>
            {#if prize.path}
              <a class="btn small" href={'#' + prize.path} onclick={() => dialog.close()}>{prize.action}</a>
            {:else}
              <button class="btn small" type="button" disabled={lit} onclick={lightWishBadge}>
                {lit ? 'Огонёк зажжён' : prize.action}
              </button>
            {/if}
          </div>
        {:else}
          <div class="wish-empty">
            <span aria-hidden="true"><MailOpen size={29} strokeWidth={1.45} /></span>
            <h3>Твоя открытка на сегодня</h3>
            <p>Крути колесо, чтобы открыть пожелание и узнать бонус.</p>
          </div>
        {/if}
      </div>
    </div>
  </div>
</dialog>

<style>
  .wish-trigger,
  dialog {
    --wish-gold: var(--accent);
    --wish-brass: #a88651;
    --wish-rim: #5f523a;
    --wish-ink: #181b23;
  }

  .wish-trigger {
    width: 100%;
    min-width: 0;
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    padding: 6px clamp(10px, 1.5vw, 18px);
    border: 1px solid color-mix(in srgb, var(--wish-brass) 70%, var(--line));
    border-radius: var(--radius);
    background: linear-gradient(105deg, color-mix(in srgb, var(--panel) 91%, var(--wish-gold)), var(--panel) 65%);
    color: var(--text);
    text-align: left;
    cursor: pointer;
  }

  .wish-trigger:hover { border-color: var(--wish-gold); }
  .wish-trigger:focus-visible { outline-offset: 3px; }
  .trigger-mark { display: block; width: 37px; height: auto; }
  .mark-frost, .mark-spokes { stroke: var(--wish-brass); stroke-width: 1.3; stroke-linecap: round; }
  .mark-rim { fill: var(--panel-3); stroke: var(--wish-gold); stroke-width: 1.5; }
  .mark-inset { stroke: var(--wish-brass); stroke-width: .8; }
  .mark-pointer, .mark-hub { fill: var(--wish-gold); stroke: var(--wish-ink); stroke-width: 1.2; stroke-linejoin: round; }
  .mark-dot { stroke: var(--wish-gold); stroke-width: 1.7; stroke-linecap: round; }
  .trigger-copy { display: grid; min-width: 0; }
  .trigger-copy strong { font-size: 15px; line-height: 1.26; }
  .trigger-copy small { margin-top: 2px; color: var(--text-2); font-size: 12px; line-height: 1.3; }
  .trigger-action {
    padding: 5px 8px 5px 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--wish-rim);
    border-radius: var(--radius-sm);
    background: var(--panel-3);
    color: var(--wish-gold);
    font-size: 12px;
    font-weight: 650;
  }

  dialog {
    width: min(760px, calc(100% - 24px));
    max-height: calc(100% - 24px);
    padding: 0;
    border: 1px solid var(--wish-rim);
    border-radius: var(--radius);
    background: var(--panel);
    color: var(--text);
    box-shadow: 0 20px 50px #0009;
  }

  dialog::backdrop { background: #070a13ba; }
  .wish-window { container: wish-dialog / inline-size; }
  .wish-header {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px clamp(12px, 3vw, 22px);
    border-bottom: 1px solid var(--wish-rim);
    background: var(--panel-3);
  }
  .wish-header h2 { margin: 0; font-size: 17px; }
  .wish-close {
    display: grid;
    place-items: center;
    min-width: 30px;
    min-height: 30px;
    border-radius: var(--radius-sm);
    color: var(--text-2);
    background: transparent;
  }
  .wish-close:hover { color: var(--wish-gold); }

  .wish-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.32fr); gap: 18px; padding: 18px; }
  .wish-game { display: grid; justify-items: center; align-content: center; gap: 10px; text-align: center; }
  .wish-game p, .wish-result p { margin: 0; color: var(--text-2); font-size: 13px; }
  .wish-spin { min-width: min(100%, 164px); }
  .wish-wheel { display: block; width: min(100%, 276px); height: auto; }
  .wheel-rim { fill: var(--wish-ink); stroke: var(--wish-brass); stroke-width: 1.5; }
  .wheel-rim-line { fill: none; stroke: var(--wish-rim); }
  .rim-tick { stroke: var(--wish-rim); stroke-width: 1.2; stroke-linecap: round; }
  .rim-tick.tick-major { stroke: var(--wish-gold); stroke-width: 1.7; }
  .wheel-face { fill: var(--panel-3); stroke: var(--wish-brass); stroke-width: 1.3; }
  .rotor { transform-origin: 140px 144px; color: var(--wish-gold); }
  .sector { fill: var(--panel-2); stroke: var(--wish-rim); }
  .rotor > :nth-child(even) .sector { fill: var(--panel-3); }
  .rotor > .selected .sector { fill: color-mix(in srgb, var(--panel) 75%, var(--wish-gold)); stroke: var(--wish-gold); }
  .inner-arc { fill: none; stroke: var(--wish-rim); stroke-linecap: round; }
  .sector-line { fill: var(--panel-3); stroke: var(--wish-rim); }
  .wheel-hub { fill: var(--wish-ink); stroke: var(--wish-gold); stroke-width: 1.6; }
  .hub-ring { fill: none; stroke: var(--wish-rim); }
  .hub-detail { fill: none; stroke: var(--wish-gold); stroke-width: 1.5; stroke-linecap: round; }
  .wheel-pointer { fill: var(--wish-gold); stroke: var(--wish-ink); stroke-linejoin: round; stroke-width: 2; }
  .pointer-line { stroke: var(--wish-brass); stroke-width: 1.2; stroke-linecap: round; }

  .wish-result { display: grid; align-content: center; gap: 10px; }
  .wish-empty {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 8px;
    min-height: 180px;
    padding: 14px;
    border: 1px dashed var(--wish-rim);
    border-radius: var(--radius);
    text-align: center;
  }
  .wish-empty > span { display: grid; place-items: center; width: 51px; height: 51px; color: var(--wish-gold); }
  .wish-empty h3, .wish-bonus h3 { margin: 0; font-size: 14px; }
  .wish-card { overflow: hidden; border: 1px solid var(--wish-rim); border-radius: var(--radius); background: var(--panel-3); }
  .wish-paint { display: block; position: relative; aspect-ratio: 3 / 2; background-size: 300% 300%; background-repeat: no-repeat; }
  .card-copy { padding: 10px 12px 12px; }
  .card-copy h3 { margin: 0 0 3px; color: var(--wish-gold); font-size: 16px; }
  .card-flame, .bonus-icon {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 1px solid var(--wish-rim);
    border-radius: var(--radius-sm);
    background: var(--panel-3);
    color: var(--wish-gold);
  }
  .card-flame { position: absolute; top: 8px; right: 8px; border-radius: 50%; }
  .wish-bonus { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: 7px 10px; }
  .wish-bonus .btn { grid-column: 2; justify-self: start; white-space: normal; }

  @container wish-dialog (max-width: 600px) {
    .wish-layout { grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 12px; }
    .wish-layout.has-result .wish-result { grid-row: 1; }
    .wish-wheel { width: min(100%, 176px, 32dvh); }
    .wish-empty { min-height: 112px; }
    .wish-card { display: grid; grid-template-columns: min(42%, 235px) minmax(0, 1fr); align-items: center; }
  }

  @container wish-dialog (max-width: 360px) {
    .wish-card { grid-template-columns: minmax(0, 1fr); }
    .wish-paint { width: min(100%, 220px); justify-self: center; }
  }

  @media (max-width: 370px) {
    .wish-trigger { gap: 8px; }
    .trigger-mark { width: 31px; }
    .trigger-action { padding-inline: 5px; }
  }
</style>
