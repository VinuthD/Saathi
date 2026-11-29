"""v1.6 personal voice: sign up → Voice Profiles → Create personal voice → who (photo, name, relation) →
permission (5 boxes + recorded consent sentence) → upload a 2½-minute recording → voice created →
companion card → talk; the companion speaks with the custom voice id and says it is an AI.
OpenAI is faked offline by test/fake-voice-services.js. Run: python3 test/browser_personalvoice.py"""
import os, subprocess, tempfile, time, json, wave, math, random, struct
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()
SAMPLE = os.path.join(tmp, 'ravi-voice.wav')
w = wave.open(SAMPLE, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
fr = bytearray()
for i in range(22050 * 150):
    t = i / 22050; sp = (t % 3.5) < 2
    v = 0.35 * math.sin(2 * math.pi * 170 * t) * (0.6 + 0.4 * math.sin(2 * math.pi * 3 * t)) if sp else (random.random() - .5) * 0.002
    fr += struct.pack('<h', int(v * 32767))
w.writeframes(bytes(fr)); w.close()

env = dict(os.environ, PORT='3996', DATA_DIR=tmp, DB_FILE=os.path.join(tmp, 'pv.db'), LLM_PROVIDER='mock', STT_PROVIDER='browser', TTS_PROVIDER='auto',
           ANTHROPIC_API_KEY='', OPENAI_API_KEY='sk-proj-browsertest', SARVAM_API_KEY='', ELEVENLABS_API_KEY='', GEMINI_API_KEY='')
log = open(os.path.join(tmp, 'server.log'), 'w')
srv = subprocess.Popen(['node', '--disable-warning=ExperimentalWarning', '-r', './test/fake-voice-services.js', 'server/index.js'], cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT)
time.sleep(1.5)
STUB = "window.speechSynthesis.speak=u=>{(window.__spoken=window.__spoken||[]).push(u.text);setTimeout(()=>u.onend&&u.onend(),40)};window.speechSynthesis.cancel=()=>{};window.webkitSpeechRecognition=undefined;window.SpeechRecognition=undefined;"
def wait_text(page, sel, text, timeout=10000):
    page.wait_for_function(f"(document.querySelector({json.dumps(sel)})||{{}}).textContent && document.querySelector({json.dumps(sel)}).textContent.includes({json.dumps(text)})", timeout=timeout)
shot = lambda page, n: page.screenshot(path=os.path.join(ROOT, 'test', f'shot-pv-{n}.png'))
ok = False
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=[
            '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-audio-capture={os.path.join(ROOT, "test", "fixtures-mic.wav")}', '--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': 1280, 'height': 860}, permissions=['microphone'])
        page = ctx.new_page(); page.add_init_script(STUB)
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto('http://127.0.0.1:3996/')
        page.wait_for_function("document.getElementById('lgBtnText').textContent.length>0")
        page.keyboard.press('Enter'); page.wait_for_function("document.activeElement.id==='lgInput'")
        page.keyboard.type('9845012399'); page.keyboard.press('Enter')
        wait_text(page, '#lgPrompt', 'create one'); page.click('#lgYes')
        wait_text(page, '#lgPrompt', 'choose a 4-digit'); page.keyboard.type('7391')
        wait_text(page, '#lgPrompt', 'same PIN'); page.keyboard.type('7391')
        wait_text(page, '#lgPrompt', 'call you'); page.keyboard.type('Kamala'); page.keyboard.press('Enter')
        page.wait_for_selector('#shell:not([hidden])', timeout=10000)
        print('OK - logged in, dashboard open')

        # Entry point 1: the Add Voice modal has a "Use their real voice" button that carries over name/relation
        page.click('#addVoiceBtn'); page.wait_for_selector('#modal:not([hidden])')
        assert page.is_visible('#pfPersonalBtn')
        page.fill('#pfName', 'Ravi'); page.fill('#pfRel', 'Son')
        page.set_input_files('#pfPhoto', os.path.join(ROOT, 'test', 'fixture-photo.jpg')); page.wait_for_selector('#pfPhotoImg:not([hidden])')
        shot(page, '0-addmodal')
        page.click('#pfPersonalBtn')
        page.wait_for_selector('#pvModal:not([hidden]) #pvNext', timeout=10000)
        assert 'OpenAI' in page.text_content('#pvBody')
        page.wait_for_timeout(400); shot(page, '1-intro')
        print('OK - wizard intro shown (engine: OpenAI custom voices)')
        page.click('#pvNext')
        assert page.input_value('#pvName') == 'Ravi' and page.input_value('#pvRel') == 'Son', 'prefilled from the modal'
        assert page.is_visible('#pvPhotoImg')
        page.select_option('#pvLang', 'kn'); shot(page, '2-who')
        page.click('#pvNext')
        # Permission: must tick all boxes and record
        page.click('#pvNext'); wait_text(page, '#pvMsg', 'tick all')
        for k in ['isOwner', 'isAdult', 'consentsToClone', 'understandsAI', 'canWithdraw']: page.check(f'[data-c="{k}"]')
        page.click('#pvNext'); wait_text(page, '#pvMsg', 'record the permission')
        assert 'I give my consent' in page.text_content('#pvReadText')
        page.click('#pvRecC'); page.wait_for_timeout(4500); page.click('#pvRecC')
        wait_text(page, '#pvCInfo', 'Permission recorded', timeout=8000)
        shot(page, '3-permission')
        print('OK - permission boxes + consent sentence recorded:', page.text_content('#pvCInfo'))
        page.click('#pvNext')
        # Voice: upload a 2½-minute recording
        page.click('[data-tab="up"]')
        page.set_input_files('#pvFiles', SAMPLE)
        wait_text(page, '#pvSInfo', 'speech', timeout=20000)
        page.wait_for_function("document.querySelector('#pvSInfo .ok')", timeout=20000)
        info = page.text_content('#pvSInfo'); print('OK - upload analysed:', info.strip()[:120])
        assert 'OpenAI uses the clearest' in info
        shot(page, '4-voice')
        page.click('#pvCreate')
        page.wait_for_selector('.orb-mini', timeout=5000); shot(page, '5-creating')
        page.wait_for_selector('#pvTalk', timeout=30000)
        wait_text(page, '#pvBody', 'voice is ready'); shot(page, '6-done')
        print('OK - voice created:', page.text_content('#pvBody h3'))
        page.click('#pvListen'); page.wait_for_timeout(800)
        page.click('#pvTalk')
        page.wait_for_selector('#page-talk:not([hidden])', timeout=8000)
        wait_text(page, '#talkWith', 'Ravi')
        wait_text(page, '#reply', 'AI', timeout=10000)
        print('OK - talking with Ravi; disclosure:', page.text_content('#reply')[:110])
        page.wait_for_timeout(1500); shot(page, '7-talk')
        page.click('#backHome'); page.wait_for_selector('#page-home:not([hidden])')
        card = page.locator('#profileGrid .pcard', has_text='Ravi')
        assert 'Personal voice' in card.text_content() and card.locator('img.av').count() == 1
        page.click('.nav-item[data-page="voices"], .tab-item[data-page="voices"] >> nth=0'); page.wait_for_timeout(500); shot(page, '8-voices-page')
        assert page.is_visible('#personalBtn')
        print('OK - card on Home with photo + "Personal voice" tag')
        log.flush(); text = open(os.path.join(tmp, 'server.log')).read()
        assert '[fake speech] voice={"id":"voice_test1"}' in text, 'TTS used the custom voice id'
        print('OK - companion audio came from the custom voice (voice: {id: voice_test1})')
        assert not errs, errs
        ok = True
finally:
    srv.terminate()
    if not ok: print(open(os.path.join(tmp, 'server.log')).read()[-3000:])
print('ALL PERSONAL VOICE BROWSER CHECKS PASSED' if ok else 'FAILED')
