import ctypes as c,espeakng_loader as loader,json,re,subprocess,pathlib
lib=c.CDLL(str(loader.get_library_path()))
hz=lib.espeak_Initialize(2,0,str(pathlib.Path(loader.get_data_path()).parent).encode(),0)
assert hz>0 and lib.espeak_SetVoiceByName(b'ru')==0
lib.espeak_SetParameter(1,151,0)
@c.CFUNCTYPE(c.c_int,c.c_void_p,c.c_int,c.c_void_p)
def cb(p,n,e):
 if p: raw.extend(c.string_at(p,n*2))
 return 0
lib.espeak_SetSynthCallback(cb)
out={}
pathlib.Path('public/voice').mkdir(exist_ok=True)
for e in json.load(open('content/museums/tv/pack.json'))['exhibits']:
 for level,body in e['text'].items():
  key=e['id']+'-'+level
  raw=bytearray()
  text=e['title']+'. '+body
  marks=[]
  for s in re.findall(r'[^.!?…]+[.!?…]*',text):
   if not s.strip():continue
   marks.append(round(len(raw)/2/hz,3))
   b=s.strip().encode()
   assert lib.espeak_Synth(b,len(b)+1,0,1,0,1,None,None)==0
  assert len(raw)>1000
  subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(hz),'-ac','1','-i','-','-b:a','48k','public/voice/'+key+'.mp3'],input=raw,check=True)
  out[key]=dict(text=text,marks=marks)
json.dump(out,open('src/data/voice.json','w'),ensure_ascii=False)
