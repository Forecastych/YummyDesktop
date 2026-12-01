<script lang="ts">
  import { FolderOpen, RefreshCw } from '@lucide/svelte'
  import { clearCache } from '../lib/api/client'
  import { imgCacheClear, imgCacheStats, isTauri, openExternal, openLogDir, type ImgCacheStats } from '../lib/native'
  import { GLASS_CLARITY, IMAGE_CACHE_SIZES, settings, UI_SCALES } from '../lib/stores/settings.svelte'
  import { checkUpdates, installUpdate, updates } from '../lib/stores/updates.svelte'
  import { auth } from '../lib/stores/auth.svelte'
  import { errorText } from '../lib/query.svelte'
  import { planImport, runImport, type ImportPlan } from '../lib/shikiImport'
  import { LISTS } from '../lib/api/types'

  let cleared = $state(false)
  let images: ImgCacheStats | null = $state(null)
  let imagesBusy = $state(false)

  const mb = (bytes: number) => (bytes < 1024 * 1024 ? '< 1' : Math.round(bytes / 1024 / 1024).toLocaleString('ru'))

  // Счётчики живут в Rust и меняются фоном (докачка, вытеснение) — обновляем, пока открыта страница.
  $effect(() => {
    if (!isTauri) return
    const tick = async () => (images = (await imgCacheStats()) ?? images)
    tick()
    const t = setInterval(tick, 3000)
    return () => clearInterval(t)
  })

  async function clearImages() {
    imagesBusy = true
    images = (await imgCacheClear()) ?? images
    imagesBusy = false
  }

  function clearApiCache() {
    clearCache()
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('yd.cache:')) localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
    cleared = true
    setTimeout(() => (cleared = false), 2000)
  }

  const version = __APP_VERSION__
  const builtInDiscord = !!import.meta.env.VITE_DISCORD_CLIENT_ID

  // ---- импорт с Shikimori ----
  let shikiUser = $state('')
  const linkedShiki = $derived(auth.profile?.ids?.shikimori)
  let plan: ImportPlan | null = $state(null)
  let importBusy = $state('')
  let importError = $state('')
  let imported = $state(-1)

  async function findShiki() {
    const user = shikiUser.trim() || String(linkedShiki?.id ?? '')
    if (!user) return
    importError = ''
    imported = -1
    plan = null
    importBusy = 'Читаю список Shikimori…'
    try {
      plan = await planImport(user, (done, total) => (importBusy = `Ищу тайтлы на YummyAnime: ${done} из ${total}`))
    } catch (e) {
      importError = errorText(e)
    } finally {
      importBusy = ''
    }
  }

  async function confirmImport() {
    const uid = auth.profile?.id
    if (!plan || !uid) return
    const items = plan.items
    importError = ''
    try {
      importBusy = 'Добавляю…'
      imported = await runImport(uid, items, (done) => (importBusy = `Добавляю: ${done} из ${items.length}`))
      plan = null
    } catch (e) {
      importError = errorText(e)
    } finally {
      importBusy = ''
    }
  }

  const byList = (p: ImportPlan) =>
    LISTS.map((l) => ({ title: l.title, n: p.items.filter((x) => x.list === l.id).length })).filter((x) => x.n)
</script>

{#snippet toggle(key: 'autoSkipOpening' | 'autoSkipEnding' | 'autoNext' | 'resume' | 'notifyEpisodes' | 'notifyMessages' | 'closeToTray' | 'dataSaver' | 'winterTheme' | 'reduceMotion' | 'discordRpc', title: string, hint = '')}
  <label class="row">
    <span class="text">
      <span>{title}</span>
      {#if hint}<small>{hint}</small>{/if}
    </span>
    <input type="checkbox" class="switch" bind:checked={settings[key]} />
  </label>
{/snippet}

<div class="container page">
  <section class="block">
    <h1 class="block-title">Настройки</h1>

    <h2>Плеер</h2>
    {@render toggle('autoSkipOpening', 'Автоматически пропускать опенинг', 'Если у серии размечен опенинг. То же есть в шестерёнке плеера.')}
    {@render toggle('autoSkipEnding', 'Автоматически пропускать эндинг')}
    {@render toggle('autoNext', 'Автопереход к следующей серии', 'Отсчёт 5 секунд после окончания серии.')}
    {@render toggle('resume', 'Продолжать с места остановки')}

    <h2>Уведомления</h2>
    {@render toggle('notifyEpisodes', 'Уведомления Windows', 'Новые серии из «Подписок» и уведомления сайта (ответы, лайки, друзья). То же, что галочка в меню трея.')}
    {@render toggle('notifyMessages', 'Уведомления о личных сообщениях', 'Пока окно открыто на этом диалоге, уведомлений о нём нет.')}
    {@render toggle('closeToTray', 'Сворачивать в трей при закрытии', 'Крестик прячет окно, приложение работает в фоне. Выйти — правой кнопкой по значку в трее.')}

    {#if isTauri}
      <h2>Discord</h2>
      {@render toggle('discordRpc', 'Статус «Смотрит» в Discord', 'Название, серия и сколько осталось. Нужен запущенный Discord на этом компьютере.')}
      {#if settings.discordRpc}
        <label class="row">
          <span class="text">
            <span>Application ID</span>
            <small>
              {builtInDiscord ? 'Пусто — встроенный в сборку.' : 'В сборке своего нет — создайте приложение на discord.com/developers и вставьте его Application ID.'}
              От названия приложения зависит надпись «Смотрит …».
            </small>
          </span>
          <input class="input narrow" type="text" inputmode="numeric" spellcheck="false" placeholder={builtInDiscord ? 'встроенный' : 'не задан'} bind:value={settings.discordClientId} />
        </label>
      {/if}
    {/if}

    {#if isTauri && auth.profile}
      <h2>Импорт</h2>
      <div class="row import">
        <span class="text">
          <span>Списки с Shikimori</span>
          <small>
            Тайтлы из «Смотрю», «В планах», «Просмотрено», «Брошено» и «Отложено» с оценками. То, что уже есть в
            ваших списках, не трогаем.
          </small>
        </span>
        <span class="narrow import-form">
          <input
            class="input"
            type="text"
            spellcheck="false"
            placeholder={linkedShiki ? `${linkedShiki.nickname} (привязан)` : 'ник или id на Shikimori'}
            bind:value={shikiUser}
            onkeydown={(e) => e.key === 'Enter' && findShiki()}
          />
          <button class="btn small" disabled={!!importBusy || (!shikiUser.trim() && !linkedShiki)} onclick={findShiki}>Найти</button>
        </span>
      </div>
      {#if importBusy || importError || plan || imported >= 0}
        <div class="import-result">
          {#if importBusy}
            <span class="muted">{importBusy}</span>
          {:else if importError}
            <span class="err">{importError}</span>
          {:else if plan}
            <p>
              На Shikimori {plan.total}. Новых для YummyAnime — <b>{plan.items.length}</b>{#if plan.already}, уже в списках — {plan.already}{/if}{#if plan.missing}, нет на сайте — {plan.missing}{/if}.
            </p>
            {#if plan.items.length}
              <p class="muted">{byList(plan).map((x) => `${x.title}: ${x.n}`).join(' · ')}</p>
              <p class="update">
                <button class="btn small primary" onclick={confirmImport}>Добавить {plan.items.length}</button>
                <button class="btn small" onclick={() => (plan = null)}>Отмена</button>
              </p>
            {/if}
          {:else}
            <span>Готово: добавлено {imported}.</span>
          {/if}
        </div>
      {/if}
    {/if}

    <h2>Интерфейс и трафик</h2>
    {@render toggle('winterTheme', 'Новогоднее оформление', 'Тема «Снежный город» и колесо пожеланий на главной.')}
    <label class="row">
      <span class="text">
        <span>Язык описаний и названий</span>
        <small>Как в заголовке Lang у API сайта.</small>
      </span>
      <select class="select narrow" bind:value={settings.lang} onchange={() => clearCache()}>
        <option value="ru">Русский</option>
        <option value="uk">Українська</option>
        <option value="en">English</option>
      </select>
    </label>
    <label class="row">
      <span class="text">
        <span>Масштаб интерфейса</span>
        <small>Ctrl+= и Ctrl+− — крупнее и мельче, Ctrl+0 — по умолчанию.</small>
      </span>
      <select class="select narrow" bind:value={settings.uiScale}>
        {#each UI_SCALES as s (s)}
          <option value={s}>{Math.round(s * 100)}%{s === 1.2 ? ' (по умолчанию)' : ''}</option>
        {/each}
      </select>
    </label>
    <label class="row">
      <span class="text">
        <span>Прозрачность стекла</span>
        <small>Кнопки плеера, меню и всплывающие сообщения. Меньше — темнее и читаемее на светлой картинке.</small>
      </span>
      <span class="narrow glass-set">
        <span class="glass-demo" aria-hidden="true">
          <span class="glass">{settings.glassClarity}%</span>
        </span>
        <input
          type="range"
          class="range"
          min={GLASS_CLARITY.min}
          max={GLASS_CLARITY.max}
          step="5"
          bind:value={settings.glassClarity}
          ondblclick={() => (settings.glassClarity = GLASS_CLARITY.def)}
          title="Двойной щелчок — по умолчанию ({GLASS_CLARITY.def}%)"
        />
      </span>
    </label>
    {@render toggle('dataSaver', 'Экономия трафика', 'Постеры в меньшем разрешении.')}
    {@render toggle('reduceMotion', 'Без анимаций')}
    <div class="row">
      <span class="text">
        <span>Кэш ответов сервера</span>
        <small>Главная, каталог жанров и расписание сохраняются на диск и открываются мгновенно.</small>
      </span>
      <button class="btn small" onclick={clearApiCache}>{cleared ? 'Очищено' : 'Очистить'}</button>
    </div>
    {#if isTauri}
      <label class="row">
        <span class="text">
          <span>Кэш картинок</span>
          <small>
            Постеры и аватары сохраняются на диск и при следующем показе не качаются заново.
            {#if images}Занято {mb(images.size)} МБ, файлов: {images.files.toLocaleString('ru')}.{/if}
            Сверх лимита удаляются давно не открывавшиеся.
          </small>
        </span>
        <select class="select narrow" bind:value={settings.imageCacheMb}>
          {#each IMAGE_CACHE_SIZES as s (s)}
            <option value={s}>{s >= 1000 ? `${s / 1000} ГБ` : `${s} МБ`}</option>
          {/each}
        </select>
      </label>
      <div class="row">
        <span class="text">
          <span>Очистить кэш картинок</span>
          <small>Картинки скачаются заново по мере просмотра.</small>
        </span>
        <button class="btn small" disabled={imagesBusy || !images?.files} onclick={clearImages}>
          {imagesBusy ? 'Очищаю…' : images && !images.files ? 'Пусто' : 'Очистить'}
        </button>
      </div>
    {/if}

    <h2>Для разработчиков</h2>
    <label class="row">
      <span class="text">
        <span>Токен приложения (X-Application)</span>
        <small>Публичный токен из раздела «Приложения» на сайте. Пусто — используется встроенный в сборку.</small>
      </span>
      <input class="input narrow" type="text" spellcheck="false" placeholder="не задан" bind:value={settings.appToken} />
    </label>

    <h2>О приложении</h2>
    <div class="about">
      <p>
        <b>YummyAnime Desktop {version}</b> — неофициальный десктоп-клиент для
        <button class="link" onclick={() => openExternal('https://yummyani.me')}>YummyAnime</button>. Без рекламы,
        некоммерческий, с открытым исходным кодом.
      </p>
      {#if isTauri}
        <p class="update">
          <button class="btn small" disabled={updates.checking || updates.progress !== null} onclick={checkUpdates}>
            <RefreshCw size={14} /> Проверить обновления
          </button>
          {#if updates.checking}
            <span class="muted">Проверяю…</span>
          {:else if updates.error}
            <span class="err">{updates.error}</span>
          {:else if updates.version}
            <span>Доступна версия {updates.version}</span>
            <button class="btn small primary" disabled={updates.progress !== null} onclick={installUpdate}>Обновить</button>
          {:else if updates.checked}
            <span class="muted">Установлена последняя версия</span>
          {/if}
        </p>
        <p class="update">
          <button class="btn small" onclick={openLogDir}><FolderOpen size={14} /> Открыть папку логов</button>
          <span class="muted">Если что-то сломалось — приложите файл yummianime.log к сообщению об ошибке.</span>
        </p>
      {/if}
      <p class="muted">
        Весь контент, постеры и видео принадлежат сайту и правообладателям; приложение только показывает их через
        публичное API. История, подписки и настройки хранятся локально на этом компьютере.
      </p>
      <p class="muted">Горячие клавиши: Ctrl+K или / — поиск, Alt+← — назад, F11 — полный экран, Ctrl+= / Ctrl+− / Ctrl+0 — масштаб.</p>
    </div>
  </section>
</div>

<style>
  .page {
    max-width: 860px;
    padding-top: 16px;
    padding-bottom: 32px;
  }
  h2 {
    margin: 0;
    padding: 16px 18px 6px;
    font-size: 12px;
    text-transform: uppercase;
    color: var(--accent);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 10px 18px;
    border-bottom: 1px solid var(--line);
    cursor: pointer;
  }
  .row:hover {
    background: var(--panel-2);
  }
  .text {
    display: flex;
    flex-direction: column;
  }
  small {
    font-size: 12px;
    color: var(--muted);
  }
  .narrow {
    width: 260px;
    flex: none;
  }
  .switch {
    appearance: none;
    position: relative;
    width: 38px;
    height: 20px;
    flex: none;
    border-radius: 10px;
    background: var(--line-2);
    cursor: pointer;
    transition: background 0.15s;
  }
  .switch::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.15s;
  }
  .switch:checked {
    background: var(--green);
  }
  .switch:checked::after {
    transform: translateX(18px);
  }
  /* Образец стекла поверх пёстрой подложки — видно, как меняется прозрачность. */
  .glass-set {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .glass-demo {
    display: grid;
    place-items: center;
    height: 52px;
    border-radius: 12px;
    background:
      repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0 8px, transparent 8px 16px),
      linear-gradient(90deg, #f66, #fb5, #6cf);
  }
  .glass-demo .glass {
    padding: 6px 18px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .range {
    width: 100%;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .about {
    padding: 4px 18px 16px;
    line-height: 1.6;
  }
  .about p {
    margin: 6px 0;
  }
  .link {
    color: var(--accent);
    text-decoration: underline;
  }
  .update {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .err {
    color: var(--accent);
  }
  .import {
    cursor: default;
  }
  .import-form {
    display: flex;
    gap: 8px;
  }
  .import-form .input {
    flex: 1;
    min-width: 0;
  }
  .import-result {
    padding: 10px 18px;
    border-bottom: 1px solid var(--line);
  }
  .import-result p {
    margin: 4px 0;
  }
</style>
