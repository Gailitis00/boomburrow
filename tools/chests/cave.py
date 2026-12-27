"""
The Chest Cave behind the chests: src/assets/chests/cave.svg, plus the flame that src/ui/chestCave.ts lets flicker on each torch.
Run: python3 tools/chests/cave.py
Same stage as the other rooms: 1280x720 with spare rock around it, eye level y=270, vanishing point (640,270). The torches stand at TORCHES
(the same places as in chestCave.ts). The chests and their pedestals are drawn by src/render/chest3d.ts.
"""
import os
import lib3d
from lib3d import *
X0,X1,Y0,Y1=-300,1580,-140,860; VX,HY=640,270; FY=414
TORCHES=((270,236),(516,214),(764,214),(1010,236))
R=random.Random(12)
def rnd(a,b): return R.uniform(a,b)
def rocks(x0,x1,y0,y1,step,lt,dk,seed,var=.16):
    """A wall of chunky stones: a jittered grid, each stone with a light upper-left and a dark lower-right."""
    r=random.Random(seed); nx=int((x1-x0)/step)+2; ny=int((y1-y0)/(step*.72))+2; g={}
    for j in range(ny+1):
        for i in range(nx+1): g[i,j]=(x0+(i-.5+(j%2)*.5)*step+r.uniform(-.24,.24)*step,y0+(j-.5)*step*.72+r.uniform(-.2,.2)*step)
    o=''
    for j in range(ny):
        for i in range(nx):
            a,b,c,d=g[i,j],g[i+1,j],g[i+1,j+1],g[i,j+1]; t=r.random(); l=mix(lt,dk,t*var*3); mx=(a[0]+c[0])/2; my=(a[1]+c[1])/2
            mids=[((p[0]+q[0])/2+r.uniform(-6,6),(p[1]+q[1])/2+r.uniform(-6,6)) for p,q in ((a,b),(b,c),(c,d),(d,a))]
            pts=[a,mids[0],b,mids[1],c,mids[2],d,mids[3]]; D=poly(pts); o+=P(poly([a,b,c,d]),'#1f1836','#1f1836',5)
            s=P(poly([mids[0],b,mids[1],c,mids[2],(mx+step*.16,my+step*.1)]),mix(l,dk,.55),None)+P(poly([a,mids[0],(mx-step*.12,my-step*.12),mids[3]]),mix(l,'#ffffff',.1),None)
            o+=P(D,l,None)+s+P(D,'none','#1f1836',4)
    return o
def ragged(pts,jit,seed,n=5):
    """A rough line through the points."""
    r=random.Random(seed); o=[]
    for (a,b) in zip(pts,pts[1:]):
        for i in range(n):
            t=i/n; o.append((a[0]+(b[0]-a[0])*t+r.uniform(-jit,jit),a[1]+(b[1]-a[1])*t+r.uniform(-jit,jit)))
    return o+[pts[-1]]
def frame(hole,lt,dk,step,seed,glowc=None):
    """Rock around an opening, nearer to the viewer than what is seen through it."""
    d=f'M{X0-9} {Y0-9}H{X1+9}V{Y1+9}H{X0-9}Z'+poly(hole)
    i=f'cave-f{seed}'; _=f'<clipPath id="{i}"><path clip-rule="evenodd" d="{d}"/></clipPath>'
    # thickness of the rock at the opening, lit from inside
    inner=P(poly(hole),'none',mix(lt,'#ffffff',.16),26)+P(poly(hole),'none',INK,7)
    return f'<defs>{_}</defs><g clip-path="url(#{i})">{rocks(X0,X1,Y0,Y1,step,lt,dk,seed)}{inner}</g>'+P(poly(hole),'none',INK,7)
def stalactite(x,y,w,h,lt='#6d6494',dk='#352c58',sw=5.5):
    q=[(x-w/2,y-20),(x+w/2,y-20),(x+w*.33,y+h*.3),(x+w*.2,y+h*.55),(x+w*.02,y+h),(x-w*.17,y+h*.6),(x-w*.36,y+h*.26)]
    d=poly(q); return P(d,grad(mix(lt,'#ffffff',.1),lt),None)+clip(d,P(poly([(x+w*.12,y-30),(x+w,y-30),(x+w,y+h+9),(x+w*.02,y+h+9)]),dk,None,extra='fill-opacity=".85"')+P(poly([(x-w*.5,y-20),(x-w*.26,y-20),(x-w*.2,y+h*.25),(x-w*.06,y+h*.7),(x-w*.2,y+h*.55)]),mix(lt,'#ffffff',.32),None,extra='fill-opacity=".7"')+P(f'M{x-w} {y+h*.2}Q{x} {y+h*.32} {x+w} {y+h*.16}','none',INK,3,'stroke-opacity=".6"'))+P(d,'none',w=sw)
def stalagmite(x,y,w,h): return f'<g transform="translate(0 {2*y}) scale(1 -1)">'+stalactite(x,y+18,w,h,'#5a5080','#2f274e')+'</g>'
def root(pts,w):
    d=smooth(pts); return P(d,'none',INK,w+8)+P(d,'none','#6b4a48',w)+P(d,'none','#a07464',w*.32,f'transform="translate({-w*.22:.1f} 0)"')
def web(x,y,s,a0,a1,n=5):
    """Cobweb in a corner: spokes between two angles and sagging threads."""
    A=[math.radians(a0+(a1-a0)*i/(n-1)) for i in range(n)]; o=''.join(f'M{x} {y}L{x+math.cos(a)*s:.1f} {y+math.sin(a)*s:.1f}' for a in A)
    for k in (.3,.52,.74,.94):
        p=[(x+math.cos(a)*s*k,y+math.sin(a)*s*k) for a in A]
        for u,v in zip(p,p[1:]): o+=f'M{u[0]:.1f} {u[1]:.1f}Q{(u[0]+v[0])/2+(x-(u[0]+v[0])/2)*.13:.1f} {(u[1]+v[1])/2+(y-(u[1]+v[1])/2)*.13:.1f} {v[0]:.1f} {v[1]:.1f}'
    return P(o,'none','#d8d2ee',2.6,'stroke-opacity=".55"')
def glow(x,y,r,c,o=.8,ry=None): return f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{ry or r}" fill="{rgrad(c,c,o,0,(.45,c,o*.34))}"/>'
def shroom(x,y,s,cap):
    q=lambda a,b:(x+a*s,y+b*s); d='M%.1f %.1f'%q(-17,-16)+'Q%.1f %.1f %.1f %.1f'%(*q(-15,-38),*q(1,-38))+'Q%.1f %.1f %.1f %.1f'%(*q(17,-37),*q(18,-16))+'Q%.1f %.1f %.1f %.1fZ'%(*q(0,-9),*q(-17,-16))
    o=glow(*q(0,-20),62*s,cap[0],.6)+f'<ellipse cx="{x+4*s}" cy="{y+3*s}" rx="{17*s}" ry="{5*s}" fill="#160f28" fill-opacity=".5"/>'+P('M%.1f %.1f'%q(-6,-14)+'L%.1f %.1f'%q(-7,2)+'Q%.1f %.1f %.1f %.1f'%(*q(0,6),*q(7,2))+'L%.1f %.1fZ'%q(6,-14),grad('#efe6ff','#8f82b8',0,0,1,0),w=4.5)
    return o+P(d,grad(*cap,0,0,1,1),None)+clip(d,P(ell(*q(10,-8),20*s,14*s),cap[1],None,extra='fill-opacity=".7"')+''.join(P(ell(*q(a,b),r*s,r*.75*s),'#f6fff2',None) for a,b,r in ((-7,-27,3.8),(4,-31,2.8),(9,-22,3.2))))+P(d,'none',w=5)
def bone(x,y,l,a,s=1):
    o=f'M{-l/2} 0H{l/2}'; k=''.join(P(ell(sx*l/2+sx*2,sy*4.6,5.4,5),'#efe4d6',INK,4) for sx in (-1,1) for sy in (-1,1))
    return f'<g transform="translate({x} {y}) rotate({a}) scale({s} {s*.8})"><path d="M{-l/2} 7H{l/2+6}" stroke="#160f28" stroke-opacity=".45" stroke-width="10"/>{k}'+P(o,'none',INK,14)+P(o,'none','#efe4d6',7)+''.join(P(ell(sx*l/2+sx*1,sy*4.2,3.6,3.2),'#efe4d6',None) for sx in (-1,1) for sy in (-1,1))+P(f'M{-l/2+2} 2.4H{l/2-2}','none','#b9a4a4',2.6)+'</g>'
def coin(x,y,s=1): return P(ell(x+1.5*s,y+4*s,11*s,6.4*s),'#8a4a2c',w=3.6)+P(ell(x,y,11*s,6.4*s),grad('#ffe487','#dc9a2c',0,0,1,1),w=3.6)+P(ell(x,y,5.5*s,3*s),'none','#a8602c',2)
def skull(x,y,s,flip=1):
    d='M-25 -5C-27 -29 -14 -37 0 -37C14 -37 27 -29 25 -5C25 4 20 7 15 9L14 18Q0 23 -14 18L-15 9C-20 7 -25 4 -25 -5Z'
    return f'<ellipse cx="{x+5*s}" cy="{y+17*s}" rx="{27*s}" ry="{7*s}" fill="#160f28" fill-opacity=".55"/><g transform="translate({x} {y}) scale({s*flip} {s}) rotate(-8)">'+P(d,grad('#f6ead9','#b9a3a8',0,0,1,1),None)+clip(d,P('M9 -40C22 -30 20 -4 8 8L6 24H40V-40Z','#7d6c84',None,extra='fill-opacity=".5"'))+P(d,'none',w=5)+P('M-18 -9Q-15 -17 -5 -12Q-2 -2 -10 1Q-19 1 -18 -9ZM19 -9Q16 -17 7 -12Q4 -2 12 1Q20 1 19 -9ZM1 1L5 7H-3Z',INK,None)+P('M-6 19V13M1 20V14M8 19V13','none',INK,3)+'</g>'
def torch(x,y,k=1):
    """The iron ring and handle; the flame is a picture of its own."""
    b=lambda a,c,w,h:f'M{a} {c}h{w}v{h}h{-w}Z'
    def sh(d,base,parts,w): return P(d,base,None)+clip(d,''.join(P(p,c,None) for p,c in parts))+P(d,'none',w=w)
    q=P(ell(9,14,24,46),'#160f28',None,extra='fill-opacity=".4"')+sh(b(-9,10,18,46),'#6a6b8f',[('M2 0H20V70H2Z','#45446b')],5)+sh('M-17 -10H17L10 30H-10Z','#a8693f',[('M3 -20H30V40H3Z','#5a3034'),('M-20 -14H-10L-6 34H-20Z','#e3a566')],5)+sh(b(-21,-16,42,13),'#8d8cab',[(b(4,-20,30,30),'#5a5674')],5)
    return f'<g transform="translate({x} {y}) scale({k})">{q}</g>'
def floor():
    """Uneven slabs running to the vanishing point."""
    o=f'<path d="M{X0} {FY-14}H{X1}V{Y1}H{X0}Z" fill="{grad("#5e5488","#342b56")}"/>'; r=random.Random(4)
    rows=[FY-14,446,492,560,660,Y1+30]; g={}; N=22
    for j,y in enumerate(rows):
        k=(y-HY)/(FY-HY)
        for i in range(-N,N+1): g[i,j]=(VX+(i+(j%2)*.5+r.uniform(-.2,.2))*98*k,y+(r.uniform(-7,7)*k if 0<j<len(rows)-1 else 0))
    for j in range(len(rows)-1):
        for i in range(-N,N):
            q=[g[i,j],g[i+1,j],g[i+1,j+1],g[i,j+1]]
            if max(p[0] for p in q)<X0 or min(p[0] for p in q)>X1: continue
            t=r.random(); c='#7a70a4' if t<.2 else '#544a7a' if t>.72 else None
            if c: o+=P(poly(q),c,None,extra='fill-opacity=".62"')
            o+=P(poly([q[3],q[0],q[1]],False),'none','#8f86b6',3,'stroke-opacity=".35" transform="translate(2 4)"')+P(poly(q),'none','#2a2144',4)
    return o
def cave():
    b=P(f'M{X0} {Y0}H{X1}V{Y1}H{X0}Z','#1f1836',None)+rocks(0,1290,40,FY+10,104,'#665c94','#3a3162',3,.13)
    o=f'<g id="back-wall">{b}</g>'
    # a darker crack leading deeper, behind the middle chest
    o+=''.join(glow(x,y-40,210,'#ffa648',.62) for x,y in TORCHES)
    o+=floor()+P(poly(ragged([(X0,FY-12),(X1,FY-12)],5,8,40)),'none','#2a2144',9)
    for x,w,h in ((168,44,46),(1100,52,58),(396,30,28),(884,32,30),(640,26,22)): o+=stalagmite(x,FY+2,w,h)
    # the light that falls on the chests
    o+=glow(640,470,640,'#ffc27a',.42,170)
    o+=''.join(torch(x,y) for x,y in TORCHES)
    # ceiling, hanging things of the back
    for x,w,h in ((120,56,96),(196,34,52),(352,44,70),(432,62,112),(590,40,56),(655,58,92),(716,30,46),(850,60,104),(930,36,58),(1090,48,78),(1160,60,104)): o+=stalactite(x,92,w,h,'#645a8c','#322a54',5)
    o+=root([(310,70),(318,130),(300,176),(314,222),(306,252)],9)+root([(326,70),(340,120),(334,160),(348,190)],6)+root([(968,70),(960,126),(980,180),(966,232)],9)+root([(560,70),(552,110),(564,140),(556,164)],6)+root([(780,70),(790,112),(776,150)],6)
    # nearer rock: two openings, one in front of the other
    h1=ragged([(-18,860),(8,560),(44,420),(30,300),(70,190),(150,128),(420,108),(860,106),(1130,126),(1212,190),(1250,300),(1236,420),(1272,560),(1298,860)],9,31,4)
    o+=frame([(x,max(y,96) if 40<y<200 else y) for x,y in h1]+[(1298,1200),(-18,1200)],'#544a7c','#2c2448',132,6)
    for x,w,h in ((60,70,120),(1222,74,130),(-40,90,170),(1322,90,170)): o+=stalactite(x,96,w,h,'#4e4474','#261e40',6)
    o+=root([(98,80),(110,150),(90,220),(112,290),(98,340)],12)+root([(1180,80),(1168,150),(1190,215),(1172,280)],12)+root([(1200,80),(1210,140),(1200,180)],7)
    o+=web(62,196,120,-22,72)+web(1220,196,128,108,202)
    # on the floor
    o+=''.join(shroom(*a) for a in ((44,470,1,G),(76,484,.68,V),(16,498,.75,V),(1242,472,1.05,V),(1208,488,.7,G),(1268,500,.72,G),(272,438,.5,G),(1010,436,.52,V),(516,428,.42,V)))
    o+=skull(268,664,.8)+bone(236,690,40,14,.9)+bone(502,700,44,-18,.9)+bone(786,690,40,24,.9)+skull(1022,690,.72,-1)+bone(1000,622,34,-28,.8)+bone(20,640,46,28)+bone(1262,656,44,-24)
    o+=''.join(coin(x,y,s) for x,y,s in ((262,590,.8),(286,604,.9),(520,640,.8),(492,652,.9),(512,664,.7),(764,620,.8),(792,644,.9),(1016,566,.8),(1042,646,.9),(1230,700,1),(1206,712,.9),(40,700,1),(66,690,.9),(-40,600,1),(1320,600,1)))
    dark=f'<radialGradient id="cave-dark" gradientUnits="userSpaceOnUse" cx="640" cy="390" r="900" gradientTransform="translate(0 136) scale(1 .65)"><stop offset=".42" stop-color="#0f0820" stop-opacity="0"/><stop offset=".72" stop-color="#0f0820" stop-opacity=".55"/><stop offset="1" stop-color="#0f0820" stop-opacity=".92"/></radialGradient>'
    o+=f'<defs>{dark}</defs><path d="M{X0} {Y0}H{X1}V{Y1}H{X0}Z" fill="url(#cave-dark)"/>'
    return o
V=('#d79bff','#7a3fc4'); G=('#9dffb0','#2fa87a')
def flame():
    return glow(0,-30,120,'#ffb04a',.55)+P('M-19 -17Q-29 -44 -6 -76Q1 -56 12 -61Q29 -38 18 -17Z','#ff9a2e',None)+clip('M-19 -17Q-29 -44 -6 -76Q1 -56 12 -61Q29 -38 18 -17Z',P('M4 -90H40V0H8Q22 -36 4 -90Z','#ec6a2a',None))+P('M-19 -17Q-29 -44 -6 -76Q1 -56 12 -61Q29 -38 18 -17Z','none',INK,5.5)+P('M-9 -18Q-13 -35 0 -50Q12 -34 9 -18Z','#fff0a0',None)
def save(name,vb,title,body):
    out=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/assets/chests',name))
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" stroke-linejoin="round" stroke-linecap="round"><title>{title}</title>{defs()}{body}</svg>\n'
    open(out,'w').write(s); print(out,len(s)//1024,'KB')
if __name__=='__main__':
    save('cave.svg',f'{X0} {Y0} {X1-X0} {Y1-Y0}','Chest Cave',cave())
    lib3d._defs.clear(); lib3d._clips.clear()
    save('flame.svg','-120 -150 240 240','Torch flame',flame())
