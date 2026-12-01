import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_APP_STATE } from '../src/services/storage';

const mocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn<() => boolean>(),
  writeFile: vi.fn(),
  getUri: vi.fn(),
  share: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: mocks.isNativePlatform,
  },
}));

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    writeFile: mocks.writeFile,
    getUri: mocks.getUri,
  },
}));

vi.mock('@capacitor/share', () => ({
  Share: {
    share: mocks.share,
  },
}));

import {
  buildBackupFilename,
  exportBackupJson,
} from '../src/services/backupExporter';

describe('backupExporter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gera nome de arquivo com data ISO', () => {
    const filename = buildBackupFilename(new Date('2026-12-01T12:00:00.000Z'));
    expect(filename).toBe('fueltracker-backup-2026-12-01.json');
  });

  it('no Android nativo grava em Cache e abre Share nativo com URI', async () => {
    mocks.isNativePlatform.mockReturnValue(true);
    mocks.writeFile.mockResolvedValue({ uri: 'file:///cache/fueltracker-backup-2026-12-01.json' });
    mocks.getUri.mockResolvedValue({ uri: 'file:///cache/fueltracker-backup-2026-12-01.json' });
    mocks.share.mockResolvedValue({ activityType: 'com.google.android.apps.docs' });

    const res = await exportBackupJson(EMPTY_APP_STATE, new Date('2026-12-01T12:00:00.000Z'));

    expect(mocks.writeFile).toHaveBeenCalledWith(
      expect.objectContaining({
        path: 'fueltracker-backup-2026-12-01.json',
        directory: 'CACHE',
        encoding: 'utf8',
      })
    );
    expect(mocks.getUri).toHaveBeenCalledWith({
      directory: 'CACHE',
      path: 'fueltracker-backup-2026-12-01.json',
    });
    expect(mocks.share).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'file:///cache/fueltracker-backup-2026-12-01.json',
      })
    );
    expect(res.method).toBe('native-share');
    expect(res.cancelled).toBeUndefined();
  });

  it('no Android nativo reporta cancelamento sem mentir sucesso', async () => {
    mocks.isNativePlatform.mockReturnValue(true);
    mocks.writeFile.mockResolvedValue({});
    mocks.getUri.mockResolvedValue({ uri: 'file:///cache/fueltracker-backup-2026-12-01.json' });
    mocks.share.mockRejectedValue(new Error('Share canceled'));

    const res = await exportBackupJson(EMPTY_APP_STATE, new Date('2026-12-01T12:00:00.000Z'));

    expect(res.method).toBe('native-share');
    expect(res.cancelled).toBe(true);
    expect(res.message).toContain('cancelada');
  });

  it('na Web dispara download via anchor e Blob', async () => {
    mocks.isNativePlatform.mockReturnValue(false);

    const clickSpy = vi.fn();
    const appendSpy = vi.fn();
    const removeSpy = vi.fn();
    const fakeAnchor = {
      href: '',
      download: '',
      style: { display: '' },
      click: clickSpy,
    };

    const originalDoc = globalThis.document;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    (globalThis as unknown as { document: unknown }).document = {
      createElement: vi.fn(() => fakeAnchor),
      body: {
        appendChild: appendSpy,
        removeChild: removeSpy,
      },
    };
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();

    try {
      const res = await exportBackupJson(EMPTY_APP_STATE, new Date('2026-12-01T12:00:00.000Z'));
      expect(res.method).toBe('web-download');
      expect(fakeAnchor.download).toBe('fueltracker-backup-2026-12-01.json');
      expect(appendSpy).toHaveBeenCalledWith(fakeAnchor);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(removeSpy).toHaveBeenCalledWith(fakeAnchor);
    } finally {
      (globalThis as unknown as { document: unknown }).document = originalDoc;
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
