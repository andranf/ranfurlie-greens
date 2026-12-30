"""Three test photos: with GPS, date only, nothing."""
import os; from PIL import Image; from PIL.TiffImagePlugin import IFDRational as R
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'cache','ph'); os.makedirs(p,exist_ok=True)
def mk(n,date=None,gps=None):
    im=Image.new('RGB',(640,480),(120,130,70)); ex=Image.Exif()
    if date: ex[0x110]='iPhone test'; ex.get_ifd(0x8769)[0x9003]=date
    if gps:
        def d(v): v=abs(v); a=int(v); m=int((v-a)*60); return (R(a,1),R(m,1),R(round(((v-a)*60-m)*60*10000),10000))
        g=ex.get_ifd(0x8825); g[1]='S' if gps[0]<0 else 'N'; g[2]=d(gps[0]); g[3]='E' if gps[1]>0 else 'W'; g[4]=d(gps[1])
    im.save(os.path.join(p,n),exif=ex) if (date or gps) else im.save(os.path.join(p,n))
mk('gps.jpg','2026:02:14 15:42:10',(-38.120312,145.244111)); mk('nogps.jpg','2016:02:08 09:10:00'); mk('bare.jpg')
