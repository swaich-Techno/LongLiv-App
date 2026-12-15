"""Smoke-test independent native entry screens. Never load account credentials."""
import subprocess
import time
from xml.etree import ElementTree as ET

def adb(*args):
    return subprocess.check_output(['adb',*args],timeout=30)

def check(package, labels):
    assert package.encode() in adb('shell','pm','list','packages',package)
    adb('shell','am','start','-W','-n',package+'/in.longliv.v1.MainActivity')
    for _ in range(10):
        try:
            adb('shell','uiautomator','dump','/sdcard/longliv-smoke.xml')
            nodes=ET.fromstring(adb('exec-out','cat','/sdcard/longliv-smoke.xml')).iter('node')
            content=' '.join(node.get('text','')+' '+node.get('content-desc','') for node in nodes)
            if all(label in content for label in labels):
                print('PASS installed and native screen verified',package,flush=True)
                return
        except subprocess.CalledProcessError:
            pass
        time.sleep(2)
    raise SystemExit('Expected public or protected sign-in screen did not appear')

check('in.longliv.v1.assist.stage111',['Care. Comfort. Convenience.','Find a service'])
check('in.longliv.v1.management.stage111',['LL Management','Authenticator code'])
