"""Record the original's end-of-level window: its texts, size, buttons, counting and drawing. record_endlevel.py <out.json> [cases] [seed]

The window is built by its own constructor. Each case sets the board, the rules and the player to made-up values, lets the
original fill the window in, slides it in, counts, and writes down every drawing call on the way. Fonts are stand-ins,
each with its own measures. Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository. Compare with compare_endlevel.mjs.
"""
import json,random,re,struct,sys
import effects_rig as E
import rules_rig
from words_rig import Words
from rig import ROOT,levels
for a in(0x46ba90,0x410b00,0x410af0):
    if a in rules_rig.QUIET:rules_rig.QUIET.remove(a)
class Rig(Words,E.Stage):
    def __init__(s,*a):
        super().__init__(*a);s.words();b=s.b;s.fonts={};s.sizes={}
        t=(ROOT/'Decompiled/Nights/game.c').read_text(encoding='utf-8',errors='replace')
        for m in re.finditer(r'"(FONT_\w+)"',t):
            q=re.search(r'_?DAT_([0-9a-f]{8}) = ',t[m.end():m.end()+900])
            if q and int(q[1],16) not in s.fonts.values():
                f=s.alloc(0x20);k=len(s.sizes);s.w32(f,s.r32(s.font));s.fonts[f]=m[1][5:];s.w32(int(q[1],16),f)
                s.sizes[m[1][5:]]=dict(ascent=20+k%7,pad=2+k%4,height=27+k%9,line=26+k%11,wide=6+k%4)
        s.hooks[0x51ad80]=s.setfont
        s.app2=s.alloc(0xa00);v=s.alloc(0x200);s.w32(s.app2,v)
        for i in range(128):s.w32(v+4*i,0x300c0000+16*i)
        s.w8(s.app2+0x4d2,1);s.w32(0x6cbe04,s.app2);s.w32(b,v);s.noises=[]
        s.hooks[0x478a50]=lambda:(s.noises.append([s.noise.get(s.arg(0),'?'),s.rf(s.reg('esp')+8)]),s.leave(0,s.pops[0x478a50]))[1]
        s.patch(0x51ab00,s.copy);s.patch(0x51abe0,lambda:0)
        for a in(0x4e8f30,0x4f3430,0x4e92a0,0x54d5e0):s.quiet(a)
        s.hooks[0x426a60]=lambda:s.r32(s.r32(0x6c6e78+4*s.reg("eax")))
        s.letters=[];s.patch(0x428e60,lambda:(s.letters.append(s.arg(0)),s.leave(0,0))[1])
        s.stage=s.alloc(0x100);s.level=s.alloc(0x40);s.words2=s.string('')
        s.trophies=0;s.ahead=0
    def wd(s,a,v):s.u.mem_write(a,struct.pack('<d',v))
    def rd(s,a):return struct.unpack('<d',s.u.mem_read(a,8))[0]
    def copy(s):   # a second Graphics on the same device
        g=s.reg('ecx');s.u.mem_write(g,bytes(s.u.mem_read(s.g,0x68)));s.leave(g,4)
    def setfont(s):
        g=s.reg('eax');s.w32(g+0x40,s.reg('ecx'));s.leave(g,0)
    def stub(s,u,a,n,x):
        if 0x300a0000<=a<0x300a1000:
            off=(a-0x300a0000)//4;f=s.fonts.get(s.reg('ecx'));q=s.sizes[f]
            if off==0x1c:return s.leave(q['wide']*len(s.text(s.arg(0))),4)
            if off==0x24:return s.leave(q['wide'],8)
            if off==0x2c:return s.leave(s.reg('ecx'),0)
            v={4:q['ascent'],8:q['pad'],0xc:q['height']-q['ascent'],0x10:q['height'],0x18:q['line']}.get(off)
            if v is not None:return s.leave(v,0)
            if off==0:return s.leave(0,4)
            k=len(s.calls);super().stub(u,a,n,x)
            if len(s.calls)>k:s.calls[-1][-1]=f
            return
        if 0x300c0000<=a<0x300c1000:
            off=(a-0x300c0000)//4
            if off==0xe0:s.noises.append([s.noise.get(s.arg(0),'?'),0]);return s.leave(0,4)
            if off==0x140:return s.leave(0,12)
            if off in(0x10,0x88):s.gone=1;return s.leave(0,4)   # taken off the screen, thrown away
            if off==0x44:return s.leave(0,0)      # the board is asked to draw itself again
            s.err='app slot %x'%off;u.emu_stop();return
        super().stub(u,a,n,x)
def main():
    out=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 200;rng=random.Random(int(sys.argv[3]) if len(sys.argv)>3 else 4);i=rng.randint;pick=rng.choice
    s=Rig(levels(packs=False)['bjorn1'],rng);b,lg,app=s.b,s.lg,s.app
    note={q[1]:int(q[0],16) for q in (l.split('\t') for l in (ROOT/'Decompiled/Nights/notes.tsv').read_text(encoding='utf-8').splitlines()[1:]) if len(q)>2}
    A=lambda n:note[n]
    for n,fn in(('StageMgr::Stage',lambda:s.stage),('StageInfo::Level',lambda:s.level),('StageMgr::Text',lambda:s.words2),('CharacterMgr::Text',lambda:s.words2),('Profile::CheckTrophies',lambda:s.trophies),('LogicMgr::IsAhead',lambda:s.ahead),('PlayerInfo::FinishAdventure',lambda:0)):
        a=A(n);p=rules_rig.pop(s.u,a)
        run=(lambda fn,p:lambda:s.leave(fn(),p))(fn,p)
        if a in s.hooks:s.hooks[a]=run
        else:s.patch(a,run)
    player=s.alloc(0x300);ch=s.alloc(0x300);panel=s.r32(b+0x718);cases=[]
    for c in range(N):
        if not c or rng.random()<.6:   # a board has one window, used again for every level played on it
            d=s.alloc(0x400);s.call(0x4b12a0,d,b);man=s.alloc(0x100);s.w32(man,s.r32(s.app2));s.w32(d+0x10,man);s.w32(b+0x72c,d)
        play=s.r8(d+0x25c);s.w8(d+0x1fd,0)
        mode=pick(['Adventure','Adventure','Quick','Quick','Duel','Challenge','Challenge']);k={'Adventure':pick([0,0,2]),'Quick':1,'Duel':1,'Challenge':pick([2,3,4,5,6])}[mode]
        ahead=int(k==0 or k!=2 and rng.random()<.7);duel=int(mode=='Duel' or mode=='Challenge' and rng.random()<.3);last=int(mode=='Adventure' and k==0 and rng.random()<.3)
        kinds=[pick([0,0,1,2]) for _ in range(24)];shots,fever,free=i(1,15),pick([0,i(1,40)*10000]),[pick([0,0,1,2]) for _ in 'abcd'];base=pick([0,0,i(1,99)*1000]);hit=i(0,120);tries=pick([0,1,2,3,5]);retries=pick([0,3,60]);total=i(1000,9000)*1000
        for o,v in((4,3),(0x1ac,0),(0x1e8,tries),(0x3dc,base),(0x1a4,hit),(0x3fc,120),(0x210,i(0,9)),(0x194,i(0,300)*1000)):s.w32(lg+o,v)
        s.w8(lg+0x17c,rng.random()<.3);s.w8(lg+0x102,rng.random()<.5);s.w8(lg+0x1a8,duel);cleared,fevered=s.r8(lg+0x17c),s.r8(lg+0x102);stylenow=s.i32(lg+0x194)
        s.u.mem_write(lg+0x2dc,b'\0'*0x7c);s.w32(lg+0x2dc,shots);s.w32(lg+0x2e4,fever)
        for q,n in enumerate(free):s.w32(lg+0x2e8+4*q,n)
        s.w32(lg+0x2dc+0x1c,1)
        for q,n in enumerate(kinds):s.w32(lg+0x2f8+4*q,n)
        style=s.call(0x410b00,eax=lg+0x2dc,ecx=lg+0x2dc,edx=lg+0x2dc);score=fever+style+i(0,60000)
        scores=[score+base,pick([score+base,i(0,90)*5000])] if duel else [score+base,0]
        for q in(0,1):s.w32(lg+0x200+4*q,scores[q])
        names=[pick(['Player 1','A Player With A Long Name']),'Rival']
        for q in(0,1):s.write(lg+0x218+0x1c*q,names[q])
        record=dict(wins=[i(0,99),i(0,99)],holder=i(0,1),streak=i(1,9),fevers=[i(0,99),i(0,99)],points=[i(0,9999)*1000,i(0,9999)*1000])
        for o,k2 in((0x93c,'wins'),(0x944,'fevers'),(0x94c,'points')):
            for q in(0,1):s.w32(app+o+4*q,record[k2][q])
        s.w32(app+0x954,record['holder']);s.w32(app+0x958,record['streak'])
        stage,level=(0,0) if last or rng.random()<.1 else (i(0,11),i(0,4));s.w32(app+0x7f4,0);s.w32(app+0x7f8,stage);s.w32(app+0x7fc,level);s.w32(app+0x934,player)
        s.u.mem_write(player,b'\0'*0x300);finished=pick([1,1,2]) if last else pick([0,0,0,1])
        s.w32(player+0x44,finished);s.w32(player+0x24,12 if last else 3);s.w32(player+0x294,total);s.w32(player+0x29c,retries);s.w32(player+0x2c,2)
        count=pick([5,7,10]);s.w32(player+0x74,count)
        tip=pick(['Hitting two pegs is better than one.','Aim for a higher orange peg.  It is usually a good strategy since you might hit the lower ones later on in the shot.','a^ff0000^ red^oldclr^ word'])
        s.words2=s.string(tip);ace=pick([0,i(1,60)*10000]);s.w32(s.level+0x14,ace);s.trophies=int(rng.random()<.15);s.ahead=ahead;s.w32(d+0x180,k)   # set by Board::PickEndDialog
        task=None;s.w32(b+0x6f4,0);at,n=i(0,3),0
        if mode=='Challenge':
            n=at+i(2,4) if k in(3,4,5) else at+1
            task=dict(points=pick([0,i(1,300)*1000]),under=pick([0,i(1,300)*1000]),all=pick([0,0,1]),lives=pick([1,1,3]),style=pick([0,i(1,300)*1000]),any=pick([0,1]),each=pick([0,1]))
            s.u.mem_write(ch,b'\0'*0x300);s.w32(ch+0xc4,task['points']);s.w32(ch+0xc8,task['under']);s.w8(ch+0xcd,task['all']);s.w32(ch+0xc0,task['lives']);s.w32(ch+0xd0,task['style']);s.w8(ch+0xdb,task['any']);s.w8(ch+0xcc,task['each'])
            l=s.alloc(0x1c*n);s.w32(ch+0x194,l);s.w32(ch+0x198,l+0x1c*n);s.w32(b+0x6f4,ch)
        lives=i(1,3);s.w32(b+0xf8,lives);s.w32(b+0x10c,at);s.w32(b+0xb4,{'Adventure':1,'Quick':2,'Duel':3,'Challenge':4}[mode])
        highs=None;ptr=0
        if mode=='Quick' and rng.random()<.5:
            highs=[dict(name='Name %d'%q,score=(20-q)*pick([1000,51270]),fresh=0) for q in range(i(1,10))];highs[i(0,len(highs)-1)]['fresh']=1;ptr=s.alloc(0x40);h=s.lst();s.w32(ptr+4,h);s.w32(ptr+8,len(highs));prev=h
            for q in highs:
                e=s.alloc(0x40);s.write(e+8,q['name']);s.w32(e+0x24,q['score']);s.w32(e+0x28,q['fresh']);s.w32(e,h);s.w32(e+4,prev);s.w32(prev,e);s.w32(h+4,e);prev=e
        s.fresh(1);s.calls=[];s.noises=[]
        s.call(0x4b15d0,k,ecx=d,edx=ptr)
        s.call(0x4066e0,eax=b,esi=b)
        buttons=[s.r32(d+o) for o in(0x184,0x94,0x98)]
        def rect(p):return [s.i32(p+o) for o in(0x30,0x34,0x38,0x3c)]
        look=lambda:dict(rect=rect(d),buttons=[[s.r8(p+0x54),*rect(p)] if s.r8(p+0x54) else None for p in buttons])
        first=dict(title=s.said(d+0xa0),text=s.said(d+0x1c0),tip=s.said(d+0x1f0-0x14),labels=[s.said(p+0x8c) if s.r8(p+0x54) else None for p in buttons],place=look())
        s.calls=[];s.noises=[];s.call(0x4cd3f0,esi=d,edi=1);drop,side=pick([0,0,30]),pick([0,0,-2]);s.w32(d+0x164,drop);s.w32(d+0x158,side);slides=[look()]
        for q in range(200):
            s.call(0x4b2f40,ecx=d);slides.append(look())
            if s.i32(d+0x150)==-100000:break
        ticks=[];draws=[];s.noises=[];stops=sorted({i(0,60),i(0,230),i(0,900),i(200,1000)})
        F=(0x230,0x220,0x228,0x218,0x250,0x210,0x208,0x1b8,0x1bc,0x248,0x1a0)
        def draw(t):
            s.fresh(1);s.calls=[];s.call(0x4b4880,s.g,ecx=d);w=s.calls;bs=[]
            for q,p in enumerate(buttons):
                if not s.r8(p+0x54):bs.append(None);continue
                down,over,fade,blink=pick([0,0,1]),pick([0,0,1]),pick([0,.4,1,rng.random()]),pick([s.i32(p+0x14c),0,i(1,3000)])
                shine,kind=pick([0,0,1]),pick([0,0,0x17]);s.w8(p+0x159,shine);s.w32(p+0x15c,kind);s.w8(p+0x58,down);s.w8(p+0x59,over);s.wd(p+0x108,fade);old=s.i32(p+0x14c);s.w32(p+0x14c,blink);s.fresh(1);s.calls=[];s.letters=[];s.call(0x4cc5a0,s.g,ecx=p)
                bs.append(dict(shine=shine,kind=kind,down=down,over=over,fade=fade,blink=blink,calls=s.calls,letters=s.letters));s.w8(p+0x58,0);s.w8(p+0x59,0);s.wd(p+0x108,0);s.w32(p+0x14c,old);s.w8(p+0x159,0);s.w32(p+0x15c,0)
            draws.append(dict(at=t,y=s.i32(d+0x34),calls=w,buttons=bs))
        for t in range(max(stops)+1):
            if t in stops:draw(t)
            s.noises=[];s.call(0x4b2f40,ecx=d);ticks.append([[s.i32(d+o) for o in F],s.noises,s.i32(panel+0x80)])
        o=dict(kind=k,mode=mode,stage=stage,level=level,last=last,finished=finished,duel=int(duel and (not task or bool(task['each']))),counted=int(duel and not task),cleared=cleared,ahead=ahead,ace=ace,score=score,sum=score+base,total=total,bonus=[100000,50000,25000][tries] if tries<3 else 0,tries=tries,efficiency=max(100000,(50-retries)*200000),
          retries=retries,shots=shots,free=sum(free),share=hit*100//120,fever=fever,style=style,styled=stylenow,scores=scores,names=names,record=record,trophy=s.trophies,task=task,more=n-at-1,lives=lives,tip=tip,highs=highs,fevered=fevered,play=play)
        s.w32(d+0x158,0);s.gone=0;s.call(0x4cd490,1,esi=d);leaves=[look()]
        while not s.gone and len(leaves)<99:s.call(0x4cd5d0,ecx=d);leaves.append(look())
        # hover: the fade of a button, in and out
        p=buttons[2];fades=[];s.w32(p+0x10,s.r32(d+0x10));s.wd(p+0x108,0.);s.w32(p+0x14c,0)
        for t in range(40):
            over=int(t%20<8);s.w8(p+0x59,over);s.call(0x4cc560,ecx=p);fades.append([over,s.rd(p+0x108)])
        s.w8(p+0x59,0);s.wd(p+0x108,0.);s.w32(p+0x10,0)
        cases.append(dict(o=o,first=first,slides=slides,draws=draws,ticks=ticks,fades=fades,drop=drop,side=side,leaves=leaves))
    sizes={k[6:]:list(q[:4]) for k,q in E.PICS.items()}
    json.dump(dict(cases=cases,sizes=sizes,fonts=s.sizes),open(out,'w'));print(len(cases),'windows',sum(len(c['draws']) for c in cases),'drawings',sum(len(c['ticks']) for c in cases),'ticks')
main()
