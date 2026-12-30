"""Long weather record for one place, so a flare-up can be compared with the same dates in other years.
python3 history.py <id> <lat> <lon> [first year]  ->  wx/<id>.json   (ERA5 / ERA5-Land through Open-Meteo, daily)
Safe to stop and re-run: finished years are kept in _build/cache/."""
import sys,os,json,subprocess,time,datetime as dt
here=os.path.dirname(os.path.abspath(__file__)); sid,la,lo=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); y0=int(sys.argv[4]) if len(sys.argv)>4 else 1994
V=[('r','precipitation_sum',10),('e','et0_fao_evapotranspiration',10),('x','temperature_2m_max',10),('n','temperature_2m_min',10),('h','relative_humidity_2m_mean',1),('s','soil_temperature_7_to_28cm_mean',10),('m','soil_moisture_7_to_28cm_mean',1000),('u','shortwave_radiation_sum',10)]
end=dt.date.today()-dt.timedelta(days=7); cache=os.path.join(here,'cache'); os.makedirs(cache,exist_ok=True)
def get(a,b):
    u=f"https://archive-api.open-meteo.com/v1/archive?latitude={la}&longitude={lo}&start_date={a}&end_date={b}&daily={','.join(v[1] for v in V)}&models=era5_seamless&timezone=Australia%2FMelbourne"
    for i in range(60):
        try: d=json.loads(subprocess.run(['curl','-s','-m','60',u],capture_output=True,text=True).stdout)
        except Exception: d={}
        if 'daily' in d: return d['daily']
        time.sleep(1.5)
    raise SystemExit('no answer for '+str(a))
out={k:[] for k,_,_ in V}; first=dt.date(y0,1,1); n=0
for y in range(y0,end.year+1):
    f=os.path.join(cache,f'{sid}-{y}.json'); b=min(dt.date(y,12,31),end)
    if os.path.exists(f) and y<end.year: d=json.load(open(f))
    else: d=get(dt.date(y,1,1),b); json.dump(d,open(f,'w'))
    assert len(d['time'])==(b-dt.date(y,1,1)).days+1
    for k,name,m in V: out[k]+= [None if v is None else round(v*m) for v in d[name]]
    n+=len(d['time']); print(y,len(d['time']),flush=True)
json.dump({'id':sid,'lat':la,'lon':lo,'from':str(first),'to':str(end),'source':'ERA5 / ERA5-Land via Open-Meteo','scale':{k:m for k,_,m in V},'d':out},open(os.path.join(here,'..','wx',sid+'.json'),'w'),separators=(',',':'))
print('done',n)
