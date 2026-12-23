"""python tools/nights/record_tube.py OUT_DIR   Runs the original's ball tube and writes tube.json: every ball's place and
speed after each tick, for random runs of the four things the game does to it. Compare with compare_tube.mjs.

FillBalls 00463c10, AddBalls 00463cc0 (from the top), UseBall 00463da0 (from below), CheckBonus 00463bc0 (load the cannon),
UpdateTube 00466090 (one tick). ShooterX 00462950 and ItemsLeft 00462a20 run inside them. Only the sound is cut off.
"""
import json,random,sys
from rig import Rig
class Tube(Rig):
    def __init__(s):
        super().__init__();s.ding=0
        def sound():s.ding+=1;s.leave(0,8)
        s.patch(0x478a50,sound)
        im=s.alloc(0x40);s.w32(im+0x28,20);s.w32(0x6ca4e0,im)   # the ball picture is 20 high
        s.v=s.alloc(0x400);b=s.alloc(0xa00);s.lg=s.alloc(0x600);s.w32(s.v+8,b);s.w32(b+0x720,s.lg)
    def fill(s,n):s.call(0x463c10,eax=n,ebx=s.v)
    def add(s,n):s.call(0x463cc0,eax=n,edx=s.v)
    def below(s,_):s.call(0x463da0,0,ecx=s.v)
    def load(s,_):s.call(0x463bc0,eax=s.v)
    def tick(s,_):s.call(0x466090,s.v)
    def state(s):
        v=s.v;a,e=s.r32(v+0x180),s.r32(v+0x184);n=(e-a)//8 if a else 0;out=[s.r8(v+0x178),s.i32(v+0x70),s.i32(v+0x74),s.i32(v+0x100),s.i32(v+0x104),s.i32(s.lg+0x1bc),s.ding]
        s.w32(s.lg+0x1bc,0);s.ding=0
        return out+[x for i in range(n) for x in(s.rf(a+8*i),s.rf(a+8*i+4))]
def main(out,runs=400):
    rng=random.Random(9);g=Tube();all=[]
    for k in range(runs):
        n=rng.choice([0,1,2,3,5,9,10,13,14,15,16,20,26]);run=[['fill',n]];g.fill(n);run[0].append(g.state())
        for t in range(500):
            r=rng.random()
            op,n='tick',0
            if t==0 and rng.random()<.8:op='load'
            elif r<.006:op='load'
            elif r<.012:op,n='add',rng.choice([1,1,1,2,3])
            elif r<.02:op='below'
            getattr(g,op)(n);run.append([op,n,g.state()])
        all.append(run)
    json.dump(all,open(out+'/tube.json','w'));print(len(all),'runs',sum(map(len,all)),'steps')
if __name__=='__main__':main(sys.argv[1],*map(int,sys.argv[2:]))
