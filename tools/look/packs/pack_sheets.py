# Cuts the renders of pack.html into 2 small pictures per pack: open-<k>.webp (the pack without its top strip) and peel-<k>.webp (the strip rolling off, 24 frames, 4 per row)
import json,sys
from PIL import Image
src,dst=sys.argv[1:3];n=24;K=['gold','silver','bronze','free'];PW=540
U=lambda bs:(min(b[0] for b in bs),min(b[1] for b in bs),max(b[2] for b in bs),max(b[3] for b in bs))
im=lambda n:Image.open(f'{src}/{n}.png').convert('RGBA')
B=im('gold-body').getbbox();S0=im('gold-s00').getbbox();P=U([B,S0]);S=U([im(f'gold-s{i:02d}').getbbox() for i in range(n)]);S=(S[0]-4,S[1]-4,S[2]+4,S[3]+4)
f=PW/(P[2]-P[0]);pc=lambda b:[round((b[0]-P[0])/(P[2]-P[0])*100,2),round((b[1]-P[1])/(P[3]-P[1])*100,2),round((b[2]-b[0])/(P[2]-P[0])*100,2),round((b[3]-b[1])/(P[3]-P[1])*100,2)]
w,h=round((S[2]-S[0])*f),round((S[3]-S[1])*f)
for k in K:
    im(k+'-body').crop(P).resize((PW,round((P[3]-P[1])*f)),1).save(f'{dst}/open-{k}.webp',quality=84,method=6)
    o=Image.new('RGBA',(w*4,h*6))
    for i in range(n):o.paste(im(f'{k}-s{i:02d}').crop(S).resize((w,h),1),(i%4*w,i//4*h))
    o.save(f'{dst}/peel-{k}.webp',quality=58,alpha_quality=80,method=6)
s=json.load(open(src+'/seam.json'));print('pack ratio',P[2]-P[0],P[3]-P[1],'strip box % of pack [x,y,w,h]',pc(S),'frame',w,h,'seam %',[[round((x*1240-P[0])/(P[2]-P[0])*100,2),round((y*2000-P[1])/(P[3]-P[1])*100,2)] for x,y in s])
