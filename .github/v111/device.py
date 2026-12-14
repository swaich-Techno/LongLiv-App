"""No screen capture of signed-in content, no credential logging."""
import re,subprocess,time,xml.etree.ElementTree as ET
from pathlib import Path
import json
def adb(*args):
    p=subprocess.run(['adb',*args],stdin=subprocess.DEVNULL,capture_output=True,timeout=35)
    if p.returncode: raise SystemExit('Device command failed')
    return p.stdout
def screen():
    adb('shell','uiautomator','dump','/sdcard/check.xml')
    return list(ET.fromstring(adb('exec-out','cat','/sdcard/check.xml')).iter('node'))
def find(text,tries=6):
    for _ in range(tries):
        for item in screen():
            if text in (item.get('text'),item.get('content-desc')):return item
        time.sleep(1)
    raise SystemExit('Expected control absent: '+text)
def tap(item):
    x,y,r,b=map(int,re.findall(r'\d+',item.get('bounds')))
    adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
def fill(index,val):
    assert re.fullmatch(r'[a-zA-Z0-9@.-]+',val)
    fields=[n for n in screen() if n.get('class')=='android.widget.EditText']
    if len(fields)<2:raise SystemExit('Missing input controls')
    tap(fields[index]);time.sleep(.6)
    # Send through stdin. Keep credentials out of command line arguments.
    p=subprocess.run(['adb','shell'],input=('input text '+val+'\nexit\n').encode(),capture_output=True,timeout=25)
    if p.returncode:raise SystemExit('Input error')
    time.sleep(.4)
    # Hardware keyboard mode keeps the virtual keyboard closed.
    time.sleep(.6)
packages=['in.longliv.v1.assist.stage111','in.longliv.v1.management.stage111']
labels=['LongLiv Assist','LL Management']
for pkg in packages:
    assert pkg.encode() in adb('shell','pm','list','packages',pkg)
    assert b'MainActivity' in adb('shell','cmd','package','resolve-activity','--brief','-a','android.intent.action.MAIN','-c','android.intent.category.LAUNCHER',pkg)
print('PASS both applications simultaneously installed and launcher activities resolved',flush=True)
test=Path('/dev/shm/ll-device')
data=json.loads(test.read_bytes())
test.unlink()
for index,pkg in enumerate(packages):
    adb('shell','am','start','-W','-n',pkg+'/in.longliv.v1.MainActivity')
    time.sleep(4)
    find(labels[index]);find('Sign in')
    creds=data[['client1','admin'][index]]
    fill(0,creds['email']);fill(1,creds['password'])
    if index:
        if time.time()%30>17:time.sleep(31-time.time()%30)
        fill(2,data['windows'][str(int(time.time()//30))])
    tap(find('Sign in'))
    find('Log out',12); find('Bookings')
    print('PASS authenticated native workspace',labels[index],flush=True)
    adb('shell','input','keyevent','3')
    adb('shell','am','force-stop',pkg)
    adb('shell','am','start','-W','-n',pkg+'/in.longliv.v1.MainActivity')
    find('Log out',12)
    print('PASS Keystore session restore',labels[index],flush=True)
    tap(find('Log out'));find('Sign in',10)
    adb('shell','am','force-stop',pkg)
