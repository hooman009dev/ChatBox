// A transient ICE failure must not end an answered call. Reuse its media and
// data channel while exchanging fresh ICE credentials through normal signaling.
export class CallRecovery {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private stopped = false;
  private inFlight = false;
  constructor(private state: () => RTCPeerConnectionState, private restart: () => Promise<void>,
    private exhausted: () => void,
    private schedule = (fn: () => void, ms: number) => setTimeout(fn, ms),
    private cancel = (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer)) {}
  update() {
    if (this.stopped) return;
    const state = this.state();
    if (state === 'connected') { this.clear(); this.attempts = 0; return; }
    if (state !== 'disconnected' && state !== 'failed' && state !== 'connecting') return;
    if (!this.timer && !this.inFlight && this.attempts < 4) this.timer = this.schedule(() => { void this.retry(); }, state === 'failed' ? 250 : state === 'connecting' ? 10000 : 3000);
  }
  private async retry() {
    this.timer = null;
    if (this.stopped || this.state() === 'connected' || this.state() === 'closed') return;
    this.attempts++;
    this.inFlight = true;
    try { await this.restart(); } catch { /* retry signaling after temporary HTTP/network failures */ }
    finally { this.inFlight = false; }
    if (this.stopped || this.state() === 'connected' || this.state() === 'closed') return;
    if (this.attempts >= 4) { this.exhausted(); return; }
    this.timer = this.schedule(() => { void this.retry(); }, 15000);
  }
  online() { if (this.stopped) return; this.clear(); this.attempts = 0; this.update(); }
  private clear() { if (this.timer !== null) this.cancel(this.timer); this.timer = null; }
  stop() { this.stopped = true; this.clear(); }
}

export function candidateMatchesDescription(candidate: RTCIceCandidateInit, sdp: string) {
  const fragment = candidate.usernameFragment || candidate.candidate?.match(/\bufrag\s+(\S+)/)?.[1];
  return !fragment || sdp.split(/\r?\n/).some(line => line === 'a=ice-ufrag:' + fragment);
}
