"""Record how the original draws peg bricks: the bent texture, shadow, glow and light. record_bricks.py <out.json> [seed]

Takes bricks from every level, and the same ones with another shape. The triangles of each picture, its size and place, and
the drawing calls are written down; the dots inside a picture are not. Needs PEGGLE_INSTALL_ROOT; keep the output outside
the repository. Compare with compare_bricks.mjs.
"""
import json,random,sys
import effects_rig as E
import level_format as L
from rig import levels
class Rig(E.Stage):
    def __init__(s,data,rng):
        super().__init__(data,rng);app=s.r32(0x6cbe04) or s.alloc(0x2000);s.w32(0x6cbe04,app);s.w8(0x6cbda7,0);s.w32(0x6cbdc4,0);s.meshes=[];s.tab=s.alloc(0x200);s.app2=app
        for i in range(128):s.w32(s.tab+4*i,0x30090000+16*i)
        for i in range(8):s.w32(app+0x894+4*i,s.picture('BRICK_%d'%i,32,20,1,1,0,s.tab))
        s.w32(app+0x8b4,s.r32(E.ADDR['IMAGE_BRICKGLOW']));s.n=0
        s.patch(0x525250,s.canvas);s.patch(0x51ab00,s.copy);s.patch(0x51abe0,lambda:0);s.patch(0x51ae10,lambda:0);s.patch(0x403160,lambda:0)
        s.patch(0x51c5c0,s.triangle);s.patch(0x403300,s.quarter);s.hooks[0x54fd60]=lambda:s.leave(s.strong,0)
    def canvas(s):
        p=s.reg('ecx');q=s.picture('NEW',1,1,1,1,0,s.tab);s.u.mem_write(p,bytes(s.u.mem_read(q,0x60)));s.name[p]='NEW';s.leave(p,0)
    def copy(s):
        g=s.reg('ecx');s.u.mem_write(g,bytes(s.u.mem_read(s.g,0x68)));s.w32(g+0x44,0);s.target=s.arg(0);s.leave(g,4)
    def triangle(s):   # three corners [x, y, across, down], and the texture
        v=[s.floats(p,4) for p in(s.arg(1),s.reg('edx'),s.reg('ecx'))];s.strip.append(v);s.skin=s.name.get(s.arg(0));s.leave(0,8)
    def quarter(s):
        a,b=s.arg(0),s.arg(1);o=s.reg('esi');src=s.r32(o+4);p=s.picture('%s~%d%d'%(s.name[src],a,b),s.i32(src+0x24),s.i32(src+0x28),1,1,0,s.tab);s.w32(o+0x18+4*(b+4*a),p);s.leave(0,8)
    def stub(s,u,a,n,x):
        if a==0x30090000+4*0x78:p=s.reg('ecx');s.w32(p+0x24,s.arg(0));s.w32(p+0x28,s.arg(1));s.leave(0,8);return
        super().stub(u,a,n,x)
def main():
    out=sys.argv[1];rng=random.Random(int(sys.argv[2]) if len(sys.argv)>2 else 3);i=rng.randint;pick=rng.choice;cases=[];all=levels(packs=False);meshes=0
    from rules_rig import QUIET
    for a in(0x494a00,0x495540,0x495810,0x49e5d0,0x497740,0x497810):
        if a in QUIET:QUIET.remove(a)
    s=Rig(all['bjorn1'],rng);mark=s.top;PIC={}
    for name,data in sorted(all.items()):
        s.top=mark;objs=L.read_level(data)['objects'];made=s.load(data)
        bricks=[(p,o) for p,o in zip(made,objs) if o['kind']=='brick' and o.get('peg') and not o.get('image')]
        for p,o in rng.sample(bricks,min(12,len(bricks))):
            q=s.r32(p+0xd0);shape={k:o.get(k) for k in('type','subdiv','texflip','radius','angle','thickness','brickrotation','leftangle','rightangle','unk160','unk164')}
            if rng.random()<.5:
                shape=dict(type=pick([0,0,1,2,3,4,5]),subdiv=pick([0,1,2,3,4,6,8]),texflip=pick([0,1]),radius=float(pick([35,50,60,100,150,400,700])),angle=float(pick([10,20,30,45,60,90])),thickness=20.,brickrotation=float(i(0,359)),leftangle=float(pick([0,0,15,-20])),rightangle=float(pick([0,0,15,-20])),unk160=0.,unk164=0.)
                for k,off,t in(('type',0x16c,'i'),('subdiv',0x168,'i'),('texflip',0x180,'b'),('radius',0x148,'f'),('angle',0x14c,'f'),('leftangle',0x150,'f'),('rightangle',0x154,'f'),('thickness',0x158,'f'),('brickrotation',0x15c,'f'),('unk160',0x160,'f'),('unk164',0x164,'f')):(s.wf if t=='f' else s.w8 if t=='b' else s.w32)(p+off,shape[k])
            s.w8(0x6cbdc2,1);s.call(0x495810,p,ecx=p,eax=p)
            pts=[s.floats(s.r32(p+0xe8)+8*k,2) for k in range((s.r32(p+0xec)-s.r32(p+0xe8))//8)]
            v=dict(solid=i(0,1),x=round(rng.uniform(60,600),2),y=round(rng.uniform(60,500),2),angle=pick([0,0,round(rng.uniform(-3,3),3)]),moves=pick([0,0,1]),colour=i(1,4),hit=i(0,1),flash=pick([0,0,i(1,149)]),step=pick([10,10,1]),glow=pick([0,0,.4,1]),shines=i(0,1),cast=i(0,1))
            for o2,k in((0x10,'colour'),(0x24,'step'),(0x20,'flash')):s.w32(q+o2,v[k])
            s.w8(q+0x14,v['hit']);s.wf(q+0x28,v['glow']);s.w32(q+0x30,0);s.w8(p+0x25,v['shines']);s.w8(p+0x2e,v['moves']);s.w8(p+0x31,v['cast'])
            for o2,k in((0x114,'x'),(0x118,'y'),(0x11c,'angle'),(0x128,'angle')):s.wf(p+o2,float(v[k]))
            pics={}
            for row in range(9):
                s.strip=[];s.skin=None;s.call(0x494a00,p,row);im=s.r32(p+0x4f4+4*row);s.name[im]='PIC%d'%row
                b=p+0x184+0x58*row
                pics[row]=dict(strip=s.strip,skin=s.skin,w=s.i32(im+0x24),h=s.i32(im+0x28),set=[s.i32(b+0x10),s.i32(b+0x14)],middle=[s.rf(p+0xb8),s.rf(p+0xbc)] if row<8 else None);meshes+=1
            s.fresh(v['solid']);s.calls=[];s.call(0x497740,s.g,ecx=p,esi=p);under=s.calls;s.fresh(v['solid']);s.calls=[];s.call(0x497810,s.g,ecx=p)
            cases.append(dict(level=name,shape=shape,pts=pts,at=v,pics=pics,under=under,top=s.calls))
    json.dump(cases,open(out,'w'));print(len(cases),'bricks',meshes,'pictures')
main()
