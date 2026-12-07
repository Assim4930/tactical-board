import { frameAt } from './interpolation.js';

export const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 3];

/**
 * Playback controller for a scenario's steps.
 *
 * `position` is a fractional step index. Moving from step i to i+1 takes
 * steps[i+1].duration / speed milliseconds. The clock and frame scheduler are
 * injectable so playback can be tested deterministically.
 */
export class Timeline {
    constructor({
        getScenario,
        onFrame = () => {},
        onState = () => {},
        now = () => performance.now(),
        schedule = (cb) => requestAnimationFrame(cb),
        cancel = (id) => cancelAnimationFrame(id),
    }) {
        this.getScenario = getScenario;
        this.onFrame = onFrame;
        this.onState = onState;
        this.now = now;
        this.schedule = schedule;
        this.cancel = cancel;
        this.position = 0;
        this.speed = 1;
        this.playing = false;
        this.handle = null;
        this.lastTime = 0;
    }

    get lastIndex() {
        return this.getScenario().steps.length - 1;
    }

    get stepIndex() {
        return Math.floor(this.position);
    }

    frame() {
        return frameAt(this.getScenario(), this.position);
    }

    play() {
        if (this.lastIndex < 1) return;
        if (this.position >= this.lastIndex) this.position = 0;
        this.playing = true;
        this.lastTime = this.now();
        this.emit();
        this.loop();
    }

    pause() {
        if (this.handle !== null) this.cancel(this.handle);
        this.handle = null;
        if (!this.playing) return;
        this.playing = false;
        this.emit();
    }

    toggle() {
        this.playing ? this.pause() : this.play();
    }

    restart() {
        this.pause();
        this.position = 0;
        this.emit();
        this.play();
    }

    next() {
        this.pause();
        this.seek(Math.min(this.lastIndex, Math.floor(this.position) + 1));
    }

    previous() {
        this.pause();
        const target = Number.isInteger(this.position) ? this.position - 1 : Math.floor(this.position);
        this.seek(Math.max(0, target));
    }

    seek(index) {
        this.position = Math.min(this.lastIndex, Math.max(0, index));
        this.emit();
    }

    setSpeed(speed) {
        this.speed = Math.min(4, Math.max(0.1, Number(speed) || 1));
        this.onState(this);
    }

    /** Advance by `elapsed` ms of wall time, crossing as many steps as needed. */
    advance(elapsed) {
        const steps = this.getScenario().steps;
        let remaining = elapsed * this.speed;

        while (remaining > 0 && this.position < this.lastIndex) {
            const index = Math.floor(this.position);
            const duration = Math.max(1, steps[index + 1].duration);
            const left = (index + 1 - this.position) * duration;
            if (remaining >= left) {
                this.position = index + 1;
                remaining -= left;
            } else {
                this.position += remaining / duration;
                remaining = 0;
            }
        }

        if (this.position >= this.lastIndex) {
            this.position = this.lastIndex;
            this.playing = false;
        }
    }

    tick() {
        this.handle = null;
        if (!this.playing) return;
        const time = this.now();
        this.advance(time - this.lastTime);
        this.lastTime = time;
        this.emit();
        if (this.playing) this.loop();
    }

    loop() {
        this.handle = this.schedule(() => this.tick());
    }

    emit() {
        this.onFrame(this.frame(), this);
        this.onState(this);
    }

    /** Total playback length in ms at the current speed. */
    totalDuration() {
        const steps = this.getScenario().steps;
        return steps.slice(1).reduce((sum, s) => sum + s.duration, 0) / this.speed;
    }
}
