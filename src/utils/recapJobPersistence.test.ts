import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERSISTED_DIRECTOR_JOB_KEY,
  PERSISTED_JOB_TTL_MS,
  buildRecapStudioJobKey,
  savePersistedDirectorJob,
  loadPersistedDirectorJob,
  clearPersistedDirectorJob,
  savePersistedRecapStudioJob,
  loadPersistedRecapStudioJob,
  clearPersistedRecapStudioJob,
  type StorageLike
} from './recapJobPersistence';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

test('Pro Director Flow job persistence saves, loads across reload, expires after TTL, and clears cleanly', () => {
  const store = createMemoryStorage();
  const now = 1_700_000_000_000;

  savePersistedDirectorJob(
    {
      jobId: 'orig_12345_abc',
      startedAt: now,
      status: 'running',
      fileName: 'ghost_house.mp4',
      category: 'Mystery / Thriller / True Crime',
      targetLanguage: 'Burmese',
      subtitleLanguage: 'English',
      aspectRatio: '9:16'
    },
    store
  );

  const loaded = loadPersistedDirectorJob(store, now + 45_000);
  assert.ok(loaded);
  assert.equal(loaded.jobId, 'orig_12345_abc');
  assert.equal(loaded.status, 'running');
  assert.equal(loaded.fileName, 'ghost_house.mp4');

  // Expired after TTL -> cleared automatically
  const expired = loadPersistedDirectorJob(store, now + PERSISTED_JOB_TTL_MS + 1000);
  assert.equal(expired, null);
  assert.equal(store.getItem(PERSISTED_DIRECTOR_JOB_KEY), null);

  // Explicit clear works
  savePersistedDirectorJob({ jobId: 'orig_999', startedAt: now, status: 'completed' }, store);
  assert.ok(loadPersistedDirectorJob(store, now + 100));
  clearPersistedDirectorJob(store);
  assert.equal(loadPersistedDirectorJob(store, now + 100), null);
});

test('Recap Studio job persistence isolates Free Mode vs Credit Mode keys and survives reload', () => {
  const store = createMemoryStorage();
  const now = 1_700_000_000_000;

  assert.notEqual(buildRecapStudioJobKey(true), buildRecapStudioJobKey(false));

  savePersistedRecapStudioJob(
    true,
    {
      jobId: 'recap_free_888',
      startedAt: now,
      isFreeTier: true,
      originalFilename: 'movie.mp4',
      videoTitle: 'Movie Recap',
      durationSec: 120,
      mode: 'recap',
      scriptStyle: 'narrator',
      narrationTone: 'Dramatic',
      targetLanguage: 'my',
      voiceGender: 'male',
      aspectRatio: '9:16'
    },
    store
  );

  assert.equal(loadPersistedRecapStudioJob(false, store, now + 5000), null);
  const freeLoaded = loadPersistedRecapStudioJob(true, store, now + 5000);
  assert.ok(freeLoaded);
  assert.equal(freeLoaded.jobId, 'recap_free_888');
  assert.equal(freeLoaded.aspectRatio, '9:16');

  clearPersistedRecapStudioJob(true, store);
  assert.equal(loadPersistedRecapStudioJob(true, store, now + 5000), null);
});
