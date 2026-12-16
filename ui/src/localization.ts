import {useCallback,useEffect,useState} from 'react';
export type Language='ru'|'en';
const KEY='nadaeq-ru-language';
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
function initial():Language{try{const v=localStorage.getItem(KEY);if(v==='ru'||v==='en')return v;}catch{}return navigator.language.toLowerCase().startsWith('ru')?'ru':'en';}
function translate(s:string,l:Language){let o=s;const pairs=Object.entries(RU).sort((x,y)=>y[0].length-x[0].length);if(l==='en'){for(const [a,b] of pairs)if(o.includes(b))o=o.split(b).join(a);return o;}for(const [a,b] of pairs)if(o.includes(a))o=o.split(a).join(b);return o;}
function walk(n:Node,l:Language):void{if(n.nodeType===Node.TEXT_NODE){if(n.nodeValue)n.nodeValue=translate(n.nodeValue,l);return;}if(n.nodeType!==Node.ELEMENT_NODE)return;const e=n as HTMLElement;for(const a of ['placeholder','title','aria-label','aria-description']){const v=e.getAttribute(a);if(v)e.setAttribute(a,translate(v,l));}Array.from(n.childNodes).forEach(c=>walk(c,l));}
export function useLocalization(){const [language,set]=useState<Language>(initial);const setLanguage=useCallback((l:Language)=>{set(l);try{localStorage.setItem(KEY,l);}catch{}},[]);useEffect(()=>{walk(document.body,language);const observer=new MutationObserver(rs=>rs.forEach(r=>{if(r.type==='characterData')walk(r.target,language);if(r.type==='childList')Array.from(r.addedNodes).forEach(n=>walk(n,language));if(r.type==='attributes')walk(r.target,language);}));observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label','aria-description']});return()=>observer.disconnect();},[language]);return{language,setLanguage};}
