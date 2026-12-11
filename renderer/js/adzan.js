/**
 * Pemutar audio Adzan:
 *  - Hanya memutar file audio Adzan (MP3/WAV) yang dipilih pengguna atau ditaruh di assets/audio/.
 *  - Tidak memutar musik/melodi sintetis jika belum ada file Adzan.
 */

class AdzanPlayer {
  constructor() {
    this.audio = null;
    this.playing = false;
    this.onState = null;
  }

  stop() {
    this.playing = false;
    if (this.audio) {
      try { this.audio.pause(); this.audio.src = ''; } catch { }
      this.audio = null;
    }
    if (this.onState) this.onState(false);
  }

  async play({ prayer = 'dzuhur', volume = 0.85 } = {}) {
    this.stop();
    const url = `app://audio/${prayer === 'subuh' ? 'subuh' : 'normal'}?t=${Date.now()}`;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const audio = new Audio(objUrl);
      audio.volume = Math.max(0, Math.min(1, volume));
      this.audio = audio;
      this.playing = true;
      if (this.onState) this.onState(true, prayer);
      audio.onended = () => { URL.revokeObjectURL(objUrl); this.stop(); };
      audio.onerror = () => { URL.revokeObjectURL(objUrl); this.stop(); };
      await audio.play();
      return true;
    } catch {
      this.stop();
      return false;
    }
  }
}

export const adzanPlayer = new AdzanPlayer();
