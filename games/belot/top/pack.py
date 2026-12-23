# Всички мрежи в един файл: JSON с размерите, после за всяка: глава + int8 тегла + мащаб float32 на всеки 64.
import sys,json,struct,numpy as np,os
B=64; noq='q' not in sys.argv[2:]; names=([] if 'nobid' in sys.argv else ['bid'])+[f'{f}_{k}' for f in('suit','nt','at') for k in('fast','belief')+(() if noq else('q',))]
H=[];body=b''
for n in names:
    d=open(f'/tmp/ext/m/belot_{n}.bin','rb').read(); h={'q':4+32,'fast':24,'belief':24}.get(n.split('_')[-1],4+32); a=np.frombuffer(d[h:],'<f4'); m=len(a); p=np.zeros((m+B-1)//B*B,'f4'); p[:m]=a; p=p.reshape(-1,B); s=np.abs(p).max(1)/127; s[s==0]=1; w=np.clip(np.round(p/s[:,None]),-127,127).astype('i1'); assert np.isfinite(a).all() and abs(a).max()<1e3
    H.append([n,h,m]); body+=d[:h]+s.astype('<f4').tobytes()+w.tobytes()[:m]
j=json.dumps(H).encode(); open(sys.argv[1],'wb').write(struct.pack('<I',len(j))+j+body); print(sys.argv[1],len(body)+len(j)+4)
