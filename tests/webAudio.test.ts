import { describe, expect, it } from 'vitest';
import { WebAudioScene } from '../src/features/audio/webAudio';
describe('WebAudioScene', () => { it('stops safely before audio has started', () => { const scene = new WebAudioScene(); expect(() => scene.stop()).not.toThrow(); expect(() => scene.feedback('orbital')).not.toThrow(); }); it('degrades safely when Web Audio is unavailable', async () => { const scene = new WebAudioScene(); await expect(scene.start('dream')).resolves.toBe(false); }); });
