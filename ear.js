// Hands the microphone's sound to the app in tenths of a second, at 16 kHz even where the browser keeps to a rate of its own. Each tenth
// says when it was heard, since the page may be busy and only look at it later.
const step = sampleRate / 16000;  // how many of the browser's samples make one of ours
registerProcessor("mic", class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(1600); this.n = 0; this.sum = 0; this.left = step; }
  put(v) { this.buf[this.n++] = v; if (this.n === 1600) { this.port.postMessage([Date.now(), this.buf.slice()]); this.n = 0; } }
  process(inputs) {
    const x = inputs[0][0];
    if (x) for (const v of x) {  // each of ours is the average of the stretch it covers
      let share = 1;
      while (share >= this.left) { this.put((this.sum + v * this.left) / step); share -= this.left; this.sum = 0; this.left = step; }
      this.sum += v * share; this.left -= share;
    }
    return true;
  }
});
