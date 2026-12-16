import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';
import { Headphones, Volume2, VolumeX, SlidersHorizontal, X, RefreshCw } from 'lucide-react';
import type { AppRule, EngineSnapshot, GlobalConfig } from '../types/nada';

const panel: React.CSSProperties = {
  width: '100%', height: '100%', boxSizing: 'border-box', padding: 14,
  color: '#edf2f7', background: '#111820', fontFamily: 'Segoe UI, sans-serif',
  display: 'flex', flexDirection: 'column', gap: 12, overflow: 'hidden',
};
const card: React.CSSProperties = {
  background: '#1b2632', border: '1px solid #334252', borderRadius: 10,
  padding: 12, display: 'flex', flexDirection: 'column', gap: 10,
};
const button: React.CSSProperties = {
  background: '#263545', color: '#edf2f7', border: '1px solid #42566a',
  borderRadius: 7, padding: '7px 9px', cursor: 'pointer',
};
const mutedButton: React.CSSProperties = { ...button, background: '#542f35', borderColor: '#86505a' };

export const TrayMixerWindow: React.FC = () => {
  const [snapshot, setSnapshot] = useState<EngineSnapshot | null>(null);
  const [config, setConfig] = useState<GlobalConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [nextSnapshot, nextConfig] = await Promise.all([
        invoke<EngineSnapshot>('get_engine_snapshot'),
        invoke<GlobalConfig>('get_global_config'),
      ]);
      setSnapshot(nextSnapshot);
      setConfig(nextConfig);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 900);
    const unlisten = listen('nada://config-updated', () => void refresh());
    return () => {
      window.clearInterval(timer);
      void unlisten.then((fn) => fn());
    };
  }, [refresh]);

  const saveRule = async (rule: AppRule) => {
    setBusy(true);
    try {
      const next = await invoke<GlobalConfig>('update_app_rule', { rule });
      setConfig(next);
      setError(null);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const close = async () => { await getCurrentWindow().hide(); };
  const openFullMixer = async () => {
    await getCurrentWindow().hide();
    await invoke('open_app_mixer_settings');
  };

  const apps = snapshot?.active_apps ?? [];
  const devices = (snapshot?.devices ?? []).filter((d) => !d.is_designated_sink);

  return (
    <div style={panel}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Микшер приложений</div>
          <div style={{ color: '#9aabba', fontSize: 11, marginTop: 3 }}>
            {apps.length} активных приложений · NadaEQ работает в фоне
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button style={button} title="Обновить список" onClick={() => void refresh()}><RefreshCw size={15}/></button>
          <button style={button} title="Закрыть" onClick={() => void close()}><X size={15}/></button>
        </div>
      </header>

      {error && <div style={{ color: '#ff9b9b', fontSize: 12 }}>{error}</div>}
      {!snapshot ? (
        <div style={{ color: '#aab8c6', padding: 20, textAlign: 'center' }}>Загрузка аудиосессий…</div>
      ) : apps.length === 0 ? (
        <div style={{ ...card, color: '#aab8c6', textAlign: 'center', padding: 24 }}>
          Пока нет активных аудиоприложений.
          <div style={{ fontSize: 11 }}>Запусти музыку, игру или Discord — они появятся здесь автоматически.</div>
        </div>
      ) : (
        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9, paddingRight: 3 }}>
          {apps.map((app) => {
            const rule = app.rule;
            const target = rule.output_target.type === 'auto_priority' ? '__auto__' : rule.output_target.device_id;
            return (
              <section key={app.exe_name.toLowerCase()} style={card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 650, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.display_name}</div>
                    <div style={{ color: '#91a4b7', fontSize: 10 }}>{app.is_playing ? 'Сейчас воспроизводит' : 'Активная сессия'} · {app.exe_name}</div>
                  </div>
                  <button style={rule.muted ? mutedButton : button} title={rule.muted ? 'Включить звук' : 'Отключить звук'}
                    disabled={busy} onClick={() => void saveRule({ ...rule, muted: !rule.muted })}>
                    {rule.muted ? <VolumeX size={15}/> : <Volume2 size={15}/>}
                  </button>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                    <span>Громкость</span><strong>{Math.round(rule.volume * 100)}%</strong>
                  </div>
                  <input aria-label={`Громкость ${app.display_name}`} type="range" min="0" max="1.5" step="0.01"
                    value={rule.volume} disabled={busy} style={{ width: '100%', accentColor: '#65b6ff' }}
                    onChange={(e) => void saveRule({ ...rule, volume: Number(e.target.value) })}/>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                    <span>Баланс L / R</span><strong>{Math.round(rule.pan * 100)}%</strong>
                  </div>
                  <input aria-label={`Баланс ${app.display_name}`} type="range" min="-1" max="1" step="0.05"
                    value={rule.pan} disabled={busy} style={{ width: '100%', accentColor: '#65b6ff' }}
                    onChange={(e) => void saveRule({ ...rule, pan: Number(e.target.value) })}/>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={rule.solo} disabled={busy}
                      onChange={(e) => void saveRule({ ...rule, solo: e.target.checked })}/> Только это приложение (Solo)
                  </label>
                  <span style={{ fontSize: 10, color: '#91a4b7' }}>{app.active_output_name}</span>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
                  <Headphones size={13}/>
                  <select aria-label={`Устройство вывода ${app.display_name}`} value={target} disabled={busy}
                    style={{ flex: 1, minWidth: 0, background: '#111a23', color: '#edf2f7', border: '1px solid #405265', borderRadius: 6, padding: 6 }}
                    onChange={(e) => void saveRule({ ...rule, output_target: e.target.value === '__auto__' ? { type: 'auto_priority' } : { type: 'pinned', device_id: e.target.value } })}>
                    <option value="__auto__">Автоматический выбор</option>
                    {devices.map((d) => <option key={d.device_id} value={d.device_id}>{d.friendly_name}</option>)}
                  </select>
                </label>
              </section>
            );
          })}
        </div>
      )}

      <footer style={{ borderTop: '1px solid #334252', paddingTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ color: '#91a4b7', fontSize: 10 }}>EQ и FX доступны в полном микшере</span>
        <button style={{ ...button, background: '#245b83' }} onClick={() => void openFullMixer()}>
          <SlidersHorizontal size={13} style={{ verticalAlign: 'middle', marginRight: 5 }}/> EQ / FX
        </button>
      </footer>
    </div>
  );
};
