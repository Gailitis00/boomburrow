"""Helpers of the 2.5D main menu (camera, gradients, boxes, letters, signs), the same as the ones the other islands were drawn with."""
import math, random, re
# ---- style master (swap these to match another building) ----
AX=(1.0,-0.012)      # screen direction of the building's width  (front face runs right and slightly down)
AZ=(0.56,-0.205)     # screen direction of depth                 (goes right and up, away from the viewer)
INK='#2a1a2e'; W_OUT=5.5; W_IN=3.2
SNOW=('#ffffff','#cfe2fb'); SNOW_S=('#a9c4ee','#7d9bd6')
# ---- gradients, filters ----
_defs={}
def grad(a,b,x1=0,y1=0,x2=0,y2=1,oa=1,ob=1):
    k=(a,b,x1,y1,x2,y2,oa,ob)
    if k not in _defs:
        i=f'ci-g{len(_defs)}'; _defs[k]=(i,f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{a}" stop-opacity="{oa}"/><stop offset="1" stop-color="{b}" stop-opacity="{ob}"/></linearGradient>')
    return f'url(#{_defs[k][0]})'
def rgrad(a,b,oa=1,ob=0,mid=None):
    k=('r',a,b,oa,ob,mid)
    if k not in _defs:
        i=f'ci-g{len(_defs)}'; m=f'<stop offset="{mid[0]}" stop-color="{mid[1]}" stop-opacity="{mid[2]}"/>' if mid else ''
        _defs[k]=(i,f'<radialGradient id="{i}"><stop offset="0" stop-color="{a}" stop-opacity="{oa}"/>{m}<stop offset="1" stop-color="{b}" stop-opacity="{ob}"/></radialGradient>')
    return f'url(#{_defs[k][0]})'
_clips=[]
def clip(d,body):
    i=f'ci-c{len(_clips)}'; _clips.append(f'<clipPath id="{i}"><path d="{d}"/></clipPath>'); return f'<g clip-path="url(#{i})">{body}</g>'
def defs():
    return '<defs>'+'<filter id="ci-soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="9"/></filter><filter id="ci-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16"/></filter>'+''.join(v[1] for v in _defs.values())+''.join(_clips)+'</defs>'
def mix(a,b,t):
    f=lambda c:[int(c[i:i+2],16) for i in (1,3,5)]; A,B=f(a),f(b); return '#'+''.join(f'{round(x+(y-x)*t):02x}' for x,y in zip(A,B))
def P(d,fill='none',s=INK,w=W_IN,extra=''):
    st=f' stroke="{s}" stroke-width="{w}"' if s else ''
    return f'<path d="{d}" fill="{fill}"{st}{" "+extra if extra else ""}/>'
def poly(pts,close=True): return 'M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in pts)+('Z' if close else '')
def smooth(pts,close=False,k=.18):
    n=len(pts); g=(lambda i:pts[i%n]) if close else (lambda i:pts[max(0,min(n-1,i))])
    d=f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for i in range(n if close else n-1):
        a,b,c,e=g(i-1),g(i),g(i+1),g(i+2)
        d+=f'C{b[0]+(c[0]-a[0])*k:.1f} {b[1]+(c[1]-a[1])*k:.1f} {c[0]-(e[0]-b[0])*k:.1f} {c[1]-(e[1]-b[1])*k:.1f} {c[0]:.1f} {c[1]:.1f}'
    return d+('Z' if close else '')
def ell(x,y,rx,ry): return f'M{x-rx:.1f} {y:.1f}A{rx:.1f} {ry:.1f} 0 1 1 {x+rx:.1f} {y:.1f}A{rx:.1f} {ry:.1f} 0 1 1 {x-rx:.1f} {y:.1f}Z'
def shadow(pts,o=.38): return f'<path d="{smooth(pts,True)}" fill="#24346e" fill-opacity="{o}" filter="url(#ci-soft)"/>'
class Cam:
    """World x = width, y = up, z = depth. (0,0,0) is the front-left ground corner."""
    def __init__(s,ox,oy,k=1): s.o=(ox,oy); s.k=k
    def p(s,x,y,z): return (s.o[0]+s.k*(x*AX[0]+z*AZ[0]), s.o[1]+s.k*(x*AX[1]+z*AZ[1]-y))
    def quad(s,*pts): return poly([s.p(*q) for q in pts])
    def on(s,plane,d,off=0):
        """Draw a flat path on a face. plane 'f': (u,v)->(u,v,off)  's': (u,v)->(off,v,u)  't': (u,v)->(u,off,v)."""
        f={'f':lambda u,v:s.p(u,v,off),'s':lambda u,v:s.p(off,v,u),'t':lambda u,v:s.p(u,off,v)}[plane]
        return re.sub(r'(-?[\d.]+)[ ,](-?[\d.]+)',lambda m:'%.1f %.1f'%f(float(m[1]),float(m[2])),d)
    def box(s,x,y,z,w,h,d,front,side,top,sw=W_OUT):
        """front, side, top are (light, dark) colour pairs."""
        X,Y,Z=x+w,y+h,z+d
        return (P(s.quad((x,Y,z),(X,Y,z),(X,Y,Z),(x,Y,Z)),grad(*top,0,0,1,1),w=sw)+P(s.quad((X,y,z),(X,y,Z),(X,Y,Z),(X,Y,z)),grad(*side),w=sw)+P(s.quad((x,y,z),(X,y,z),(X,Y,z),(x,Y,z)),grad(*front,0,0,.6,1),w=sw))
def scal(p,q,n,h):
    """Scalloped snow edge from p to q (h = how far each drip hangs down). Continues an open path."""
    o=''
    for i in range(n):
        t=(i+1)/n; x,y=p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t; m=(i+.5)/n; o+=f'Q{p[0]+(q[0]-p[0])*m:.1f} {p[1]+(q[1]-p[1])*m+h*2:.1f} {x:.1f} {y:.1f}'
    return o
def pine(x,y,s,seed=0,dim=0):
    """Smooth three-tier pine with a snowy top on each tier, like the ones beside the shop. About 200*s tall."""
    f=lambda c:mix(c,'#22325f',dim); ink=mix(INK,'#22325f',dim*.6); o=''; q=lambda a,b:(x+a*s,y+b*s); w=max(2.4,5.2*s**.5)
    o+=P(poly([q(-9,-30),q(9,-30),q(11,2),q(-11,2)]),grad(f('#9a5c3c'),f('#5a3038'),0,0,1,0),ink,w)
    for b0,h,W,v in ((-20,84,62,.34),(-72,84,50,.34),(-118,88,36,.62)):
        t=b0-h; e=lambda u,v:q(W*u*v,t+h*v); d='M%.1f %.1f'%q(0,t)+'Q%.1f %.1f %.1f %.1f'%(*q(-W*.38,b0-h*.42),*q(-W,b0))+'Q%.1f %.1f %.1f %.1f'%(*q(0,b0+15),*q(W,b0))+'Q%.1f %.1f %.1f %.1fZ'%(*q(W*.38,b0-h*.42),*q(0,t))
        L,Rr=q(-W*1.1,t+h*v),q(W*1.1,t+h*v)
        o+=P(d,grad(f('#46a07e'),f('#286558'),0,0,1,1),None)+clip(d,P('M%.1f %.1fL%.1f %.1f'%(*q(-W*1.1,t-10),*L)+scal(L,Rr,5,6*s)+'L%.1f %.1fZ'%q(W*1.1,t-10),grad(f('#ffffff'),f('#c9d6f0')),ink,w*.75))+P(d,'none',ink,w)
    return f'<g class="pine">{o}</g>'
# ---- round things ----
def ring(c,x,y,z,r,n=40): return [c.p(x+r*math.cos(2*math.pi*i/n),y,z+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def _split(pts):
    n=len(pts); l=min(range(n),key=lambda i:pts[i][0]); r=max(range(n),key=lambda i:pts[i][0])
    a=[pts[(l+i)%n] for i in range((r-l)%n+1)]; b=[pts[(l-i)%n] for i in range((l-r)%n+1)]
    return (a,b) if sum(p[1] for p in a)/len(a)>sum(p[1] for p in b)/len(b) else (b,a)   # (front arc, back arc), left to right
def cyl(c,x,z,r0,r1,y0,y1,light,dark,sw=W_OUT,body='',top=None):
    """Upright round tower or drum. Light left, hard dark band right."""
    f0,_=_split(ring(c,x,y0,z,r0)); f1,b1=_split(ring(c,x,y1,z,r1)); d=poly(f0+f1[::-1]); k=c.k
    m=int(len(f0)*.62); j=int(len(f1)*.62); h=int(len(f0)*.12); q=int(len(f0)*.24)
    o=P(d,grad(light,mix(light,dark,.55),0,0,1,0),None)+clip(d,P(poly(f0[m:]+[(f0[-1][0]+20,f0[-1][1]+30),(f1[-1][0]+20,f1[-1][1])]+f1[j:][::-1]),dark,None,extra='fill-opacity=".75"')+P(poly(f0[h:q]+f1[h:q][::-1]),mix(light,'#ffffff',.5),None,extra='fill-opacity=".6"')+body)
    o+=P(d,'none',w=sw)
    if top: o+=P(poly(f1+b1[::-1][1:-1]),grad(*top,0,0,1,1),w=sw)
    return o
def cone(c,x,z,r,y,h,light,dark,snow=True,sw=W_OUT):
    f,_=_split(ring(c,x,y,z,r)); t=c.p(x,y+h,z); d='M%.1f %.1f'%t+'Q%.1f %.1f %.1f %.1f'%((t[0]+f[0][0])/2+r*.13*c.k,(t[1]+f[0][1])/2+r*.1*c.k,*f[0])+''.join('L%.1f %.1f'%p for p in f[1:])+'Q%.1f %.1f %.1f %.1fZ'%((t[0]+f[-1][0])/2-r*.13*c.k,(t[1]+f[-1][1])/2+r*.1*c.k,*t)
    g=lambda u,v:(f[0][0]+(f[-1][0]-f[0][0])*u,t[1]+(max(p[1] for p in f)-t[1])*v); m=int(len(f)*.6)
    b=P(poly([t]+f[m:]+[(f[-1][0]+30,t[1])]),dark,None,extra='fill-opacity=".8"')
    for v in (.52,.76): b+=P(smooth([g(-.05,v-.06),g(.28,v+.04),g(.5,v+.055),g(.72,v+.04),g(1.05,v-.06)]),'none',INK,3,'stroke-opacity=".55"')
    if snow: b+=P(smooth([g(.2,-.1),g(.8,-.1),g(.72,.36),g(.62,.3),g(.55,.46),g(.44,.36),g(.36,.52),g(.26,.4)],True),grad(*SNOW,0,0,1,1),w=3.5)
    return P(d,grad(light,mix(light,dark,.6),0,0,1,1),None)+clip(d,b)+P(d,'none',w=sw)
# ---- chunky hand-drawn letters, no font needed. Grid: 0..10 wide, 0..14 tall ----
GL={'A':['M0 0L5 14L10 0','M2.6 4.5L7.4 4.5'],'R':['M0 0L0 14L6 14Q10 13.500 10 10Q10 6.500 6 6L0 6','M5 6L10 0'],'E':['M9 14L0 14L0 0L9 0','M0 7L7 7'],'N':['M0 0L0 14L10 0L10 14'],
'S':['M9.500 12Q5 15.500 1.500 13Q-1 9 4.500 7.500Q11 6 9 2Q5.500 -1.500 0 1.500'],'H':['M0 0L0 14','M10 0L10 14','M0 7L10 7'],'O':['M5 14Q0 14 0 7Q0 0 5 0Q10 0 10 7Q10 14 5 14Z'],'P':['M0 0L0 14L6 14Q10 13.500 10 10Q10 6 6 6L0 6'],'M':['M0 0L0 14L5.500 6L11 14L11 0'],
'1':['M1.500 10.500L5 14L5 0'],'2':['M0.500 11Q2 14.500 6 14Q10 13 9 9L0 0L9.500 0'],'5':['M9 14L1 14L0.500 8Q6 10.500 9 6.500Q10 1 5 0Q2 0 0 1.500'],'0':['M5 14Q0 14 0 7Q0 0 5 0Q10 0 10 7Q10 14 5 14Z'],'3':['M0.500 13.500Q9 16 9 11Q9 7.500 4 7.500Q10 7.500 9.500 3Q8 -2 0 1'],'4':['M7 0L7 14L0 4L10 4'],'C':['M9.500 11.500Q7.500 14 5 14Q0 14 0 7Q0 0 5 0Q7.500 0 9.500 2.500'],'T':['M5 0L5 14','M0 14L10 14'],' ':[]}
def word(txt,x,y,h,put,w=7,fill=None,ink=INK,gap=5.5):
    """put(d) maps a path in word units (y up) to the screen."""
    k=h/14; a=[]; cx=x
    for ch in txt:
        for g in GL[ch]: a.append(put(re.sub(r'(-?[\d.]+) (-?[\d.]+)',lambda m:'%.2f %.2f'%(cx+float(m[1])*k,y+float(m[2])*k),g)))
        cx+=((11 if ch=='M' else 10)+gap)*k
    d=''.join(a); return P(d,'none',ink,w+7)+P(d,'none',fill or grad('#fff09a','#f0a02c'),w)
def wordw(txt,h,gap=5.5): return sum((11 if c=='M' else 10)+gap for c in txt)*h/14-gap*h/14
WOOD=(('#c98a52','#96573a'),('#7a4236','#552c34'),('#e3ad72','#b87a4c'))
def sign(c,txt,cx,y,z,h=30,pad=20,w=8,tilt=-3,cap=True):
    """Thick wooden board with a snow cap, facing front, centred at cx, bottom at y."""
    W=wordw(txt,h)+2*pad; H=h+2*pad*.72; x=cx-W/2
    o=c.box(x,y,z-12,W,H,14,*WOOD)
    f=lambda d:c.on('f',d,z-12)
    o+=P(f(f'M{x+6} {y+H*.5}L{x+W*.2} {y+H*.52}M{x+W*.82} {y+H*.36}L{x+W-6} {y+H*.36}'),'none','#7a4236',3.5)
    o+=word(txt,x+pad,y+pad*.72,h,f,w)
    for u,v in ((9,9),(W-9,9),(9,H-14),(W-9,H-14)):
        a,b=c.p(x+u,y+v,z-12); o+=P(ell(a,b,3.6,3.6),'#e0a040',w=2.6)
    s=[(x-7,y+H-3),(x+W*.05,y+H-9),(x+W*.14,y+H-2),(x+W*.38,y+H-1),(x+W*.5,y+H-6),(x+W*.64,y+H-1),(x+W*.88,y+H-2),(x+W*.96,y+H-11),(x+W+7,y+H-3),(x+W+4,y+H+13),(x+W*.7,y+H+19),(x+W*.3,y+H+17),(x-3,y+H+13)]
    if cap: o+=P(smooth([c.p(a,b,z-12) for a,b in s],True),grad(*SNOW),w=4.5)
    X,Y=c.p(cx,y+H/2,z)
    return f'<g transform="rotate({tilt} {X:.0f} {Y:.0f})">{o}</g>'
