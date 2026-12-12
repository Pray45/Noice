import { beforeEach, describe, expect, it, vi } from 'vitest';
const snapshot = (id: string | null) => ({ playing: false, buffering: false, positionMs: 0, durationMs: 0, index: 0, id, speed: 1, repeat: 'off', shuffle: false });
const mocks = vi.hoisted(() => ({
  resolveStream: vi.fn(), playerSetQueue: vi.fn(async (_items: { id: string }[], _index: number, _position: number) => {}), playerPlay: vi.fn(async () => {}),
  playerReplaceUpcoming: vi.fn(async (_items: { id: string }[]) => ({ count: _items.length })),
  playerSetRepeat: vi.fn(async (_mode: string) => {}),
  playerPause: vi.fn(async () => {}), playerSetUrl: vi.fn(async () => {}), localLibraryTrackPath: vi.fn(async () => 'content://song'),
  playerGetState: vi.fn(async () => snapshot(null)),
  streamProxyPort: vi.fn(async () => 4321),
  toast: vi.fn(),
  listenPlayerEvent: vi.fn(async (_event: string, _handler: (payload: unknown) => void) => () => {}),
  player: { next: vi.fn(), prevTrack: vi.fn(), playQueue: vi.fn(), queue: [{ id: 'song', title: 'Song', artist: 'Artist' }] as { id: string; title: string; artist: string }[], index: 0, position: 0 },
  library: { liked: [] as { id: string }[], toggleLike: vi.fn() },
}));
vi.mock('./bridge', () => ({ ...mocks }));
vi.mock('./resolveStream', () => ({ resolveStream: mocks.resolveStream, MEDIA_USER_AGENT: 'test' }));
vi.mock('../stores/ui', () => ({ useUI: { getState: () => ({ toast: mocks.toast }) } }));
vi.mock('../stores/player', () => ({
  usePlayer: { getState: () => mocks.player },
  currentTrack: (state: { queue: unknown[]; index: number }) => state.queue[state.index] ?? null,
  adoptNativeTrack: (index: number) => { Object.assign(mocks.player, { index, position: 0 }); },
}));
vi.mock('../stores/library', () => ({ useLibrary: { getState: () => mocks.library } }));
vi.mock('../stores/settings', () => ({ useSettings: { getState: () => ({ dataSaver: false }) } }));
import { androidPlay, androidPlayStream, androidPause, startAndroidEngine, syncNativeTrack } from './androidEngine';
beforeEach(() => { vi.clearAllMocks(); mocks.resolveStream.mockResolvedValue({ url: 'https://media/song' }); mocks.library.liked = []; });
async function sendPlayerAction(action: string) {
  startAndroidEngine(vi.fn());
  const handler = mocks.listenPlayerEvent.mock.calls.find(([event]) => event === 'player-action')![1] as (payload: { action: string }) => void;
  handler({ action });
  await new Promise(done => setTimeout(done, 0));
}
describe('Android playback requests', () => {
  it('preserves the requested resume position', async () => {
    await androidPlayStream('song', 'Song', 42);
    expect(mocks.playerSetQueue).toHaveBeenCalledWith(expect.any(Array), 0, 42000);
  });
  it('prevents an older resolution from replacing the selected song', async () => {
    let resolve!: (value: { url: string }) => void;
    mocks.resolveStream.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    const first = androidPlayStream('first', 'First');
    await androidPlayStream('second', 'Second');
    resolve({ url: 'https://media/first' });
    await first;
    expect(mocks.playerSetQueue).toHaveBeenCalledTimes(1);
    expect(mocks.playerSetQueue.mock.calls[0][0][0].id).toBe('second');
  });
  it('does not auto-start after pausing during resolution', async () => {
    let resolve!: (value: { url: string }) => void;
    mocks.resolveStream.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    const pending = androidPlayStream('song', 'Song');
    await vi.waitFor(() => expect(mocks.resolveStream).toHaveBeenCalled());
    androidPause(); resolve({ url: 'https://media/song' });
    await pending;
    expect(mocks.playerPlay).not.toHaveBeenCalled();
  });
  it('re-queues the current stream when the service restarted with an empty queue', async () => {
    await androidPlayStream('song', 'Song');
    vi.clearAllMocks();
    mocks.resolveStream.mockResolvedValue({ url: 'https://media/song' });
    await androidPlay();
    expect(mocks.playerSetQueue).toHaveBeenCalledWith([expect.objectContaining({ id: 'song', url: 'https://media/song' })], 0, 0);
    expect(mocks.playerPlay).toHaveBeenCalledTimes(1);
  });
  it('resumes from the saved position when the native player has none', async () => {
    await androidPlayStream('song', 'Song');
    vi.clearAllMocks();
    mocks.resolveStream.mockResolvedValue({ url: 'https://media/song' });
    Object.assign(mocks.player, { position: 55 });
    await androidPlay();
    Object.assign(mocks.player, { position: undefined });
    expect(mocks.playerSetQueue).toHaveBeenCalledWith(expect.any(Array), 0, 55000);
  });
  it('plays without re-queuing when the native queue still holds the current track', async () => {
    await androidPlayStream('song', 'Song');
    vi.clearAllMocks();
    mocks.playerGetState.mockResolvedValueOnce(snapshot('song'));
    await androidPlay();
    expect(mocks.playerSetQueue).not.toHaveBeenCalled();
    expect(mocks.playerPlay).toHaveBeenCalledTimes(1);
  });
  it('shows an error toast instead of rejecting when the player is unavailable', async () => {
    await androidPlayStream('song', 'Song');
    vi.clearAllMocks();
    mocks.playerGetState.mockRejectedValueOnce({ message: 'player_not_ready' });
    await expect(androidPlay()).resolves.toBeUndefined();
    expect(mocks.toast).toHaveBeenCalledWith('Couldn\'t play "Song"', 'error');
  });
  it('reports plugin errors that are plain objects with a readable message', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mocks.playerPause.mockRejectedValueOnce({ code: 'player_failed', message: 'boom' });
    androidPause();
    await new Promise(done => setTimeout(done, 0));
    expect(warn).toHaveBeenCalledWith('[noice] android pause failed: {"code":"player_failed","message":"boom"}');
    warn.mockRestore();
  });
});
describe('Android playback metadata', () => {
  const meta = { artist: 'Artist', durationMs: 200_000, artworkUrl: 'https://img/art.jpg' };
  it('sends artist, duration and artwork with the queued stream', async () => {
    await androidPlayStream('song', 'Song', 0, meta);
    expect(mocks.playerSetQueue.mock.calls[0][0][0]).toEqual(expect.objectContaining(meta));
  });
  it('keeps the metadata when the queue is rebuilt after a service restart', async () => {
    await androidPlayStream('song', 'Song', 0, meta);
    vi.clearAllMocks();
    await androidPlay();
    expect(mocks.playerSetQueue).toHaveBeenCalledWith([expect.objectContaining(meta)], 0, 0);
  });
  it('plays network songs through the local stream proxy, not the YouTube resolver', async () => {
    await androidPlayStream('net:s1:/a.mp3', 'Song');
    expect(mocks.resolveStream).not.toHaveBeenCalled();
    expect(mocks.playerSetQueue.mock.calls[0][0][0]).toEqual(expect.objectContaining({ url: 'http://127.0.0.1:4321/?id=net%3As1%3A%2Fa.mp3' }));
  });
  it('sends the metadata for local tracks too', async () => {
    await androidPlayStream('local:1', 'Local', 0, { artist: 'Artist', durationMs: 90_000 });
    expect(mocks.playerSetQueue.mock.calls[0][0][0]).toEqual(expect.objectContaining({ artist: 'Artist', durationMs: 90_000, contentUri: 'content://song' }));
  });
});
describe('Native player actions', () => {
  it('next and previous drive the JS queue', async () => {
    await sendPlayerAction('next');
    expect(mocks.player.next).toHaveBeenCalledWith(true);
    await sendPlayerAction('previous');
    expect(mocks.player.prevTrack).toHaveBeenCalledTimes(1);
  });
  it('like adds the current track only when it is not liked yet', async () => {
    await sendPlayerAction('like');
    expect(mocks.library.toggleLike).toHaveBeenCalledWith(mocks.player.queue[0]);
    vi.clearAllMocks();
    mocks.library.liked = [{ id: 'song' }];
    await sendPlayerAction('like');
    expect(mocks.library.toggleLike).not.toHaveBeenCalled();
  });
  it('unlike removes the current track only when it is liked', async () => {
    await sendPlayerAction('unlike');
    expect(mocks.library.toggleLike).not.toHaveBeenCalled();
    mocks.library.liked = [{ id: 'song' }];
    await sendPlayerAction('unlike');
    expect(mocks.library.toggleLike).toHaveBeenCalledWith(mocks.player.queue[0]);
  });
  it('ignores play and pause because the player-state path already handles them', async () => {
    await sendPlayerAction('play');
    await sendPlayerAction('pause');
    expect(mocks.player.next).not.toHaveBeenCalled();
    expect(mocks.player.prevTrack).not.toHaveBeenCalled();
    expect(mocks.library.toggleLike).not.toHaveBeenCalled();
  });
});
describe('Native track changes', () => {
  beforeEach(() => {
    mocks.player.queue = [{ id: 'song', title: 'Song', artist: 'Artist' }, { id: 'next', title: 'Next', artist: 'Artist' }];
    mocks.player.index = 0;
    mocks.player.position = 0;
  });
  it('moves the store to the next queue entry at position 0 without reloading playback', async () => {
    mocks.player.position = 30;
    await syncNativeTrack({ index: 1, id: 'next', reason: 'auto' });
    expect(mocks.player.index).toBe(1);
    expect(mocks.player.position).toBe(0);
    expect(mocks.playerSetQueue).not.toHaveBeenCalled();
    expect(mocks.playerPlay).not.toHaveBeenCalled();
  });
  it('does nothing when the reported track is already current', async () => {
    mocks.player.position = 30;
    await syncNativeTrack({ index: 0, id: 'song', reason: 'auto' });
    expect(mocks.player.index).toBe(0);
    expect(mocks.player.position).toBe(30);
  });
  it('does nothing when the reported track is not in the store queue', async () => {
    await syncNativeTrack({ index: 5, id: 'unknown', reason: 'auto' });
    expect(mocks.player.index).toBe(0);
    expect(mocks.playerSetQueue).not.toHaveBeenCalled();
  });
});

describe('Native background upcoming queue sync', () => {
  const flush = () => new Promise(done => setTimeout(done, 0));
  beforeEach(() => {
    mocks.player.queue = [
      { id: 't1', title: 'One', artist: 'A' },
      { id: 't2', title: 'Two', artist: 'B' },
      { id: 't3', title: 'Three', artist: 'C' },
    ];
    mocks.player.index = 0;
    mocks.player.position = 0;
    mocks.resolveStream.mockImplementation(async (id: string) => ({ url: `https://media/${id}` }));
  });

  it('pre-resolves upcoming tracks into the native service so playback advances with screen off', async () => {
    await androidPlayStream('t1', 'One');
    await flush();
    expect(mocks.playerSetQueue).toHaveBeenCalledWith([expect.objectContaining({ id: 't1' })], 0, 0);
    expect(mocks.playerReplaceUpcoming).toHaveBeenLastCalledWith([
      expect.objectContaining({ id: 't2', url: 'https://media/t2' }),
      expect.objectContaining({ id: 't3', url: 'https://media/t3' }),
    ]);
  });

  it('syncs the store track when waking up after native background track transitions', async () => {
    vi.resetModules();
    const engine = await import('./androidEngine');
    const listener = (name: string) =>
      mocks.listenPlayerEvent.mock.calls.filter(([event]) => event === name).at(-1)![1] as (payload: unknown) => void;
    engine.startAndroidEngine(vi.fn());
    await engine.androidPlayStream('t1', 'One');
    await flush();
    listener('player-state')({ ...snapshot('t2'), index: 1, playing: true });
    await flush();
    expect(mocks.player.index).toBe(1);
    expect(mocks.player.position).toBe(0);
  });
});
describe('Android stream refresh limit', () => {
  const flush = () => new Promise(done => setTimeout(done, 0));
  const handlerFor = (event: string) => mocks.listenPlayerEvent.mock.calls.find(([name]) => name === event)![1] as (payload: unknown) => void;
  const refreshCalls = () => mocks.resolveStream.mock.calls.filter(([, refresh]) => refresh === true);
  it('stops after three refreshes within a minute, pauses, and tells the user', async () => {
    const dispatch = vi.fn();
    startAndroidEngine(dispatch);
    await androidPlayStream('song', 'Song');
    const refreshNeeded = handlerFor('player-stream-needed');
    for (let i = 0; i < 4; i++) {
      refreshNeeded({ id: 'song', reason: 'expired' });
      await flush();
    }
    expect(refreshCalls()).toHaveLength(3);
    expect(mocks.playerPause).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith('pause');
    expect(mocks.toast).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledWith('Couldn\'t play "Song"', 'error');
  });
  it('starts a fresh count once playback is running again', async () => {
    startAndroidEngine(vi.fn());
    await androidPlayStream('song', 'Song');
    const refreshNeeded = handlerFor('player-stream-needed');
    for (let i = 0; i < 3; i++) {
      refreshNeeded({ id: 'song', reason: 'expired' });
      await flush();
    }
    handlerFor('player-state')({ ...snapshot('song'), playing: true });
    refreshNeeded({ id: 'song', reason: 'expired' });
    await flush();
    expect(refreshCalls()).toHaveLength(4);
    expect(mocks.playerPause).not.toHaveBeenCalled();
  });
});

describe('Android cold start and unrequested playback', () => {
  const flush = () => new Promise(done => setTimeout(done, 0));
  const listener = (name: string) => mocks.listenPlayerEvent.mock.calls.filter(([event]) => event === name).at(-1)![1] as (payload: unknown) => void;
  it('re-queues the restored track at its saved position after a cold start', async () => {
    vi.resetModules();
    const engine = await import('./androidEngine');
    Object.assign(mocks.player, { queue: [{ id: 'song', title: 'Song', artist: 'Artist' }], index: 0, position: 283.644 });
    await engine.androidPlay();
    expect(mocks.playerSetQueue).toHaveBeenCalledWith([expect.objectContaining({ id: 'song', url: 'https://media/song' })], 0, 283644);
    expect(mocks.playerPlay).toHaveBeenCalledTimes(1);
  });
  it('pauses native playback the app did not request', async () => {
    vi.resetModules();
    const engine = await import('./androidEngine');
    const dispatch = vi.fn();
    engine.startAndroidEngine(dispatch);
    await flush();
    listener('player-state')({ ...snapshot('song'), playing: true });
    await flush();
    expect(mocks.playerPause).toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalledWith('play');
  });
  it('keeps playback started from the system media controls', async () => {
    vi.resetModules();
    const engine = await import('./androidEngine');
    const dispatch = vi.fn();
    engine.startAndroidEngine(dispatch);
    await flush();
    listener('player-action')({ action: 'play' });
    listener('player-state')({ ...snapshot('song'), playing: true });
    await flush();
    expect(mocks.playerPause).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith('play');
  });
  it('keeps music that kept playing while the app was closed', async () => {
    vi.resetModules();
    mocks.playerGetState.mockResolvedValueOnce({ ...snapshot('song'), playing: true });
    const engine = await import('./androidEngine');
    const dispatch = vi.fn();
    engine.startAndroidEngine(dispatch);
    await flush();
    listener('player-state')({ ...snapshot('song'), playing: true });
    await flush();
    expect(mocks.playerPause).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith('play');
  });
});

describe('Android audio focus', () => {
  const flush = () => new Promise(done => setTimeout(done, 0));
  const listener = (name: string) => mocks.listenPlayerEvent.mock.calls.filter(([event]) => event === name).at(-1)![1] as (payload: unknown) => void;
  async function startedEngine() {
    vi.resetModules();
    const engine = await import('./androidEngine');
    engine.startAndroidEngine(vi.fn());
    await flush();
    return engine;
  }
  it('does not start playback again when another app takes focus', async () => {
    const engine = await startedEngine();
    await engine.androidPlayStream('song', 'Song');
    const onFocus = listener('player-focus');
    const onState = listener('player-state');
    vi.clearAllMocks();
    onFocus({ state: 'lost' });
    onState({ ...snapshot('song'), playing: false });
    await flush();
    expect(mocks.playerPlay).not.toHaveBeenCalled();
    expect(mocks.playerPause).not.toHaveBeenCalled();
  });
  it('pauses native playback that starts again after focus was lost', async () => {
    const engine = await startedEngine();
    await engine.androidPlayStream('song', 'Song');
    const onFocus = listener('player-focus');
    const onState = listener('player-state');
    onFocus({ state: 'lost' });
    vi.clearAllMocks();
    onState({ ...snapshot('song'), playing: true });
    await flush();
    expect(mocks.playerPause).toHaveBeenCalledTimes(1);
  });
  it('keeps playback the player resumes after a transient focus gain', async () => {
    const engine = await startedEngine();
    await engine.androidPlayStream('song', 'Song');
    const onFocus = listener('player-focus');
    const onState = listener('player-state');
    onFocus({ state: 'lost' });
    onFocus({ state: 'gained' });
    vi.clearAllMocks();
    onState({ ...snapshot('song'), playing: true });
    await flush();
    expect(mocks.playerPause).not.toHaveBeenCalled();
  });
});

describe('Android Auto browse picks', () => {
  const flush = () => new Promise(done => setTimeout(done, 0));
  it('plays a song picked in the car through the normal queue path', async () => {
    startAndroidEngine(vi.fn());
    const handler = mocks.listenPlayerEvent.mock.calls.find(([event]) => event === 'player-browse-pick')![1] as (payload: unknown) => void;
    handler({
      index: 1,
      items: [
        { id: 'a', title: 'A', artist: 'X', album: null, artworkUrl: null, durationMs: 1000 },
        { id: 'b', title: 'B', artist: 'Y', album: 'Z', artworkUrl: 'https://art/b', durationMs: 214000 },
      ],
    });
    await flush();
    expect(mocks.player.playQueue).toHaveBeenCalledWith(
      [
        { id: 'a', title: 'A', artist: 'X', thumb: null, album: null, duration: 1 },
        { id: 'b', title: 'B', artist: 'Y', thumb: 'https://art/b', album: 'Z', duration: 214 },
      ],
      1,
    );
    expect(mocks.playerSetQueue).not.toHaveBeenCalled();
  });
});

describe('Native background upcoming queue sync', () => {
  const flush = () => new Promise(done => setTimeout(done, 0));
  beforeEach(() => {
    mocks.player.queue = [
      { id: 't1', title: 'One', artist: 'A' },
      { id: 't2', title: 'Two', artist: 'B' },
      { id: 't3', title: 'Three', artist: 'C' },
    ];
    mocks.player.index = 0;
    mocks.player.position = 0;
    mocks.resolveStream.mockImplementation(async (id: string) => ({ url: `https://media/${id}` }));
  });

  it('pre-resolves upcoming tracks into the native service so playback advances with screen off', async () => {
    await androidPlayStream('t1', 'One');
    await flush();
    expect(mocks.playerSetQueue).toHaveBeenCalledWith([expect.objectContaining({ id: 't1' })], 0, 0);
    expect(mocks.playerReplaceUpcoming).toHaveBeenLastCalledWith([
      expect.objectContaining({ id: 't2', url: 'https://media/t2' }),
      expect.objectContaining({ id: 't3', url: 'https://media/t3' }),
    ]);
  });

  it('syncs the store track when waking up after native background track transitions', async () => {
    vi.resetModules();
    const engine = await import('./androidEngine');
    const listener = (name: string) =>
      mocks.listenPlayerEvent.mock.calls.filter(([event]) => event === name).at(-1)![1] as (payload: unknown) => void;
    engine.startAndroidEngine(vi.fn());
    await engine.androidPlayStream('t1', 'One');
    await flush();
    listener('player-state')({ ...snapshot('t2'), index: 1, playing: true });
    await flush();
    expect(mocks.player.index).toBe(1);
    expect(mocks.player.position).toBe(0);
  });
});
