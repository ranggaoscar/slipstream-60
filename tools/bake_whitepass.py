"""Bake the original Whitepass landscape and deck once. No online textures or stock imagery.
Requires numpy and Pillow (development only). World distances below are fictional kilometres.
"""
from pathlib import Path
from math import pi
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT=Path(__file__).resolve().parents[1]/'public/whitepass'; OUT.mkdir(exist_ok=True)
rng=np.random.default_rng(6027); table=rng.uniform(-1,1,(512,512)).astype('f'); clip=lambda x:np.clip(x,0.,1.)
def noise(x,z):
    ix=np.floor(x).astype('i');iz=np.floor(z).astype('i');a=x-ix;b=z-iz;a=a*a*(3-2*a);b=b*b*(3-2*b)
    return (table[iz%512,ix%512]*(1-a)+table[iz%512,(ix+1)%512]*a)*(1-b)+(table[(iz+1)%512,ix%512]*(1-a)+table[(iz+1)%512,(ix+1)%512]*a)*b
def fb(x,z):return noise(x,z)*.54+noise(2.09*x+11,2.07*z-39)*.26+noise(4.17*x-25,4.23*z)*.135+noise(8.51*x,8.36*z+7)*.065
def mix(a,b,t):return a+(b-a)*t[...,None]
# Each massif has a broken crest and its own orientation. Accumulating ridges adds drainage gullies.
peaks=[(-3.3,-4.2,3.72,.57,.91,.55),(3.9,-4.1,3.85,.76,1.19,-.52),(-.9,-8.1,3.27,.68,.92,-.7),(1.7,-11.5,3.80,.51,.87,.7),(-6.1,1.2,3.51,.55,.96,.3),(2.8,5.6,3.46,.65,.80,.8),(-2.3,7.1,3.32,.65,.83,-.76),(7.2,2.2,3.18,.77,.83,.45),(-8,-9,3.45,.63,.76,.2),(-5.7,-13,3.91,.46,.75,-1.1),(9.8,-8.5,3.88,.56,.77,.9),(7,8.5,3.53,.56,.67,.4),(-10,6,3.76,.65,.9,.3)]
def height(x,z):
    xx=x+.34*noise(x*.68+6,z*.68)+.10*noise(x*1.87,z*1.87);zz=z+.38*noise(x*.6-5,z*.6+4)
    crest=np.zeros_like(xx)+.69
    for px,pz,h,k,l,ang in peaks:
        dx=xx-px;dz=zz-pz;u=dx*np.cos(ang)+dz*np.sin(ang);v=-dx*np.sin(ang)+dz*np.cos(ang)
        crest=np.maximum(crest,h-np.sqrt((u*k)**2+(v*l)**2))
    rid=abs(noise(xx*2.12+.6*noise(xx,zz),zz*2.12))-0.34
    return -2.14+crest + .41*fb(xx*1.19,zz*1.19)+.26*rid+.13*abs(noise(xx*5.3+2,zz*5.3))+.072*noise(xx*11,zz*11)+.026*noise(xx*25,zz*25)

def panorama():
    W,H=3584,1792
    a=((np.arange(W)+.5)/W-.5)*2*pi;el=(.5-(np.arange(H)+.5)/H)*pi
    lx,ly,lz=-.68,.43,-.59
    L=np.array([lx,ly,lz]);L/=np.linalg.norm(L);lx,ly,lz=L
    radii=np.geomspace(.16,24,900).astype('f'); pix=np.zeros((H,W,3),'uint8')
    for start in range(0,W,112):
        a0=a[start:start+112];tx=np.cos(a0).astype('f');tz=np.sin(a0).astype('f'); cs=np.cos(el)[:,None]; sy=np.sin(el)[:,None];sx=cs*tx;sz=cs*tz
        above=clip(np.broadcast_to(sy,sx.shape));col=mix(np.array([197.,210.,213.]),np.array([48.,91.,127.]),above**.54)
        sun=np.maximum(0,sx*lx+sy*ly+sz*lz);warm=(sun**13)*.36;col=mix(col,np.array([255.,223.,178.]),warm)
        # Wind-sheared high cloud decks in sky direction, with warm illumination along the lower edge.
        plane=1/np.maximum(.055,sy+.065);cx=sx*plane;cz=sz*plane
        wisps=clip((fb(cx*1.0+9,cz*2.1+41)+.18)*1.45)*clip(above*9)*.57
        col=mix(col,np.array([230.,229.,219.]),wisps);col+=((sun**260)*32+(sun**4000)*130)[...,None]*np.array([1,.87,.65]);
        xx=radii[:,None]*tx;zz=radii[:,None]*tz;sl=height(xx,zz)/radii[:,None];env=np.maximum.accumulate(sl,axis=0)
        slopes=np.tan(el);i=np.stack([np.searchsorted(env[:,k],slopes) for k in range(len(a0))],axis=1);mask=i<len(radii);i=np.clip(i,1,len(radii)-1);k=np.arange(len(a0))[None,:]
        blend=clip((slopes[:,None]-sl[i-1,k])/(sl[i,k]-sl[i-1,k]+1e-9));r=radii[i-1]+(radii[i]-radii[i-1])*blend
        # Only shade occupied pixels; don't shade invisible terrain through the sky.
        rr,cc=np.where(mask);d=r[rr,cc];x=d*tx[cc];z=d*tz[cc];y=height(x,z);eps=.0035+.0007*d
        gx=(height(x+eps,z)-height(x-eps,z))/(2*eps);gz=(height(x,z+eps)-height(x,z-eps))/(2*eps);inv=1/np.sqrt(1+gx*gx+gz*gz)
        ndotl=np.maximum(0,(-gx*lx+ly-gz*lz)*inv);shadow=np.ones_like(x)
        for step in [.04,.12,.27,.65,1.3]:shadow=np.minimum(shadow,1-clip((height(x+lx*step,z+lz*step)-y-ly*step)/(.012+.065*step))*.89)
        fine=fb(x*44+5,z*44-2);grain=noise(x*185,z*185);strata=noise(x*12+y*52+1,z*14+y*65);coarse=fb(x*4,z*4+17)
        snow=clip((y+.45+(inv-.69)*2.5+.43*coarse+.20*fine)*2.7)*clip((inv-.33+.12*coarse+.07*fine)*3.5)
        rock=mix(np.array([74.,80.,85.]),np.array([128.,121.,108.]),clip(.52+.58*coarse+.20*strata));rock+=(fine*19+grain*5+strata*7)[:,None]
        powder=mix(np.array([190.,205.,214.]),np.array([230.,234.,230.]),clip(.58+fine*.68));base=mix(rock,powder,snow)
        sunlit=(ndotl*shadow)[:,None];shade=np.array([.57,.66,.77])+sunlit*np.array([.66,.55,.42]);final=base*shade
        haze=clip(1-np.exp(-d*.047));mist=clip((-.12-y+.65*fb(x*1.45+17,z*1.45))*.63)*.67
        final=mix(final,np.array([171.,192.,204.]),haze);final=mix(final,np.array([198.,208.,211.]),mist)
        col[rr,cc]=final;pix[:,start:start+len(a0)]=np.clip(col,0,255).astype('uint8')
    Image.fromarray(pix).save(OUT/'alpine-light.jpg',quality=91,optimize=True,subsampling=0)

def deck():
    n=1024; y,x=np.mgrid[0:n,0:n];f=fb(x/76,y/180);s=noise(x/4,y/120);g=rng.normal(0,1,(n,n))
    plate=64+f*12+s*5+g*2.7;im=Image.fromarray(np.clip(plate[...,None]+[0,6,9],0,255).astype('uint8'));d=ImageDraw.Draw(im)
    for yy in [0,509]:
        d.line((0,yy,n,yy),fill=(27,35,38),width=3);d.line((0,yy+4,n,yy+4),fill=(87,95,95),width=1)
    for xx in [36,63,347,677,961,988]:
        d.line((xx,0,xx,n),fill=(32,41,43),width=2)
    for xx in [19,1003]:
        d.rectangle((xx-2,0,xx+2,n),fill=(176,173,146));
        for yy in range(0,1024,64):d.rectangle((xx+(-12 if xx<200 else 4),yy,xx+(-4 if xx<200 else 12),yy+3),fill=(180,147,95))
    for xx in [358,666]:
        for yy in [95,619]:d.rectangle((xx-2,yy,xx+2,yy+132),fill=(159,173,171))
    for xx in [48,331,690,974]:
        for yy in [16,490,528,1007]:
            d.ellipse((xx-2,yy-2,xx+3,yy+3),fill=(25,32,36));d.arc((xx-2,yy-2,xx+3,yy+3),155,300,fill=(129,135,133),width=1)
    for xx in [104,919]:
        for yy in range(226,383,24):d.polygon([(xx,yy),(xx+10,yy+10),(xx+10,yy+14),(xx,yy+4)],fill=(130,126,102))
    im.save(OUT/'service-deck.jpg',quality=91,optimize=True)
    rough=np.clip(170+f*40+s*28+g*4,0,255).astype('uint8');Image.fromarray(rough).save(OUT/'deck-rough.jpg',quality=84)
if __name__=='__main__':
    panorama();deck();print('Baked original alpine light and service deck to',OUT)
