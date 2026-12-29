import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';

export interface NativeActivitySample {
  process: string;
  bundleId: string;
  title: string;
  domain: string;
  idleSeconds: number;
  platform: string;
  permissionHint: string;
}

export interface MacPermissionStatus {
  platform: string;
  accessibilityOk: boolean;
  browserAutomationHint: string;
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function sampleNativeActivity(readBrowserDomain: boolean): Promise<NativeActivitySample> {
  if (!isTauriRuntime()) {
    return {
      process: 'Visual Studio Code',
      bundleId: 'com.microsoft.VSCode',
      title: 'Sandrone-focus-mac — Visual Studio Code',
      domain: '',
      idleSeconds: 0,
      platform: 'web-preview',
      permissionHint: '浏览器预览模式：可在自习页使用「前台模拟」测试分心与鼓励提醒。',
    };
  }
  return invoke<NativeActivitySample>('sample_activity', { readBrowserDomain });
}

export async function checkMacPermissions(): Promise<MacPermissionStatus> {
  if (!isTauriRuntime()) {
    return {
      platform: 'web-preview',
      accessibilityOk: true,
      browserAutomationHint: 'macOS 客户端打包后会自动检测辅助功能与浏览器自动化权限。',
    };
  }
  return invoke<MacPermissionStatus>('check_macos_permissions');
}

export async function openMacPrivacyPane(pane: 'accessibility' | 'automation' | 'screen'): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('open_macos_privacy_pane', { pane });
}

export async function loadPersistedJson(): Promise<string | null> {
  if (isTauriRuntime()) {
    try {
      const res = await invoke<string | null>('load_store_json');
      if (res) return res;
    } catch {
      // Fallback to localStorage
    }
  }
  return localStorage.getItem('sandrone_focus_mac_store_v1');
}

export async function savePersistedJson(json: string): Promise<string> {
  localStorage.setItem('sandrone_focus_mac_store_v1', json);
  if (isTauriRuntime()) {
    try {
      return await invoke<string>('save_store_json', { json });
    } catch {
      return 'localStorage';
    }
  }
  return 'localStorage';
}

export async function getDataDirPath(): Promise<string> {
  if (!isTauriRuntime()) return '~/Library/Application Support/SandroneStudy/planner.json (预览为浏览器本地存储)';
  try {
    return await invoke<string>('get_data_dir_path');
  } catch {
    return '~/Library/Application Support/SandroneStudy/planner.json';
  }
}

export async function updateTrayTitle(title: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke('update_tray_title', { title });
  } catch {
    // ignore
  }
}

export async function setCloseToTray(enabled: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke('set_close_to_tray', { enabled });
  } catch {
    // ignore
  }
}

export async function hideToTray(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    await invoke('hide_to_tray');
  } catch {
    // ignore
  }
}

export async function listenTrayActions(handler: (action: string) => void): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  return listen<string>('tray-action', (event) => handler(event.payload));
}

export async function notifyDesktop(title: string, body: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      const permission = await requestPermission();
      granted = permission === 'granted';
    }
    if (granted) {
      sendNotification({ title, body });
    }
  } catch {
    // ignore
  }
}
