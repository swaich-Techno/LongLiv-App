"""Verify installed Android callback routing without real credentials."""
import subprocess
import time
from xml.etree import ElementTree as ET

HOST = 'longliv-assist-v12.vercel.app'
PACKAGES = {panel: f'in.longliv.v1.{panel}.stage12' for panel in ('assist', 'management')}
MISSING_FLOW = 'Start Google sign-in in this app before opening a return link'


def shell(*args):
    return subprocess.check_output(['adb', 'shell', *args], text=True, timeout=30)


def activity_options(url):
    return ('-a', 'android.intent.action.VIEW', '-c', 'android.intent.category.BROWSABLE', '-d', url)


def assert_opened(panel, url):
    package = PACKAGES[panel]
    opened = shell('am', 'start', '-W', *activity_options(url))
    assert f'{package}/in.longliv.v1.MainActivity' in opened, opened
    for _ in range(5):
        shell('uiautomator', 'dump', '/sdcard/longliv-links.xml')
        nodes = ET.fromstring(shell('cat', '/sdcard/longliv-links.xml')).iter('node')
        if any(MISSING_FLOW in node.get('text', '') for node in nodes):
            return
        time.sleep(1)
    raise AssertionError(f'{panel}: callback did not reach the native sign-in guard')


for package in PACKAGES.values():
    shell('pm', 'verify-app-links', '--re-verify', package)

for _ in range(9):
    domain_state = {panel: shell('pm', 'get-app-links', package)
                    for panel, package in PACKAGES.items()}
    if all(f'{HOST}: verified' in state for state in domain_state.values()):
        break
    time.sleep(5)

for panel, package in PACKAGES.items():
    https_url = f'https://{HOST}/auth/android/{panel}?error=access_denied'
    custom_url = f'{package}://oauth/return?handoff=' + 'A' * 96
    other = next(app for app in PACKAGES.values() if app != package)

    for url in (https_url, custom_url):
        activities = shell('cmd', 'package', 'query-activities', '--brief', *activity_options(url))
        assert package in activities and other not in activities, activities

    shell('am', 'force-stop', package)
    assert_opened(panel, custom_url)
    assert_opened(panel, custom_url)
    if f'{HOST}: verified' in domain_state[panel]:
        assert_opened(panel, https_url)
        print(f'PASS {panel}: OS verified live domain and dispatched its HTTPS callback')
    else:
        status = next((line.strip() for line in domain_state[panel].splitlines() if HOST in line), '')
        print(f'SKIP {panel}: OS domain verification did not complete on emulator ({status})')
    print(f'PASS {panel}: only the intended installed LongLiv app matched both routes and handled the fallback cold and warm')
