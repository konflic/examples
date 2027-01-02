const unit=x=>Math.min(1,Math.max(0,x));

function contactFraction(car,i){
    if(car.airborne)return 0;
    return (Number(car.wheels?.[i]?.grounded!==false)+Number(car.wheels?.[i+1]?.grounded!==false))/2;
}

// Slip angles come from the tire force calculation. Front scrub is softer
// than a sliding driven axle. A locked or spinning tire also slips lengthwise.
export function tireMix(car){
    const frontContact=contactFraction(car,0),rearContact=contactFraction(car,2);
    // At a standing burnout the chassis is still, but the road is moving
    // briskly relative to the tread. Keep a locked, parked car silent.
    const speed=Math.hypot(car.v,car.slip,rearContact*car.wheelspin);
    const pace=unit(speed/42);
    const rolling=car.offroad?0:unit((speed-2)/5);
    const front=frontContact*unit((Math.abs(car.frontSlip)-.095)/.24);
    const rear=rearContact*unit((Math.abs(car.rearSlip)-.075)/.33);
    const spin=rearContact*unit((Math.abs(car.wheelspin)-.6)/12);
    const lock=rearContact*unit((car.handbrake-.09)/.8);
    const slip=unit(Math.hypot(rear,spin,lock,front*.62));
    const level=rolling*(.28+.72*Math.sqrt(pace));
    return {
        scrub:level*Math.sqrt(slip)*.142,
        frequency:410+pace*520+slip*390,
        squeal:level*slip**1.4*.34,
        rate:.62+.21*pace+.19*slip+.045*spin-.04*lock
    };
}

export class TireAudio {
    constructor(audio){
        this.audio=audio;
        this.scrub=audio.createGain();
        this.squeal=audio.createGain();
        for(const node of [this.scrub,this.squeal]){
            node.gain.value=0;
            node.connect(audio.destination);
        }
        // The rough contact sound is available immediately, including when
        // the optional pitched sample is still being fetched or can't decode.
        const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
        const source=audio.createBufferSource();
        source.buffer=noise;source.loop=true;
        this.filter=audio.createBiquadFilter();
        this.filter.type='bandpass';this.filter.Q.value=1.35;
        source.connect(this.filter).connect(this.scrub);
        source.start();
        this.slide=audio.createBufferSource();
        this.slide.loop=true;
        this.slide.connect(this.squeal);
        this.load().catch(error=>console.warn('Tire sample unavailable',error));
    }
    async load(){
        const response=await fetch(new URL('./tire-slide.wav',import.meta.url));
        if(!response.ok)throw Error(response.statusText);
        this.slide.buffer=await this.audio.decodeAudioData(await response.arrayBuffer());
        this.slide.start();
    }
    silence(){
        const now=this.audio.currentTime;
        for(const node of [this.scrub,this.squeal]){
            node.gain.cancelScheduledValues(now);
            node.gain.setTargetAtTime(0,now,.012);
        }
    }
    update(car){
        if(car.airborne){this.silence();return;}
        const mix=tireMix(car),now=this.audio.currentTime;
        this.filter.frequency.setTargetAtTime(mix.frequency,now,.04);
        this.slide.playbackRate.setTargetAtTime(mix.rate,now,.055);
        this.scrub.gain.setTargetAtTime(mix.scrub,now,mix.scrub ? .018 : .045);
        this.squeal.gain.setTargetAtTime(mix.squeal,now,mix.squeal ? .032 : .055);
    }
}
