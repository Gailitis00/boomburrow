"""
The Chest Island of the main menu: src/assets/chests/island.svg, in the menu's own 1920x1080 units.
Run: python3 tools/chests/island.py
src/ui/chestIsland.ts puts the parts into the menu scene and moves them: #ci-island (behind the other islands), #ci-bridge
(the deck swings around DECK_HINGE), and inside the island #ci-lit (everything that glows), .ci-chain and #ci-padlock.
"""
import os
from lib3d import *
def platform(cx,ty,rx,ry,H,seed,cols=9,taper=.55):
    """Floating rock: snowy top seen from above, chunky stone columns below. ty = centre of the top surface."""
    r=random.Random(seed); n=cols; A=[math.pi-math.pi*i/n for i in range(n+1)]
    top=[(cx+rx*math.cos(a),ty+ry*math.sin(a)) for a in A]
    L=[H*(taper+(1-taper)*math.sin(a)**.8)*r.uniform(.8,1.08) for a in [(A[i]+A[i+1])/2 for i in range(n)]]
    order=sorted(range(n),key=lambda i:min(i,n-1-i)); o=''
    for i in order:
        (x1,y1),(x2,y2)=top[i],top[i+1]; m=(i+.5)/n; h=L[i]; pull=lambda x,t:cx+(x-cx)*(1-.42*t)
        yb=(y1+y2)/2+h; bl=(pull(x1,.8),yb-h*.2); br=(pull(x2,.8),yb-h*.16); tip=(pull((x1+x2)/2,1)+r.uniform(-8,8),yb)
        d=poly([(x1,y1),(x2,y2),(pull(x2,.35),y2+h*.42),br,tip,bl,(pull(x1,.35),y1+h*.4)])
        lt=mix(mix('#8499c4','#6a7cab',min(1,m*1.6)),'#48558a',max(0,m*1.7-.7)); dk=mix(lt,'#26315f',.6)
        o+=P(d,grad(lt,dk),w=W_OUT)
        w=x2-x1; k1,k2=.3+r.uniform(-.05,.05),.62
        body=P(poly([(x1+w*.72,y1),(x2+6,y2),(br[0]+20,yb),(tip[0]+4,yb),(pull(x1+w*.8,.35),y1+h*.42)]),mix(dk,'#28306a',.35),None,extra='fill-opacity=".55"')
        body+=P(poly([(x1,y1),(x1+w*.2,y1),(pull(x1+w*.2,.3),y1+h*.34),(pull(x1,.3),y1+h*.38)]),mix(lt,'#ffffff',.38),None,extra='fill-opacity=".7"')
        for k in (k1,k2): body+=P(poly([(pull(x1,k*.8),y1+h*k),(pull((x1+x2)/2,k*.8),(y1+y2)/2+h*(k+.05)),(pull(x2,k*.8),y2+h*(k-.02))],False),'none',INK,3.5) if r.random()<.62 else ''
        o+=clip(d,body)+P(d,'none',w=W_OUT)
    # snow on top with a thick hanging edge
    e=[(cx+(rx+13)*math.cos(math.pi+2*math.pi*i/26),ty+(ry+10)*math.sin(math.pi+2*math.pi*i/26)*(1+.05*math.sin(i*2.3))) for i in range(26)]
    front=[p for p in e if p[1]>=ty-1]; front.sort(); lip=[]
    for i in range(len(front)-1):
        (a,b),(c,d2)=front[i],front[i+1]; lip+=[((a*.75+c*.25),(b*.75+d2*.25)+r.uniform(20,40)*(.3+.7*math.sin(math.pi*(i+.5)/(len(front)-1)))),((a*.25+c*.75),(b*.25+d2*.75)+r.uniform(9,13))]
    band='M'+f'{front[0][0]:.1f} {front[0][1]-4:.1f}'+smooth(lip,k=.2).replace('M','L',1)+f'L{front[-1][0]:.1f} {front[-1][1]-4:.1f}Z'
    for i in range(2,len(lip)-2,4):
        x,y=lip[i]; l=r.uniform(26,48); o+=P(poly([(x-7,y-12),(x+7,y-12),(x+1,y+l)]),grad('#f2fbff','#79c9ee'),w=3)
    o+=P(band,grad('#e4effe','#86a8e4'),w=W_OUT)
    t=smooth(e,True); o+=P(t,grad('#ffffff','#c3daf9',0,0,1,1),None)+clip(t,P(ell(cx+rx*.25,ty+ry*.55,rx*.95,ry*.7),'#b2cbf4',None,extra='fill-opacity=".45"')+P(ell(cx-rx*.35,ty-ry*.35,rx*.5,ry*.3),'#ffffff',None))
    back=[p for p in e if p[1]<=ty+2]; back.sort(); o+=P(smooth(back),'none',w=W_OUT)
    return o
def post(x,y,h=74):
    return Cam(x,y).box(0,0,0,15,h,15,*WOOD,sw=4.5)+P(ell(x+11,y-h-2,14,8),grad(*SNOW),w=4)
def bridge(a,b,sag,n=10):
    """Rope bridge between two points of the front edge; its width follows the depth axis. Returns (posts behind, deck with ropes, posts in front)."""
    D=(112*AZ[0],112*AZ[1]); f=lambda t,s=1:(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+s*sag*4*t*(1-t)); o=''
    rail=lambda off,h:[(f(t/12,.9)[0]+off[0],f(t/12,.9)[1]+off[1]-h*(1-.3*math.sin(math.pi*t/12))) for t in range(13)]
    rope=lambda pts:P(smooth(pts),'none',INK,12)+P(smooth(pts),'none','#e2b274',6)
    def hang(off):
        q=rail(off,58); L=''.join(poly([(f(t/12)[0]+off[0],f(t/12)[1]+off[1]),q[t]],False) for t in (3,6,9)); return P(L,'none',INK,9)+P(L,'none','#e2b274',4)
    back=post(a[0]+D[0]-6,a[1]+D[1]+4)+post(b[0]+D[0]-6,b[1]+D[1]+4); o+=hang(D)+rope(rail(D,58))
    for i in range(n):
        t0,t1=i/n,(i+1)/n; p,q=f(t0),f(t1); r=(q[0]+D[0],q[1]+D[1]); s=(p[0]+D[0],p[1]+D[1]); k=(i%3)*.12
        o+=P(poly([p,q,(q[0],q[1]+13),(p[0],p[1]+13)]),grad('#8a5038','#5a3034'),w=3.5)+P(poly([p,q,r,s]),grad(mix('#e3ab6c','#b0703f',k),mix('#b5733f','#8a5038',k),0,0,1,1),w=3)
        if i%3==1: o+=P(poly([((p[0]*.55+s[0]*.45),(p[1]*.55+s[1]*.45)),((q[0]*.7+r[0]*.3),(q[1]*.7+r[1]*.3)),r,s]),'#f4f9ff',None)+P(poly([p,q,r,s]),'none',w=3)
    return back,o+hang((0,0))+rope(rail((0,0),58)),post(a[0]-6,a[1]+8)+post(b[0]-6,b[1]+8)
CX,CY,RX,RY=268,418,178,52
A,B=(434,436),(650,551)          # the bridge: from this island to the Arena's
ROCK=('#8f88b4','#4d4672'); DARK='#2f2a52'
def rock(pts,snow=0,light=ROCK[0],dark=ROCK[1],side=.62,seed=0):
    """A chunky boulder: soft gradient, a hard dark side on the right, a light edge on the left, maybe snow on top."""
    r=random.Random(seed); d=poly(pts); xs=[p[0] for p in pts]; ys=[p[1] for p in pts]; x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys); w,h=x1-x0,y1-y0
    top=min(pts,key=lambda p:p[1]); m=x0+w*side
    b=P(poly([(max(top[0],m-w*.1),y0-9),(m,y0+h*.34),(m-w*.07,y0+h*.66),(m+w*.04,y1+9),(x1+20,y1+9),(x1+20,y0-9)]),mix(dark,DARK,.6),None,extra='fill-opacity=".72"')
    b+=P(poly([(x0-9,y0+h*.5),(x0+w*.2,y0+h*.22),(top[0]-w*.03,y0-9),(top[0]+w*.08,y0-9),(x0+w*.3,y0+h*.32),(x0+w*.16,y0+h*.62),(x0-9,y0+h*.8)]),mix(light,'#ffffff',.4),None,extra='fill-opacity=".75"')
    b+=P(poly([(x0+w*.34,y0+h*.52),(x0+w*.44,y0+h*.66),(x0+w*.4,y0+h*.82)],False),'none',INK,3.2,'stroke-opacity=".7"')
    if snow:
        up=[p for p in pts if p[1]<y0+h*snow]; up.sort(); a,z=up[0],up[-1]
        line=[]; n=max(3,int((z[0]-a[0])/17))
        for i in range(n+1):
            t=i/n; x=z[0]+6-(z[0]-a[0]+12)*t; y=max(a[1],z[1])*.35+(a[1]+(z[1]-a[1])*(1-t))*.65; line.append((x,y+(15 if i%2 else 3)+r.uniform(0,6)))
        b+=P('M%.1f %.1f'%(a[0]-14,y0-20)+'L%.1f %.1f'%(z[0]+14,y0-20)+smooth(line,k=.24).replace('M','L',1)+'Z',grad(*SNOW,0,0,.8,1),w=4)
    return P(d,grad(light,dark,0,0,.9,1),None)+clip(d,b)+P(d,'none',w=W_OUT)
def glow(x,y,r,c,o=.8): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{rgrad(c,c,o,0)}"/>'
def shroom(x,y,s,cap,lit):
    """A mushroom: the plain one, or only its light."""
    q=lambda a,b:(x+a*s,y+b*s); capd='M%.1f %.1f'%q(-17,-16)+'Q%.1f %.1f %.1f %.1f'%(*q(-15,-38),*q(1,-38))+'Q%.1f %.1f %.1f %.1f'%(*q(17,-37),*q(18,-16))+'Q%.1f %.1f %.1f %.1fZ'%(*q(0,-9),*q(-17,-16))
    if lit: return glow(*q(0,-22),44*s,cap[0],.75)+P(capd,cap[0],None,extra='fill-opacity=".45"')
    o=P('M%.1f %.1f'%q(-6,-14)+'L%.1f %.1f'%q(-7,2)+'Q%.1f %.1f %.1f %.1f'%(*q(0,6),*q(7,2))+'L%.1f %.1fZ'%q(6,-14),grad('#efe6ff','#a294c8',0,0,1,0),w=4)
    return o+P(capd,grad(*cap,0,0,1,1),w=4.5)+''.join(P(ell(*q(a,b),r*s,r*.8*s),'#f2fff0',None) for a,b,r in ((-7,-27,3.6),(4,-31,2.8),(9,-22,3.2)))
def tree(x,y,s,flip=1):
    """Dead and twisted, with a little snow on the branches."""
    q=lambda a,b:'%.1f %.1f'%(x+a*s*flip,y+b*s)
    limbs=[(17,f'M{q(0,4)}C{q(-13,-26)} {q(12,-44)} {q(1,-72)}'),(11,f'M{q(1,-68)}C{q(-7,-90)} {q(-26,-88)} {q(-30,-112)}'),(10,f'M{q(1,-66)}C{q(10,-90)} {q(27,-88)} {q(24,-120)}'),(7.5,f'M{q(-15,-91)}C{q(-31,-90)} {q(-40,-94)} {q(-46,-84)}'),(7.5,f'M{q(17,-90)}C{q(33,-90)} {q(42,-104)} {q(37,-116)}'),(8,f'M{q(3,-42)}C{q(18,-46)} {q(25,-56)} {q(33,-52)}'),(5.5,f'M{q(24,-104)}Q{q(14,-114)} {q(12,-126)}'),(5.5,f'M{q(-28,-104)}Q{q(-18,-112)} {q(-20,-124)}')]
    o=''.join(P(d,'none',INK,w*s+9) for w,d in limbs)+''.join(P(d,'none','#5b4560',w*s) for w,d in limbs)
    o+=''.join(P(d,'none','#8f7391',w*s*.34,f'transform="translate({-w*s*.22:.1f} 0)"') for w,d in limbs[:3])
    return o+''.join(P(f'M{q(a,b)}Q{q((a+c)/2,(b+e)/2-7)} {q(c,e)}','none','#f4f9ff',5.5*s) for a,b,c,e in ((-28,-95,-40,-95),(20,-94,34,-95),(14,-51,30,-59)))
def skull(x,y,s,seed=0):
    """A rock that looks like a skull."""
    q=lambda a,b:(x+a*s,y+b*s); f=lambda pts:poly([q(*p) for p in pts])
    d=f([(-34,-10),(-37,-34),(-26,-55),(-4,-63),(21,-58),(36,-38),(34,-12),(22,-5),(20,9),(-18,10),(-21,-3)])
    b=P(f([(12,-70),(23,-40),(16,-14),(12,14),(50,14),(50,-70)]),'#4a4470',None,extra='fill-opacity=".62"')+P(f([(-40,-32),(-26,-58),(-4,-68),(-2,-56),(-19,-46),(-29,-26)]),'#ffffff',None,extra='fill-opacity=".4"')
    b+=P(smooth([q(*p) for p in ((-32,-46),(-20,-41),(-9,-50),(4,-45),(17,-52),(30,-43),(30,-75),(-32,-75))],True),grad(*SNOW),w=3.6)
    o=P(d,grad('#b9b3d2','#746c9a',0,0,1,1),None)+clip(d,b)+P(d,'none',w=5)
    o+=P(f([(-25,-24),(-14,-33),(-4,-25),(-7,-13),(-20,-11)]),INK,None)+P(f([(9,-25),(20,-32),(29,-22),(24,-11),(12,-13)]),INK,None)+P(f([(1,-15),(6,-4),(-3,-4)]),INK,None)+P(f([(-8,9),(-8,1)]),'none',INK,3.6)+P(f([(8,8),(8,0)]),'none',INK,3.6)
    return o
# ---------------- the cave entrance ----------------
EX,EY=283,440                      # middle of the doorway, on the ground
def arch(w,h,y=EY,dx=0): return f'M{EX-w+dx} {y}C{EX-w-5+dx} {y-h*.62:.1f} {EX-w*.55+dx:.1f} {y-h} {EX+dx} {y-h}C{EX+w*.55+dx:.1f} {y-h} {EX+w+5+dx} {y-h*.6:.1f} {EX+w+dx} {y}Z'
def cave():
    d=arch(47,104); o=P(d,'#1a1230',None)+clip(d,P(arch(39,88,EY+3,5),'#2a1c48',None)+P(arch(28,66,EY+5,9),'#3a2760',None))
    # stones around it
    st=''; n=9
    pts=[]
    for i in range(n+1):
        a=math.pi*(1-i/n); pts.append((EX+53*math.cos(a)*(1.02 if abs(math.cos(a))>.6 else .96),EY-14-96*math.sin(a)**.8))
    for i in range(n):
        (x1,y1),(x2,y2)=pts[i],pts[i+1]; mx,my=(x1+x2)/2,(y1+y2)/2; vx,vy=mx-EX,my-(EY-34); l=math.hypot(vx,vy); vx/=l; vy/=l; t=17 if i%2 else 22
        if i in (0,n-1): st+=rock([(x1-9 if i==0 else x2-13,EY+6),(x1-13 if i==0 else x2-12,my-2),(mx-3,my-16),(x1+15 if i==0 else x2+11,my-4),(x1+13 if i==0 else x2+13,EY+7)],seed=i)
        else: st+=rock([(x1-vx*7,y1-vy*7),(x1+vx*t,y1+vy*t),(mx+vx*(t+5),my+vy*(t+5)),(x2+vx*t,y2+vy*t),(x2-vx*7,y2-vy*7)],seed=i,light=mix(ROCK[0],'#ffffff',.12))
    return o,st
def light():
    """What shines out of the cave: faint purple with green at the bottom."""
    d=arch(47,104)
    return glow(EX,EY-44,118,'#a45aff',.5)+clip(d,P(d,grad('#7a3ad0','#4ade8a',0,0,.2,1),None)+P(arch(39,88,EY+3,5),grad('#9a55f0','#7cf0a0',0,0,.1,1),None)+P(arch(28,66,EY+5,9),grad('#c892ff','#d2ffc4'),None))+f'<ellipse cx="{EX}" cy="{EY+10}" rx="74" ry="15" fill="{rgrad("#8dffb0","#8dffb0",.75,0)}"/>'
# ---------------- chains ----------------
RUST=('#d08a52','#7a4236')
def chain(p,q,sag=0,L=16):
    n=max(3,round(math.hypot(q[0]-p[0],q[1]-p[1])/(L*.78))); f=lambda t:(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t+sag*4*t*(1-t)); flat=links=''
    for i in range(n):
        t=(i+.5)/n; x,y=f(t); a,b=f(t-.01),f(t+.01); g=math.degrees(math.atan2(b[1]-a[1],b[0]-a[0])); tr=f'transform="translate({x:.1f} {y:.1f}) rotate({g:.1f})"'
        if i%2: flat+=f'<g {tr}>'+P(f'M{-L*.52:.1f} 0H{L*.52:.1f}','none',INK,11)+P(f'M{-L*.52:.1f} 0H{L*.52:.1f}','none',RUST[1],5)+'</g>'
        else: links+=f'<g {tr}>'+P(ell(0,0,L*.58,L*.4),'none',INK,12.5)+P(ell(0,0,L*.58,L*.4),'none',RUST[0],6)+P(f'M{-L*.36:.1f} {-L*.36:.1f}Q0 {-L*.52:.1f} {L*.3:.1f} {-L*.38:.1f}','none','#f0bd86',2.6)+'</g>'
    return flat+links
def padlock(x,y,s=1):
    q=lambda d:re.sub(r'(-?[\d.]+) (-?[\d.]+)',lambda m:'%.1f %.1f'%(x+float(m[1])*s,y+float(m[2])*s),d)
    sh=q('M-13 -8L-13 -22C-13 -40 13 -40 13 -22L13 -8'); o=f'<g id="ci-shackle">{P(sh,"none",INK,17*s)}{P(sh,"none","#a39ab4",8*s)}{P(q("M-15 -16C-15 -33 -4 -35 0 -35"),"none","#e4def0",3*s)}</g>'
    b=lambda dx,dy:q(f'M{-23+dx} {-10+dy}L{23+dx} {-10+dy}L{25+dx} {20+dy}Q{25+dx} {27+dy} {17+dx} {27+dy}L{-17+dx} {27+dy}Q{-25+dx} {27+dy} {-25+dx} {20+dy}Z')
    return o+P(b(6,-4),'#5a3034',w=5)+P(b(0,0),grad('#e0a062','#96573a',0,0,1,1),None)+clip(b(0,0),P(q('M8 -20L40 -20L40 40L14 40Z'),'#7a4236',None,extra='fill-opacity=".55"')+P(q('M-19 -5L17 -5'),'none','#f6cf94',4*s)+P(q('M-20 16L-12 21M9 0L15 5'),'none','#7a4236',3*s))+P(b(0,0),'none',w=5)+P(q('M-5.500 5C-5.500 -2.500 5.500 -2.500 5.500 5C5.500 8 4 9.500 3 10.500L4.500 19L-4.500 19L-3 10.500C-4 9.500 -5.500 8 -5.500 5Z'),INK,None)
# ---------------- put together ----------------
VIOLET=('#d79bff','#7a3fc4'); GREEN=('#9dffb0','#2fa87a')
SHROOMS=((208,452,.72,GREEN),(229,459,.5,VIOLET),(362,466,.74,VIOLET),(384,462,.5,GREEN),(176,468,.5,VIOLET),(411,418,.5,GREEN))
def island():
    dark,stones=cave(); o=platform(CX,CY,RX,RY,132,21,8)
    o+=clip(ell(CX,CY,RX+6,RY+4),shadow([(150,430),(250,446),(400,452),(452,424),(420,392),(200,392)],.5))
    o+=tree(132,408,.86)+tree(414,404,.8,-1)
    o+=rock([(176,412),(170,330),(196,272),(226,236),(262,216),(300,228),(330,262),(352,300),(368,412)],.24,seed=1)
    o+=rock([(148,424),(144,372),(166,334),(200,322),(228,346),(236,428)],.34,seed=2)+rock([(322,428),(326,344),(352,312),(386,328),(404,372),(408,424)],.34,seed=3)
    o+=rock([(226,372),(222,322),(248,290),(288,276),(326,292),(344,330),(342,376)],.3,seed=4)
    o+=dark+'<!--lit-->'+stones
    o+=P(smooth([(236,342),(250,326),(270,316),(292,315),(314,322),(330,338),(318,340),(306,334),(290,336),(272,333),(256,341)],True),grad(*SNOW),w=4.5)
    o+=skull(389,436,.74)+skull(322,466,.5)
    o+=signpost(84,458,'CHESTS',21)
    o+=''.join(shroom(x,y,s,c,0) for x,y,s,c in SHROOMS)
    return o
def signpost(x,y,txt,h):
    """Old and crooked, with a crack and a missing corner of paint."""
    c=Cam(x,y); W=wordw(txt,h)+24; o=c.box(W*.14,0,0,12,52,12,*WOOD,sw=5)+c.box(W*.76,0,0,12,52,12,*WOOD,sw=5)+sign(c,txt,W/2,30,0,h,12,6,-5)
    return o+P(smooth([c.p(W*.03,-5,0),c.p(W*.18,8,0),c.p(W*.4,-2,0),c.p(W*.2,-9,0)],True),grad(*SNOW),w=4)+P(smooth([c.p(W*.64,-5,0),c.p(W*.8,8,0),c.p(W,-2,0),c.p(W*.8,-9,0)],True),grad(*SNOW),w=4)
def main():
    lit=light(); shine=''.join(shroom(x,y,s,c,1) for x,y,s,c in SHROOMS)
    body=island().replace('<!--lit-->',f'<g id="ci-lit" class="ci-light">{lit}</g>')
    chains=''.join(f'<g class="ci-chain">{c}</g>' for c in (chain((217,346),(350,438),7),chain((350,340),(222,436),7),chain((212,392),(356,388),12)))
    back,deck,front=bridge(A,B,20)
    hinge=(A[0]+31,A[1]-11)
    parts=(f'<g id="ci-island"><g id="ci-body">{body}</g><g class="ci-light" id="ci-shine">{shine}</g><g id="ci-chains">{chains}<g id="ci-padlock">{padlock(284,398,.92)}</g></g></g>'
           f'<g id="ci-bridge">{back}<g id="ci-deck" data-hinge="{hinge[0]:.0f},{hinge[1]:.0f}">{deck}</g>{front}</g>')
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" stroke-linejoin="round" stroke-linecap="round">\n<title>Chest Island</title>\n{defs()}\n{parts}\n</svg>\n'
    out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/assets/chests/island.svg')
    open(out,'w').write(svg); print(os.path.normpath(out),len(svg)//1024,'KB')
if __name__=='__main__': main()
