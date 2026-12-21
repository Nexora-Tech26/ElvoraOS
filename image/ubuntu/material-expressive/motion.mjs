// Part 90: deterministic, toolkit-independent motion runtime.
import {duration, tokens} from './foundation.mjs';
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const finite = (n, label) => {
    if (!Number.isFinite(n)) throw new TypeError(label+' must be finite');
    return n;
};
const smooth = t => t*t*(3-2*t);
const smoothDerivative = t => 6*t*(1-t);

// A bounded damped spring with optional initial velocity and a smooth terminal
// settling window. Position/velocity use units per millisecond, not frames.
export function springState(from, target, velocity, elapsed, milliseconds, bounded = false) {
    for (const n of [from,target,velocity,elapsed,milliseconds]) finite(n,'spring parameter');
    if (milliseconds < 0) throw new RangeError('Negative duration');
    if (milliseconds === 0 || elapsed >= milliseconds)
        return {value:target, velocity:0, done:true};
    if (elapsed <= 0) return {value:from,velocity,done:false};
    const t=elapsed/milliseconds;
    const {damping:d,angularFrequency:w}=tokens.motion;
    const a=from-target;
    const b=(velocity*milliseconds+d*a)/w;
    const c=Math.cos(w*t), s=Math.sin(w*t), e=Math.exp(-d*t);
    let offset=e*(a*c+b*s);
    let derivative=e*((-a*w*s+b*w*c)-d*(a*c+b*s))/milliseconds;
    // Force exact target/zero velocity at the deadline without a terminal jump.
    if (t>.8) {
        const u=(t-.8)/.2;
        const fade=1-smooth(u);
        derivative=derivative*fade-offset*smoothDerivative(u)/(.2*milliseconds);
        offset*=fade;
    }
    const raw=target+offset;
    const value=bounded?clamp(raw,Math.min(from,target),Math.max(from,target)):raw;
    return {value,velocity:value===raw?derivative:0,done:false};
}

// Each retarget samples the currently rendered track. Frame skips don't affect
// the result. Holding/canceling never invokes an obsolete completion callback.
export class MotionTrack {
    constructor(initial, {role='panel', bounded=false, reduced=false}={}) {
        finite(initial,'initial');
        duration(role);
        this.role=role; this.bounded=bounded; this.reduced=Boolean(reduced);
        this.from=this.target=initial; this.start=0; this.ms=0; this.velocity=0;
        this.active=false;
    }
    sample(now) {
        finite(now,'timestamp');
        return this.active
            ? springState(this.from,this.target,this.velocity,Math.max(0,now-this.start),this.ms,this.bounded)
            : {value:this.target,velocity:0,done:true};
    }
    retarget(target, now, role=this.role) {
        finite(target,'target'); finite(now,'timestamp');
        const ms=duration(role,this.reduced);
        const state=this.sample(now);
        this.role=role; this.from=state.value; this.target=target;
        this.start=now; this.ms=ms; this.velocity=state.velocity;
        this.active=ms>0 && this.from!==target;
        if (!this.active) this.from=this.target;
        return this.sample(now);
    }
    cancel(now) {
        const current=this.sample(now).value;
        this.from=this.target=current; this.active=false; this.velocity=0;
        return current;
    }
    finish() { this.active=false; this.from=this.target; this.velocity=0; return this.target; }
    setReduced(reduced,now) {
        finite(now,'timestamp');
        this.reduced=Boolean(reduced);
        if (this.reduced) this.finish();
        return this.sample(now);
    }
}

export function interpolateVector(from,to,progress,{bounded=true}={}) {
    if (!Array.isArray(from)||!Array.isArray(to)||from.length!==to.length||!from.length)
        throw new TypeError('Matching nonempty vectors required');
    const t=bounded?clamp(finite(progress,'progress'),0,1):finite(progress,'progress');
    return from.map((a,i)=>finite(a,'from')+(finite(to[i],'to')-a)*t);
}

// Linear-light color interpolation avoids dark intermediate colors.
const RGB=/^#[0-9a-f]{6}$/i;
export function parseColor(color) {
    if (typeof color!=='string'||!RGB.test(color)) throw new TypeError('Expected RGB hex color');
    return [1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
}
const linear = v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const encoded = v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
export function mixColor(from,to,progress) {
    const a=parseColor(from).map(linear), b=parseColor(to).map(linear);
    return '#'+interpolateVector(a,b,progress).map(v=>
        Math.round(clamp(encoded(v),0,1)*255).toString(16).padStart(2,'0')).join('').toUpperCase();
}
