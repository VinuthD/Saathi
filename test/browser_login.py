"""Login screen by keypad: wrong PIN, correct PIN, 'Welcome back' on return, log out, language switch.
Run: python3 test/browser_login.py"""
import os, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()
env = dict(os.environ, PORT='3995', DATA_DIR=tmp, DB_FILE=os.path.join(tmp, 'l.db'), LLM_PROVIDER='mock', STT_PROVIDER='browser', TTS_PROVIDER='browser',
           ANTHROPIC_API_KEY='', OPENAI_API_KEY='', SARVAM_API_KEY='', ELEVENLABS_API_KEY='')
srv = subprocess.Popen(['node', 'server/index.js'], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2)
STUB = "window.speechSynthesis.speak=u=>{(window.__spoken=window.__spoken||[]).push(u.text);setTimeout(()=>u.onend&&u.onend(),60)};window.speechSynthesis.cancel=()=>{};window.webkitSpeechRecognition=undefined;window.SpeechRecognition=undefined;"
ok = True
def tap(page, digits):
    for d in digits: page.click(f'#lgPad [data-k="{d}"]')
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        page = b.new_page(viewport={'width': 1440, 'height': 860}); page.add_init_script(STUB)
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto('http://127.0.0.1:3995/')
        page.wait_for_function("document.getElementById('lgBtnText').textContent === 'Log in with your voice'")
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-login-desktop.png'))
        # new account by keypad
        page.click('#lgBtn'); page.wait_for_selector('#lgPad:not([hidden])')
        tap(page, '9845012345'); page.click('#lgPad [data-k="ok"]')
        page.wait_for_function("document.getElementById('lgPrompt').textContent.includes('create one')")
        page.click('#lgYes'); page.wait_for_function("document.getElementById('lgPrompt').textContent.includes('choose a 4-digit')")
        tap(page, '1111'); page.wait_for_function("document.getElementById('lgPrompt').textContent.includes('too easy')")
        print('OK - weak PIN refused')
        tap(page, '2468'); page.wait_for_function("document.getElementById('lgPrompt').textContent.includes('same PIN')")
        tap(page, '2468')
        page.wait_for_function("document.getElementById('lgPrompt').textContent.includes('call you')")
        page.fill('#lgInput', 'Meena'); page.click('#lgGo')
        page.wait_for_function("document.getElementById('landing').hidden === true", timeout=10000)
        print('OK - account created with keypad; name typed; dashboard opened')
        # log out from settings
        page.click('.sidebar [data-page="settings"]'); page.click('#logoutBtn2')
        page.wait_for_function("document.getElementById('landing').hidden === false && document.getElementById('lgBtnText').textContent === 'Log in with your voice'")
        print('OK - logged out back to the login screen')
        # wrong PIN then right PIN — this time with the computer KEYBOARD
        page.keyboard.press('Enter')  # Enter starts login
        page.wait_for_selector('#lgPad:not([hidden])')
        page.wait_for_function("document.activeElement.id === 'lgInput'")
        page.keyboard.type('98450 12345'); page.keyboard.press('Enter')
        page.wait_for_function("document.getElementById('lgPrompt').textContent.includes('4-digit PIN')")
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-login-pin.png'))
        page.keyboard.type('9999'); page.wait_for_function("document.getElementById('lgPrompt').textContent.includes(\"didn't match\")")
        print('OK - typed wrong PIN explained')
        page.click('#lgPrompt'); page.keyboard.type('2468')  # typing works even when the box isn't focused
        page.wait_for_function("document.getElementById('landing').hidden === true", timeout=10000)
        print('OK - logged in by typing on the keyboard')
        # typing in a conversation
        page.click('#talkBtn'); page.wait_for_selector('#page-talk:not([hidden])')
        if not page.is_visible('#typeBar'): page.click('#typeToggle')
        page.fill('#typeInput', 'my son ravi lives in pune'); page.keyboard.press('Enter')
        page.wait_for_function("document.getElementById('reply').textContent.includes('Ravi')", timeout=10000)
        print('OK - conversation by typing:', page.text_content('#reply'))
        page.click('#backHome'); page.click('.sidebar [data-page="settings"]'); page.click('#setLangs button:has-text("தமிழ்")'); page.wait_for_timeout(500)
        # returning visit
        page.reload(); page.wait_for_timeout(300)
        page.wait_for_function("document.getElementById('lgBtnText').textContent.includes('Start talking') || document.getElementById('lgBtnText').textContent.includes('பேசத்')")
        print('OK - returning device:', page.text_content('#lgHello'))
        # language switch (Kannada)
        page.click('#lgSwitch'); page.select_option('#langSel', 'kn')
        page.wait_for_function("document.getElementById('lgBtnText').textContent.includes('ಲಾಗಿನ್')")
        print('OK - language switch:', page.text_content('#lgBtnText'))
        mob = b.new_page(viewport={'width': 390, 'height': 844}); mob.add_init_script(STUB)
        mob.goto('http://127.0.0.1:3995/'); mob.wait_for_function("document.getElementById('lgBtnText').textContent.length>0")
        mob.screenshot(path=os.path.join(ROOT, 'test', 'shot-login-mobile.png'))
        if errs: ok = False; print('page errors:', errs)
        b.close()
except Exception as e:
    ok = False; print('FAILED:', e)
finally:
    srv.terminate()
sys.exit(0 if ok else 1)
