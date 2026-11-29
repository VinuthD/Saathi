"""Browser tests for real-world failures: network drop during a turn, recovery via the big
"Try again" button, and a denied microphone permission. Run: python3 test/browser_errors.py"""
import os, subprocess, sys, tempfile, time, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()
wav = os.path.join(ROOT, 'test', 'fixtures-mic.wav')
env = dict(os.environ, PORT='3998', DATA_DIR=tmp, DB_FILE=os.path.join(tmp, 'e.db'), LLM_PROVIDER='mock', STT_PROVIDER='mock', TTS_PROVIDER='browser',
           ANTHROPIC_API_KEY='', OPENAI_API_KEY='', SARVAM_API_KEY='', ELEVENLABS_API_KEY='', MOCK_STT_SCRIPT='I am fine|English|Meena|yes')
srv = subprocess.Popen(['node', 'server/index.js'], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2)
STUB = """window.speechSynthesis.speak = function(u){ (window.__spoken = window.__spoken||[]).push(u.text); setTimeout(()=>u.onend&&u.onend(), 300); };
          window.speechSynthesis.cancel = function(){};"""
ok = True
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=[
            '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-audio-capture={wav}', '--autoplay-policy=no-user-gesture-required'])
        page = b.new_page(); page.add_init_script(STUB)
        page.goto('http://127.0.0.1:3998/')
        # create an account through the API, then the landing page shows "Welcome back"
        page.evaluate("fetch('/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({phone:'9845012345',pin:'1357'})}).then(r=>r.json()).then(j=>localStorage.setItem('saathi.token', j.token))")
        page.wait_for_function("!!localStorage.getItem('saathi.token')"); page.reload()
        page.wait_for_function("document.getElementById('lgBtnText').textContent.includes('Start talking')", timeout=8000)
        page.click('#lgBtn')
        page.wait_for_selector('#shell:not([hidden])'); page.click('#talkBtn')
        page.wait_for_function("document.getElementById('reply').textContent.includes('How are you')", timeout=8000)
        # Network drops: every /api/turn fails
        page.route('**/api/turn', lambda r: r.abort('internetdisconnected'))
        page.wait_for_selector('#retry:not([hidden])', timeout=40000)
        spoken = page.evaluate('window.__spoken')
        assert any('trouble connecting' in s for s in spoken), spoken
        assert any("isn't working right now" in s for s in spoken), spoken
        print('OK - network failure: spoke "trying again", retried, then spoke the final message and showed Try again')
        page.unroute('**/api/turn')
        page.click('#retry')
        page.wait_for_function("document.getElementById('reply').textContent.includes('Tell me')", timeout=15000)
        print('OK - Try again resent the same recording and the conversation continued')
        b.close()
        # Microphone denied
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(permissions=[])
        page = ctx.new_page(); page.add_init_script(STUB)
        page.add_init_script("navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));")
        page.goto('http://127.0.0.1:3998/')
        page.evaluate("fetch('/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({phone:'9845099999',pin:'2468'})}).then(r=>r.json()).then(j=>localStorage.setItem('saathi.token', j.token))")
        page.wait_for_function("!!localStorage.getItem('saathi.token')"); page.reload()
        page.wait_for_function("document.getElementById('lgBtnText').textContent.includes('Start talking')", timeout=8000)
        page.click('#lgBtn')
        page.wait_for_selector('#shell:not([hidden])'); page.click('#talkBtn')
        page.wait_for_function("(window.__spoken||[]).some(s => s.includes('permission to use the microphone'))", timeout=15000)
        assert page.is_visible('#retry')
        print('OK - microphone denied: explained out loud and showed a retry button')
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-mic-denied.png'))
        b.close()
except Exception as e:
    ok = False; print('FAILED:', e)
finally:
    srv.terminate()
sys.exit(0 if ok else 1)
