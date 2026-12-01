import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { AppState } from '../types';
import { exportStateAsJson } from './googleSync';

export interface BackupExportResult {
  method: 'native-share' | 'web-download';
  filename: string;
  cancelled?: boolean;
  message: string;
}

export function buildBackupFilename(date: Date = new Date()): string {
  const iso = date.toISOString().slice(0, 10);
  return `fueltracker-backup-${iso}.json`;
}

function isShareCancelError(err: unknown): boolean {
  if (!err) return false;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('cancel');
}

/**
 * Exporta o estado do aplicativo em JSON.
 * - No Android/iOS (Capacitor nativo): grava em Cache e abre o menu nativo de
 *   compartilhamento/salvamento (Google Drive, Arquivos/Downloads, WhatsApp, etc.).
 * - Na Web: dispara download padrão do navegador via Blob.
 */
export async function exportBackupJson(
  state: AppState,
  now: Date = new Date()
): Promise<BackupExportResult> {
  const json = exportStateAsJson(state);
  const filename = buildBackupFilename(now);

  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile({
      path: filename,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    const { uri } = await Filesystem.getUri({
      directory: Directory.Cache,
      path: filename,
    });

    try {
      await Share.share({
        title: 'Backup FuelTracker',
        text: `Backup FuelTracker (${filename})`,
        url: uri,
        dialogTitle: 'Salvar ou compartilhar backup JSON',
      });
      return {
        method: 'native-share',
        filename,
        message: `Backup pronto (${filename}). Escolha onde salvar ou compartilhar.`,
      };
    } catch (err) {
      if (isShareCancelError(err)) {
        return {
          method: 'native-share',
          filename,
          cancelled: true,
          message: 'Exportação cancelada antes de salvar o arquivo.',
        };
      }
      throw err;
    }
  }

  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    method: 'web-download',
    filename,
    message: `Arquivo ${filename} baixado.`,
  };
}

/**
 * Copia o JSON de backup para a área de transferência (funciona em Web e WebView Android).
 */
export async function copyJsonToClipboard(json: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(json);
      return;
    } catch {
      // Continua para o fallback via textarea
    }
  }

  if (typeof document === 'undefined') {
    throw new Error('Área de transferência indisponível.');
  }

  const textarea = document.createElement('textarea');
  textarea.value = json;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error('Não foi possível copiar o JSON.');
  }
}
