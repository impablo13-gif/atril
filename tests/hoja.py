import sys
from PIL import Image
out,w,cols,*f=sys.argv[1:];w=int(w);cols=int(cols);im=[Image.open(x).convert('RGB') for x in f];im=[i.resize((w,i.height*w//i.width)) for i in im];h=max(i.height for i in im)
s=Image.new('RGB',(cols*(w+8),-(-len(im)//cols)*(h+8)),'#888')
for k,i in enumerate(im): s.paste(i,(k%cols*(w+8),k//cols*(h+8)))
s.save(out)
