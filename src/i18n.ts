import { ref, watch } from 'vue'
import type { ScreenshotWarning } from './domain/screenshot'

export type Locale = 'ru' | 'en'
export const LOCALES: readonly Locale[] = ['ru', 'en']

const STORAGE_KEY = 'dark-carnival-candy/lang'

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'ru' || saved === 'en') return saved
  } catch {
    // storage may be unavailable (private mode) — fall back to the browser language
  }
  const langs = typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : []
  return langs.some((l) => /^(ru|be|uk|kk)\b/i.test(l)) ? 'ru' : 'en'
}

export const locale = ref<Locale>(initialLocale())

// ---------------------------------------------------------------- plurals

function pluralRu(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return many
  if (b > 1 && b < 5) return few
  if (b === 1) return one
  return many
}
const pluralEn = (n: number, one: string, many: string) => (Math.abs(n) === 1 ? one : many)

// ---------------------------------------------------------------- messages

const ru = {
  langName: 'Русский',
  pageTitle: 'Карнавальная лавка конфет — калькулятор обменов',
  pageDescription:
    'Калькулятор обменов конфет для ивента Dota 2 Dark Carnival: вставьте скриншот лавки — и узнайте, какие предметы можно получить и кратчайший путь к нужному.',
  candies: { nut: 'Гайка', gear: 'Шестерёнка', bolt: 'Болт', spring: 'Пружина', stone: 'Камень' } as Record<string, string>,

  // plurals
  exchanges: (n: number) => `${n} ${pluralRu(n, 'обмен', 'обмена', 'обменов')}`,
  items: (n: number) => `${n} ${pluralRu(n, 'предмет', 'предмета', 'предметов')}`,
  candiesCount: (n: number) => `${n} ${pluralRu(n, 'конфета', 'конфеты', 'конфет')}`,
  /** "не хватит 1 конфеты / 5 конфет" */
  candiesShort: (n: number) => `${n} ${pluralRu(n, 'конфеты', 'конфет', 'конфет')}`,
  /** "после 1 обмена / после 3 обменов" */
  afterExchanges: (n: number) => `После ${n} ${pluralRu(n, 'обмена', 'обменов', 'обменов')} не хватит только:`,

  // header
  title: 'Карнавальная лавка конфет',
  subtitle: 'Укажите цены до трёх предметов и свои конфеты — калькулятор найдёт самый выгодный обмен.',
  pasteHintBefore: 'Совет: сделайте скриншот лавки в игре и нажмите здесь',
  pasteHintAfter: '— всё заполнится само.',
  recipesBtn: '✎ Рецепты',
  doneBtn: '✔ Готово',
  recipesBtnTitle: 'Изменить рецепты недели и настройки',
  screenshotBtn: 'Скриншот',
  screenshotBtnTitle: 'Распознать скриншот лавки из игры (можно просто нажать Ctrl+V или перетащить картинку)',
  shareBtn: 'Поделиться',
  shareBtnTitle: 'Скопировать ссылку на страницу с вашими конфетами, рецептами и предметами',
  resetBtn: 'Сброс',
  resetBtnTitle: 'Сбросить к значениям по умолчанию',
  langBtnTitle: 'Switch to English',
  githubTitle: 'Исходный код на GitHub',
  linkCopied: 'Ссылка скопирована',
  copyLinkPrompt: 'Скопируйте ссылку:',
  linkBroken: 'Ссылка повреждена — не удалось прочитать данные калькулятора.',
  confirmLoadShared: 'Открыть данные из ссылки? Ваши текущие конфеты, рецепты и предметы будут заменены.',
  confirmReset: 'Вернуть конфеты, рецепты и предметы к значениям по умолчанию?',
  wantedTitle: 'Что хочу получить',
  wantedSub: 'Сколько конфет «стоит» каждый предмет. ★ — предмет, ради которого обмены считаются в первую очередь.',
  dropHint: 'Отпустите скриншот лавки',
  footer:
    'Скриншот лавки из игры можно вставить на страницу (Ctrl+V) или перетащить — конфеты, рецепты и цены заполнятся сами. ' +
    '«✎ Рецепты» — поменять рецепты недели, вместимость котла и глубину поиска. Данные хранятся в вашем браузере. ' +
    'Картинки — Valve / Dota 2, получены через API Liquipedia. Фанатский инструмент, не связан с Valve.',

  // candies
  add: (name: string) => `Добавить: ${name}`,
  remove: (name: string) => `Убрать: ${name}`,
  slotRemove: (name: string) => `${name} — клик, чтобы убрать`,

  // cauldron
  candiesLabel: 'конфеты',
  calculating: 'Считаю…',
  calculate: 'Рассчитать',
  yourCandies: 'Ваши конфеты',
  invFoot: '▲ / ▼ — добавить или убрать конфету · клик по конфете в слоте убирает её',
  clearCauldron: 'очистить котёл',
  exchangeTitle: 'Обмен конфет',
  exchangeSub: 'Подсвечены обмены, доступные прямо сейчас · ▶ — сделать обмен',
  addRecipe: '+ добавить рецепт',
  customRecipe: 'Свой рецепт',
  capacity: 'Вместимость котла',
  maxExchanges: 'Макс. обменов',
  maxExchangesTitle: 'Глубина перебора',
  autoSolve: 'пересчитывать автоматически',

  // recipes
  give: 'Что отдать',
  get: 'Что получить',
  doExchange: 'Сделать этот обмен',
  doExchangeLong: 'Сделать этот обмен (обновит ваши конфеты)',
  notEnough: 'Не хватает конфет',
  active: 'активен',
  limit: 'лимит',
  limitTitle: '0 = без ограничений',
  recipeLimitTitle: 'Сколько раз ещё можно использовать. 0 = без ограничений',
  customHint: '3 одинаковые конфеты → 1 любая другая. Калькулятор сам перебирает все варианты.',
  empty: 'пусто',
  nothing: 'ничего',
  recipeN: (n: number) => `Рецепт ${n}`,
  recipe: 'Рецепт',
  usedInPlan: (n: number) => `Используется в лучшем плане ${n} раз`,
  delete: 'удалить',

  // items
  itemN: (n: number) => `Предмет ${n}`,
  item: 'Предмет',
  priority: '★ Приоритет',
  setPriority: 'Сделать приоритетом',
  setPriorityTitle: 'Сделать приоритетом: обмены в первую очередь считаются для этого предмета',
  unsetPriority: 'Снять приоритет',
  costFirst: 'Сначала укажите цену',
  statusNoCost: 'Укажите цену в конфетах',
  statusCan: 'Хватает уже сейчас',
  statusReach: (ex: string) => `Достижимо за ${ex}`,
  statusNo: 'Недостижимо обменами',
  statusNoLimit: 'Не найдено в пределах лимита',
  inPlan: 'в плане',
  missing: 'не хватает',
  path: 'путь',
  clear: 'очистить',

  // plan
  pathTo: (name: string) => `Путь к «${name}»`,
  whatCanGet: 'Что можно получить',
  calcError: 'Ошибка расчёта:',
  pressCalculate: 'Нажмите «Рассчитать».',
  shortestPath: 'Кратчайший путь:',
  backToBest: '← к лучшему плану',
  noneBefore: 'С текущими конфетами и рецептами',
  noneBold: 'ни один из предметов получить нельзя',
  noneLimit: ' (в пределах лимита поиска)',
  noneHowClose: (name: string) => ` Как подобраться к «${name}» ближе всего — в блоке ★ выше.`,
  canGet: 'Можно получить',
  forWord: 'за',
  prioCounted: (name: string) => `★ приоритет «${name}» учтён в первую очередь`,
  prioNotIn: (name: string) => `★ «${name}» сюда не входит — путь к нему выше`,
  leftover: 'Останется:',
  statesChecked: (states: string, ms: number) => `Проверено состояний: ${states} за ${ms} мс.`,
  limitHit: 'Поиск упёрся в лимит — увеличьте «Макс. обменов» в настройках.',
  exchangeItem: 'Обменять',
  afterStep: 'Конфеты после шага',
  didStepTitle: 'Я сделал этот шаг в игре — обновить конфеты',
  didStep: '✔ сделал',

  // undo / recalculation
  renameItem: 'Нажмите, чтобы изменить название',
  undoBtn: 'Отменить',
  undoBtnTitle: 'Отменить (Ctrl+Z)',
  undone: 'Отменено',
  undoWhat: {
    step: 'Шаг выполнен — конфеты обновлены',
    buy: 'Предмет отмечен как полученный',
    screenshot: 'Данные со скриншота применены',
    reset: 'Всё сброшено',
    clear: 'Котёл очищен',
    shared: 'Данные из ссылки загружены',
  } as Record<string, string>,
  recalculating: 'Пересчитываю…',
  staleResult: 'Данные изменились — нажмите «Рассчитать», чтобы обновить план.',

  // priority
  confirmBought: (name: string) => `Отметить «${name}» как полученный? Конфеты будут списаны, слот очистится.`,
  readyNow: '✔ Конфет уже хватает — можно обменивать!',
  boughtInGame: '✔ обменял в игре',
  canCollect: '✔ Можно собрать за',
  cannotCollect: '✘ Полностью собрать сейчас нельзя',
  missingNow: 'Сейчас не хватает:',
  pickOption: 'Выберите вариант — меньше обменов или ближе к цели:',
  noExchanges: 'без обменов',
  willMiss: (c: string) => `не хватит ${c}`,
  missingNoExchanges: 'Без обменов не хватает:',
  noProgress: 'Обмены не приближают к цели — нужно добыть ещё конфет в играх.',
  afterBuy: 'После обмена на предмет останется:',
  afterExchangesHave: 'После этих обменов у вас будет:',

  // screenshot
  shotDialog: 'Распознавание скриншота',
  shotTitle: 'Скриншот лавки',
  close: 'Закрыть (Esc)',
  screenshot: 'Скриншот',
  shotCaption: (n: number, s: string) => `Рамки — найденные конфеты, цвет — вид. Найдено ${n} за ${s} с.`,
  shotReading: 'Ищу конфеты на картинке…',
  notFound: 'не найдены',
  weekRecipes: 'Рецепты недели',
  itemsLabel: 'Предметы',
  itemNameN: (n: number) => `Название предмета ${n}`,
  nameNotRead: 'название не прочитано',
  readingName: 'читаю название…',
  shotHint:
    '«Свой рецепт» и ограничения рецептов не меняются. Названия прочитаны автоматически — поправьте, если ' +
    'есть опечатки. При первом распознавании загружается модуль чтения текста (несколько мегабайт).',
  cancel: 'Отмена',
  apply: 'Применить',
  shotError: 'Ошибка при распознавании.',
  shotOpenError: 'Не удалось открыть картинку.',
  warning: (w: ScreenshotWarning): string => {
    switch (w.code) {
      case 'noCandies':
        return 'На картинке не найдено ни одной конфеты.'
      case 'badRows':
        return 'Некоторые строки панели обменов не удалось разобрать.'
      case 'noPanel':
        return 'Не найдена панель «Ваши конфеты» и рецепты — нужен скриншот всей лавки.'
      case 'tooManyItems':
        return `Найдено ${w.n} групп цен вместо трёх — проверьте предметы.`
      case 'noItems':
        return 'Цены предметов не найдены.'
      case 'unsure':
        return `Вид ${w.n} конфет определён неуверенно — сверьте с игрой.`
    }
  },
}

export type Messages = typeof ru

const en: Messages = {
  langName: 'English',
  pageTitle: 'Carnival Candy Shop — exchange calculator',
  pageDescription:
    'Candy exchange calculator for the Dota 2 Dark Carnival event: paste a screenshot of the shop to see which items you can get and the shortest path to the one you want.',
  candies: { nut: 'Nut', gear: 'Gear', bolt: 'Bolt', spring: 'Spring', stone: 'Stone' },

  exchanges: (n) => `${n} ${pluralEn(n, 'exchange', 'exchanges')}`,
  items: (n) => `${n} ${pluralEn(n, 'item', 'items')}`,
  candiesCount: (n) => `${n} ${pluralEn(n, 'candy', 'candies')}`,
  candiesShort: (n) => `${n} ${pluralEn(n, 'candy', 'candies')}`,
  afterExchanges: (n) => `After ${n} ${pluralEn(n, 'exchange', 'exchanges')} you will only be missing:`,

  title: 'Carnival Candy Shop',
  subtitle: 'Enter the prices of up to three items and your candies — the calculator will find the best exchanges.',
  pasteHintBefore: 'Tip: take a screenshot of the shop in the game and press',
  pasteHintAfter: 'here — everything fills in by itself.',
  recipesBtn: '✎ Recipes',
  doneBtn: '✔ Done',
  recipesBtnTitle: "Edit this week's recipes and settings",
  screenshotBtn: 'Screenshot',
  screenshotBtnTitle: 'Read a screenshot of the in-game shop (you can also press Ctrl+V or drop a picture)',
  shareBtn: 'Share',
  shareBtnTitle: 'Copy a link to this page with your candies, recipes and items',
  resetBtn: 'Reset',
  resetBtnTitle: 'Reset to defaults',
  langBtnTitle: 'Переключить на русский',
  githubTitle: 'Source code on GitHub',
  linkCopied: 'Link copied',
  copyLinkPrompt: 'Copy the link:',
  linkBroken: "The link is broken — the calculator data couldn't be read.",
  confirmLoadShared: 'Open the data from the link? Your current candies, recipes and items will be replaced.',
  confirmReset: 'Reset candies, recipes and items to defaults?',
  wantedTitle: 'What I want',
  wantedSub: 'How many candies each item "costs". ★ marks the item the exchanges are planned for first.',
  dropHint: 'Drop the shop screenshot',
  footer:
    'A screenshot of the in-game shop can be pasted into the page (Ctrl+V) or dropped onto it — candies, recipes and prices fill in by themselves. ' +
    '"✎ Recipes" changes the weekly recipes, cauldron capacity and search depth. Your data is stored in your browser. ' +
    'Images — Valve / Dota 2, obtained via the Liquipedia API. A fan-made tool, not affiliated with Valve.',

  add: (name) => `Add: ${name}`,
  remove: (name) => `Remove: ${name}`,
  slotRemove: (name) => `${name} — click to remove`,

  candiesLabel: 'candies',
  calculating: 'Calculating…',
  calculate: 'Calculate',
  yourCandies: 'Your candies',
  invFoot: '▲ / ▼ — add or remove a candy · click a candy in a slot to remove it',
  clearCauldron: 'empty the cauldron',
  exchangeTitle: 'Candy exchange',
  exchangeSub: 'Exchanges available right now are highlighted · ▶ — make the exchange',
  addRecipe: '+ add recipe',
  customRecipe: 'Custom recipe',
  capacity: 'Cauldron capacity',
  maxExchanges: 'Max exchanges',
  maxExchangesTitle: 'Search depth',
  autoSolve: 'recalculate automatically',

  give: 'Give',
  get: 'Get',
  doExchange: 'Make this exchange',
  doExchangeLong: 'Make this exchange (updates your candies)',
  notEnough: 'Not enough candies',
  active: 'active',
  limit: 'limit',
  limitTitle: '0 = unlimited',
  recipeLimitTitle: 'How many more times it can be used. 0 = unlimited',
  customHint: '3 identical candies → 1 of any other type. The calculator tries every option by itself.',
  empty: 'empty',
  nothing: 'nothing',
  recipeN: (n) => `Recipe ${n}`,
  recipe: 'Recipe',
  usedInPlan: (n) => `Used ${n} ${pluralEn(n, 'time', 'times')} in the best plan`,
  delete: 'delete',

  itemN: (n) => `Item ${n}`,
  item: 'Item',
  priority: '★ Priority',
  setPriority: 'Make priority',
  setPriorityTitle: 'Make priority: exchanges are planned for this item first',
  unsetPriority: 'Remove priority',
  costFirst: 'Enter the price first',
  statusNoCost: 'Enter the price in candies',
  statusCan: 'Enough already',
  statusReach: (ex) => `Reachable in ${ex}`,
  statusNo: 'Unreachable by exchanges',
  statusNoLimit: 'Not found within the limit',
  inPlan: 'in plan',
  missing: 'missing',
  path: 'path',
  clear: 'clear',

  pathTo: (name) => `Path to "${name}"`,
  whatCanGet: 'What you can get',
  calcError: 'Calculation error:',
  pressCalculate: 'Press "Calculate".',
  shortestPath: 'Shortest path:',
  backToBest: '← back to the best plan',
  noneBefore: 'With the current candies and recipes',
  noneBold: 'none of the items can be obtained',
  noneLimit: ' (within the search limit)',
  noneHowClose: (name) => ` How to get closest to "${name}" — see the ★ block above.`,
  canGet: 'You can get',
  forWord: 'in',
  prioCounted: (name) => `★ priority "${name}" is taken into account first`,
  prioNotIn: (name) => `★ "${name}" is not included — its path is above`,
  leftover: 'Left over:',
  statesChecked: (states, ms) => `States checked: ${states} in ${ms} ms.`,
  limitHit: 'The search hit the limit — increase "Max exchanges" in the settings.',
  exchangeItem: 'Exchange',
  afterStep: 'Candies after the step',
  didStepTitle: 'I did this step in the game — update the candies',
  didStep: '✔ done',

  renameItem: 'Click to rename',
  undoBtn: 'Undo',
  undoBtnTitle: 'Undo (Ctrl+Z)',
  undone: 'Undone',
  undoWhat: {
    step: 'Step done — candies updated',
    buy: 'Item marked as obtained',
    screenshot: 'Screenshot data applied',
    reset: 'Everything reset',
    clear: 'Cauldron cleared',
    shared: 'Data from the link loaded',
  },
  recalculating: 'Recalculating…',
  staleResult: 'The data changed — press "Calculate" to update the plan.',

  confirmBought: (name) => `Mark "${name}" as obtained? The candies will be spent and the slot cleared.`,
  readyNow: '✔ You already have enough candies — go exchange!',
  boughtInGame: '✔ exchanged in game',
  canCollect: '✔ Can be collected in',
  cannotCollect: "✘ Can't be fully collected right now",
  missingNow: 'Missing now:',
  pickOption: 'Pick an option — fewer exchanges or closer to the goal:',
  noExchanges: 'no exchanges',
  willMiss: (c) => `${c} short`,
  missingNoExchanges: 'Missing without exchanges:',
  noProgress: "Exchanges don't bring you closer — you need to earn more candies in games.",
  afterBuy: 'After exchanging for the item you will have left:',
  afterExchangesHave: 'After these exchanges you will have:',

  shotDialog: 'Screenshot recognition',
  shotTitle: 'Shop screenshot',
  close: 'Close (Esc)',
  screenshot: 'Screenshot',
  shotCaption: (n, s) => `Frames — candies found, colour — type. Found ${n} in ${s} s.`,
  shotReading: 'Looking for candies in the picture…',
  notFound: 'not found',
  weekRecipes: "This week's recipes",
  itemsLabel: 'Items',
  itemNameN: (n) => `Name of item ${n}`,
  nameNotRead: "name couldn't be read",
  readingName: 'reading the name…',
  shotHint:
    'The custom recipe and recipe limits are not changed. Names are read automatically — fix them if there are ' +
    'typos. The first recognition downloads the text reading module (a few megabytes).',
  cancel: 'Cancel',
  apply: 'Apply',
  shotError: 'Recognition failed.',
  shotOpenError: "Couldn't open the picture.",
  warning: (w) => {
    switch (w.code) {
      case 'noCandies':
        return 'No candies were found in the picture.'
      case 'badRows':
        return "Some rows of the exchange panel couldn't be parsed."
      case 'noPanel':
        return 'The "Your candies" panel and recipes were not found — a screenshot of the whole shop is needed.'
      case 'tooManyItems':
        return `Found ${w.n} price groups instead of three — check the items.`
      case 'noItems':
        return 'Item prices were not found.'
      case 'unsure':
        return `The type of ${w.n} ${pluralEn(w.n ?? 0, 'candy', 'candies')} is uncertain — compare with the game.`
    }
  },
}

const MESSAGES: Record<Locale, Messages> = { ru, en }

/** Current messages; reactive (reads `locale`), so templates re-render when the language changes. */
export const t = (): Messages => MESSAGES[locale.value]

export const candyName = (id: string): string => t().candies[id] ?? id

/** Display name of a wanted item: its own name or "Item N" when it has none. */
export const itemLabel = (name: string, index: number): string => name.trim() || t().itemN(index + 1)

/** Change the language and remember the choice (an auto-detected language is not saved). */
export function setLocale(l: Locale) {
  locale.value = l
  try {
    localStorage.setItem(STORAGE_KEY, l)
  } catch {
    // ignore
  }
}

watch(
  locale,
  (l) => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = l
      document.title = MESSAGES[l].pageTitle
      document.querySelector('meta[name="description"]')?.setAttribute('content', MESSAGES[l].pageDescription)
    }
  },
  { immediate: true },
)
