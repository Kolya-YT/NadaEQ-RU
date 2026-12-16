import { useCallback, useEffect, useState } from 'react';

export type Language = 'ru' | 'en';
const KEY = 'nadaeq-ru-language';

const RU:Record<string,string>={
'Workspace':'Рабочая область','System':'Система','Workspace Navigation':'Навигация',
'EQ & AutoEQ Studio':'Эквалайзер и AutoEQ','ViPER / FX Rack':'Эффекты ViPER / FX',
'Spatial 7.1 / HRTF':'Пространственный звук 7.1 / HRTF','Per-App Mixer':'Микшер приложений',
'Device Priority & Mirror':'Приоритет и дублирование устройств','Mic AI Studio':'Студия микрофона',
'Optimization & Hotkeys':'Настройки и горячие клавиши','About & License':'О программе и лицензия',
'Start with Windows':'Запускать вместе с Windows','Start Minimized to Tray':'Запускать свёрнутым в трей',
'Auto-Check for Updates on Startup':'Проверять обновления при запуске',
'Tauri v2 Optimization & System Tray':'Оптимизация Tauri v2 и системный трей',
'Zero-WebView Background Mode':'Фоновый режим без WebView','Global Hotkeys':'Глобальные горячие клавиши',
'Reset Dose':'Сбросить дозу','Apply':'Применить','Close':'Закрыть','Add':'Добавить',
'Master EQ':'Общий эквалайзер','EQ Studio':'Студия эквалайзера','Presets...':'Пресеты…',
'Slot A':'Слот A','Slot B':'Слот B','Bypassed':'Отключено','Active':'Активно',
'Low Shelf':'Низкая полка','High Shelf':'Высокая полка','Low Pass':'Фильтр низких частот',
'High Pass':'Фильтр высоких частот','Notch':'Режекторный фильтр','Band Pass':'Полосовой фильтр',
'Preamp':'Предусиление','Reset Flat':'Сбросить в Flat','Parse & Apply Curve':'Применить кривую',
'Real-Time Adaptive AutoEQ':'Адаптивный AutoEQ в реальном времени','Balanced Studio':'Сбалансированная студия',
'Vocal Clarity':'Чёткость вокала','Warm Cinema':'Тёплый кинозвук','FPS Tactical':'Тактический FPS',
'Master Output':'Основной выход','Dynamic Loudness':'Динамическая громкость','Balance':'Баланс','Mono':'Моно',
'PROCESSING LIVE':'ОБРАБОТКА АКТИВНА','STANDBY':'ОЖИДАНИЕ','Enable Mic Chain':'Включить обработку микрофона',
'Input & Output Routing':'Маршрутизация входа и выхода','Default System Microphone':'Системный микрофон',
'Input Gain':'Усиление входа','AI Noise Suppression':'Шумоподавление AI',
'Software Update Checker':'Проверка обновлений','GitHub Repository':'Репозиторий GitHub',
'Check Now':'Проверить сейчас','Checking GitHub Releases...':'Проверка релизов GitHub…',
'Update Available':'Доступно обновление','Up to date':'Установлена последняя версия',
'Installed / Latest':'Установлена / Последняя','Application & Author':'Программа и автор',
'Version':'Версия','Author':'Автор','License':'Лицензия','Copyright':'Авторские права',
'Open-Source Credits':'Компоненты с открытым исходным кодом','Copy License':'Копировать лицензию',
'Copied License':'Лицензия скопирована','Output Route':'Маршрут вывода','Fallback':'Резервное устройство',
'Volume':'Громкость','Stereo Pan':'Панорама','Voice Priority':'Приоритет голоса',
'Open NadaEQ Studio':'Открыть NadaEQ RU','Toggle Global EQ Bypass':'Вкл./выкл. общий эквалайзер',
'Cycle Priority Output Device':'Следующее устройство вывода','Preset: Flat':'Пресет: Flat',
'Preset: Music Harman':'Пресет: Music Harman','Preset: FPS Footsteps':'Пресет: FPS Footsteps',
'Preset: Late Night':'Пресет: Late Night','Check for Updates...':'Проверить обновления…',
'Safe Quit (Restore Default Audio)':'Безопасный выход (восстановить звук)',
'Initializing NadaEQ Rust Audio Engine...':'Запуск аудиодвижка NadaEQ…',
'NadaEQ must run inside the Tauri desktop shell (IPC bridge unavailable).':'Запустите NadaEQ RU как настольное приложение.',
'NEW':'НОВОЕ','Desktop':'Рабочий стол','Per-App Inline DSP':'DSP-обработка приложений',
'AI Microphone Studio (nnnoiseless RNNoise)':'AI-студия микрофона (RNNoise)',
'Headphone AutoEQ Database (Harman Calibration)':'База AutoEQ наушников (Harman)',
'Searching headphone catalog...':'Поиск в каталоге наушников…'
};

const TRANSLATIONS = Object.entries(RU).sort((a, b) => b[0].length - a[0].length);

// The upstream UI still contains Thai literals in several panels and tooltips.
// Normalize those strings here so every dynamically-created node follows the
// selected language too (including the update banner and per-app mixer).
const THAI_TRANSLATIONS: Array<[string, string, string]> = [
  ['พบเวอร์ชันใหม่ NadaEQ v', 'Доступна новая версия NadaEQ v', 'New NadaEQ version v'],
  ['พร้อมใช้งาน', 'уже доступна', 'is now available'],
  ['เวอร์ชันปัจจุบัน v', 'Текущая версия v', 'Current version v'],
  ['ดูรายละเอียด & อัปเดต (View)', 'Подробнее и обновить', 'View details & update'],
  ['ข้ามเวอร์ชันนี้ (Skip)', 'Пропустить эту версию', 'Skip this version'],
  ['ตรวจสอบอัปเดตไม่สำเร็จ:', 'Не удалось проверить обновления:', 'Update check failed:'],
  ['เป็นเวอร์ชันล่าสุดแล้ว', 'установлена последняя версия', 'is up to date'],
  ['ไม่สามารถเชื่อมต่อกับ NadaEQ Audio Engine ได้', 'Не удалось подключиться к аудиодвижку NadaEQ', 'Could not connect to NadaEQ Audio Engine'],
  ['โหมดปัจจุบัน: Monitor + OS Priority', 'Текущий режим: Monitor + приоритет Windows', 'Current mode: Monitor + OS Priority'],
  ['แสดงกราฟคลื่นเสียงอย่างเดียว', 'отображаются только осциллограммы', 'waveform monitoring only'],
  ['เสียงเพลงยังออกลำโพงตรงโดยไม่ผ่าน EQ / ViPER FX / Spatial 7.1', 'Звук идёт напрямую на устройство, минуя EQ / ViPER FX / Spatial 7.1', 'Audio is routed directly, bypassing EQ / ViPER FX / Spatial 7.1'],
  ['เปิดใช้งานปรับแต่งเสียงจริง (Activate Active DSP)', 'Включить полноценную обработку звука', 'Activate full audio processing'],
  ['ติดตั้ง Virtual Driver', 'Установить виртуальный драйвер', 'Install virtual driver'],
  ['Installing Driver...', 'Установка драйвера…', 'Installing driver…'],
  ['เปิดเล่นเสียงจากแอปใดก็ได้ในเครื่อง (Spotify, YouTube, Discord, เกม) แอปจะปรากฏที่นี่โดยอัตโนมัติใน 0.5 วินาที', 'Запустите звук в любом приложении (Spotify, YouTube, Discord или игре) — оно появится здесь автоматически.', 'Play audio in any app (Spotify, YouTube, Discord, or a game) and it will appear here automatically.'],
  ['ช่องเสียงขาออก (Output Route)', 'Устройство вывода', 'Output route'],
  ['อุปกรณ์ที่ล็อกไว้ถูกตัดการเชื่อมต่อ ระบบ Fallback ให้อัตโนมัติ', 'Закреплённое устройство отключено. Автоматически выбрано резервное устройство.', 'Pinned device disconnected. Automatic fallback is active.'],
  ['Solo ฟังเฉพาะแอปนี้', 'Solo — оставить звук только этого приложения', 'Solo — listen to this app only'],
  ['Mute ปิดเสียงแอปนี้', 'Выключить звук приложения', 'Mute this app'],
  ['ปรับแต่ง Parametric EQ & AutoEQ ประจำแอปนี้ก่อนเข้า Master', 'Настроить Parametric EQ и AutoEQ для приложения до Master', 'Configure this app’s Parametric EQ & AutoEQ before Master'],
  ['ปรับแต่ง ViPER / FX Rack ประจำแอปนี้ก่อนเข้า Master', 'Настроить ViPER / FX Rack для приложения до Master', 'Configure this app’s ViPER / FX Rack before Master'],
  ['อุปกรณ์ที่เลือกไว้ไม่พบในระบบแล้ว (หยุดการแก้ไขเพื่อป้องกันการเขียนทับโปรไฟล์อื่น)', 'Выбранное устройство больше не найдено. Изменения остановлены, чтобы не перезаписать другой профиль.', 'The selected device is no longer available. Editing stopped to protect other profiles.'],
  ['กรุณาเลือกอุปกรณ์ปลายทางก่อน', 'Сначала выберите устройство вывода', 'Select an output device first'],
  ['ค้นหาฐานข้อมูลหูฟังไม่สำเร็จ:', 'Не удалось выполнить поиск в базе наушников:', 'Headphone database search failed:'],
  ['ไม่พบรุ่นหูฟังที่ตรงกับ', 'Подходящая модель наушников не найдена:', 'No matching headphone model found:'],
  ['กรุณาระบุเส้นทางไฟล์', 'Укажите путь к файлу', 'Specify the file path'],
  ['ไมโครโฟนต้นทาง (Physical Mic)', 'Исходный микрофон', 'Physical microphone'],
  ['ส่งออกไปที่ (Virtual Mic / Monitor)', 'Вывод (виртуальный микрофон / монитор)', 'Output (Virtual Mic / Monitor)'],
  ['ค้นหารุ่นหูฟัง เช่น', 'Поиск модели наушников, например', 'Search headphone models, e.g.'],
  ['เลือกอุปกรณ์ปลายทาง...', 'Выберите устройство вывода…', 'Select output device…'],
  ['ยังไม่เลือก', 'не выбрано', 'not selected'],
];

function translateThai(value: string, language: Language): string {
  let result = value;
  for (const [thai, russian, english] of THAI_TRANSLATIONS) {
    const replacement = language === 'ru' ? russian : english;
    if (result.includes(thai)) result = result.split(thai).join(replacement);
  }
  return result;
}

function initial(): Language {
  try {
    const value = localStorage.getItem(KEY);
    if (value === 'ru' || value === 'en') return value;
  } catch {
    // localStorage can be unavailable in restricted WebView contexts.
  }
  return navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

function translate(value: string, language: Language): string {
  let result = value;
  if (language === 'en') {
    for (const [english, russian] of TRANSLATIONS) {
      if (result.includes(russian)) result = result.split(russian).join(english);
    }
    return translateThai(result, language);
  }
  for (const [english, russian] of TRANSLATIONS) {
    if (result.includes(english)) result = result.split(english).join(russian);
  }
  return translateThai(result, language);
}

const TRANSLATABLE_ATTRIBUTES = [
  'placeholder',
  'title',
  'aria-label',
  'aria-description',
] as const;

function walk(node: Node, language: Language): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const current = node.nodeValue;
    if (current) {
      const next = translate(current, language);
      // Avoid no-op characterData mutations: the observer watches this subtree.
      if (next !== current) node.nodeValue = next;
    }
    return;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const element = node as HTMLElement;
  for (const attribute of TRANSLATABLE_ATTRIBUTES) {
    const current = element.getAttribute(attribute);
    if (current) {
      const next = translate(current, language);
      // Avoid no-op attribute mutations: the observer watches these attributes.
      if (next !== current) element.setAttribute(attribute, next);
    }
  }

  for (const child of Array.from(node.childNodes)) walk(child, language);
}

export function useLocalization() {
  const [language, set] = useState<Language>(initial);

  const setLanguage = useCallback((nextLanguage: Language) => {
    set(nextLanguage);
    try {
      localStorage.setItem(KEY, nextLanguage);
    } catch {
      // Keep the in-memory language selection even if persistence is unavailable.
    }
  }, []);

  useEffect(() => {
    walk(document.body, language);

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'characterData' || record.type === 'attributes') {
          walk(record.target, language);
        } else if (record.type === 'childList') {
          for (const addedNode of Array.from(record.addedNodes)) {
            walk(addedNode, language);
          }
        }
      }
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRIBUTES],
    });

    return () => observer.disconnect();
  }, [language]);

  return { language, setLanguage };
}
