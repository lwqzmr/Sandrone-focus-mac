import rawLines from './lines.json';

export interface VoiceLine {
  name: string;
  text: string;
  seed: number;
}

export const VOICE_LINES: VoiceLine[] = rawLines as VoiceLine[];

export type VoiceScene =
  | 'opening'
  | 'start'
  | 'pause'
  | 'resume'
  | 'stuck'
  | 'finish'
  | 'restStart'
  | 'restEnd'
  | 'praise'
  | 'build'
  | 'game'
  | 'mihoyo'
  | 'genshin'
  | 'bilibili'
  | 'feed'
  | 'repeat'
  | 'chat'
  | 'chatcheck'
  | 'video'
  | 'idle'
  | 'correct';

const SCENE_MAP: Record<VoiceScene, string[]> = {
  opening: ['01-开工'],
  start: ['08-开始自习'],
  pause: ['46-暂停'],
  resume: ['47-继续'],
  stuck: ['09-卡住了', '03-回到题目'],
  finish: ['10-计时结束', '15-完成茶歇', '16-下次继续'],
  restStart: ['04-茶歇'],
  restEnd: ['11-休息结束'],
  praise: ['33-回到工位', '34-小小表扬', '35-齿轮咬合', '36-留茶'],
  build: ['37-验收', '38-签名', '39-试车', '40-点灯', '41-图纸', '42-钟楼'],
  game: ['05-游戏', '14-放下游戏', '24-又开游戏'],
  mihoyo: ['21-米哈游启动器'],
  genshin: ['22-提瓦特'],
  bilibili: ['23-哔哩哔哩'],
  feed: ['02-刷视频', '13-关掉视频', '17-回到目标'],
  repeat: ['12-再次提醒', '18-再次提醒', '25-别走神', '26-怀表', '27-人偶在等', '28-图纸', '29-现在回来', '30-不再拖延', '31-怀表在走', '32-收心'],
  chat: ['19-闲聊提醒', '20-回去开工'],
  chatcheck: ['43-聊天'],
  video: ['44-视频'],
  idle: ['45-空闲'],
  correct: ['07-纠正'],
};

class OfflineVoicePlayer {
  private volume = 0.85;
  private queue: VoiceLine[] = [];
  private playing = false;
  private currentAudio: HTMLAudioElement | null = null;
  private cursors: Record<string, number> = {};
  private lastLine: VoiceLine = VOICE_LINES[0];
  private listeners = new Set<(line: VoiceLine) => void>();

  public setVolume(percent: number): void {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    if (this.currentAudio) {
      this.currentAudio.volume = this.volume;
    }
  }

  public getLastLine(): VoiceLine {
    return this.lastLine;
  }

  public subscribe(fn: (line: VoiceLine) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(line: VoiceLine): void {
    this.lastLine = line;
    this.listeners.forEach((fn) => fn(line));
  }

  public pickByName(name: string): VoiceLine {
    return VOICE_LINES.find((v) => v.name === name) || VOICE_LINES[0];
  }

  public pickScene(scene: VoiceScene): VoiceLine {
    const names = SCENE_MAP[scene] || ['01-开工'];
    const idx = (this.cursors[scene] || 0) % names.length;
    this.cursors[scene] = idx + 1;
    return this.pickByName(names[idx]);
  }

  public speakScene(scene: VoiceScene, audible: boolean): VoiceLine {
    const line = this.pickScene(scene);
    this.emit(line);
    if (audible) {
      this.enqueue(line);
    }
    return line;
  }

  public playByName(name: string, audible = true): VoiceLine {
    const line = this.pickByName(name);
    this.emit(line);
    if (audible) {
      this.stopAndPlay(line);
    }
    return line;
  }

  public replayLast(): void {
    this.stopAndPlay(this.lastLine);
  }

  private stopAndPlay(line: VoiceLine): void {
    this.queue = [];
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    this.playing = false;
    this.enqueue(line);
  }

  private enqueue(line: VoiceLine): void {
    this.queue.push(line);
    if (!this.playing) {
      void this.drain();
    }
  }

  private async drain(): Promise<void> {
    if (this.playing) return;
    this.playing = true;
    while (this.queue.length > 0) {
      const next = this.queue.shift()!;
      await this.playOne(next);
    }
    this.playing = false;
  }

  private playOne(line: VoiceLine): Promise<void> {
    return new Promise((resolve) => {
      try {
        const audio = new Audio(`/voices/${encodeURIComponent(line.name)}.wav`);
        audio.volume = this.volume;
        this.currentAudio = audio;
        const done = () => {
          if (this.currentAudio === audio) this.currentAudio = null;
          resolve();
        };
        audio.onended = done;
        audio.onerror = done;
        const p = audio.play();
        if (p) {
          p.catch(done);
        }
      } catch {
        resolve();
      }
    });
  }
}

export const voicePlayer = new OfflineVoicePlayer();
