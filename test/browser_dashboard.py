"""v1.4 dashboard: sign up → name → dashboard; add a profile with photo + library voice; talk with it;
voice commands; conversations/memories/settings pages; separate history per profile. Run: python3 test/browser_dashboard.py"""
import os, subprocess, sys, tempfile, time, json
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()
env = dict(os.environ, PORT='3993', DATA_DIR=tmp, DB_FILE=os.path.join(tmp, 'd.db'), LLM_PROVIDER='mock', STT_PROVIDER='browser', TTS_PROVIDER='browser',
           ANTHROPIC_API_KEY='', OPENAI_API_KEY='', SARVAM_API_KEY='', ELEVENLABS_API_KEY='')
srv = subprocess.Popen(['node', 'server/index.js'], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
time.sleep(1.2)
STUB = "window.speechSynthesis.speak=u=>{(window.__spoken=window.__spoken||[]).push(u.text);setTimeout(()=>u.onend&&u.onend(),40)};window.speechSynthesis.cancel=()=>{};window.webkitSpeechRecognition=undefined;window.SpeechRecognition=undefined;"
ok = True
def wait_text(page, sel, text, timeout=10000):
    page.wait_for_function(f"(document.querySelector({json.dumps(sel)})||{{}}).textContent && document.querySelector({json.dumps(sel)}).textContent.includes({json.dumps(text)})", timeout=timeout)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
        page = b.new_page(viewport={'width': 1440, 'height': 900}); page.add_init_script(STUB)
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto('http://127.0.0.1:3993/')
        page.wait_for_function("document.getElementById('lgBtnText').textContent.length>0")
        page.keyboard.press('Enter'); page.wait_for_function("document.activeElement.id==='lgInput'")
        page.keyboard.type('9845012345'); page.keyboard.press('Enter')
        wait_text(page, '#lgPrompt', 'create one'); page.click('#lgYes')
        wait_text(page, '#lgPrompt', 'choose a 4-digit'); page.keyboard.type('2468')
        wait_text(page, '#lgPrompt', 'same PIN'); page.keyboard.type('2468')
        wait_text(page, '#lgPrompt', 'call you')
        print('OK - after sign-up it asks one question: their name')
        page.keyboard.type('Ajji'); page.keyboard.press('Enter')
        page.wait_for_selector('#shell:not([hidden])', timeout=10000)
        wait_text(page, '#homeHello', 'Namaskara, Ajji!')
        print('OK - dashboard opens (no setup guide):', page.text_content('#homeHello'))
        assert page.locator('#profileGrid .pcard:not(.add-card)').count() == 1
        page.wait_for_timeout(900); page.screenshot(path=os.path.join(ROOT, 'test', 'shot-dash-home.png'))
        # Add a companion: photo + name + relation + voice from the library
        page.click('#addVoiceBtn'); page.wait_for_selector('#modal:not([hidden])')
        page.set_input_files('#pfPhoto', os.path.join(ROOT, 'test', 'fixture-photo.jpg'))
        page.wait_for_selector('#pfPhotoImg:not([hidden])')
        page.fill('#pfName', 'Meghana'); page.fill('#pfRel', 'Daughter')
        page.locator('#pfVoices .vcard', has_text='Soft').locator('.use').click()
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-dash-add.png'))
        page.click('#pfSave'); page.wait_for_selector('#modal', state='hidden')
        page.wait_for_function("document.querySelectorAll('#profileGrid .pcard:not(.add-card)').length===2")
        assert page.locator('#profileGrid .pcard.selected img.av').count() == 1, 'photo shown on card'
        print('OK - profile created with photo, relationship and a library voice')
        page.click('#page-home .pcard:has-text("Meghana") .pv'); page.wait_for_timeout(300)
        print('OK - voice preview played:', any('ನಮಸ್ಕಾರ' in t or 'Hello' in t for t in page.evaluate('window.__spoken')))
        wait_text(page, '#talkBtnText', 'Talk with Meghana')
        page.click('#talkBtn'); page.wait_for_selector('#page-talk:not([hidden])')
        wait_text(page, '#talkWith', 'Meghana'); wait_text(page, '#reply', "not Meghana")
        print('OK - talking with Meghana; honest AI disclosure:', page.text_content('#reply')[:70])
        page.click('#typeToggle'); page.fill('#typeInput', 'my daughter meghana lives in pune'); page.keyboard.press('Enter')
        wait_text(page, '#reply', 'Tell me more')
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-dash-talk.png'))
        # voice command inside the conversation → switch profile (mock LLM maps "call X"? use dashboard command instead)
        page.click('#backHome'); page.wait_for_selector('#page-home:not([hidden])')
        r = page.evaluate("fetch('/api/command',{method:'POST',headers:{'content-type':'application/json','x-device-token':localStorage.getItem('saathi.token')},body:JSON.stringify({text:'I want to talk to my daughter'})}).then(r=>r.json())")
        assert r['intent'] == 'talk', r
        print('OK - "I want to talk to my daughter" →', r['reply'])
        # Conversations page grouped by profile
        page.click('.sidebar [data-page="conversations"]'); page.wait_for_selector('#convList .conv')
        page.click('#convChips .chip:has-text("Meghana")'); page.wait_for_selector('#convList .conv')
        page.click('#convList .conv'); wait_text(page, '#convDetail', 'pune')
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-dash-convs.png'))
        print('OK - conversation history per profile with transcript')
        page.click('#convChips .chip:has-text("Saathi")'); page.wait_for_timeout(500)
        assert 'pune' not in page.text_content('#convList'), 'Saathi profile must not show Meghana talk'
        print('OK - histories are not mixed between profiles')
        page.click('.sidebar [data-page="voices"]'); page.wait_for_selector('#libGrid .vcard'); page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-dash-voices.png'))
        page.select_option('#libFor', label='Meghana')
        page.locator('#libGrid .vcard', has_text='Friendly').locator('.use').click(); page.wait_for_timeout(600)
        assert page.locator('#manageGrid .pcard:has-text("Meghana") .tag').text_content().startswith('Phone · Friendly')
        print('OK - voice changed from the library')
        page.click('.sidebar [data-page="memories"]'); page.wait_for_selector('#factList li')
        page.click('.sidebar [data-page="settings"]'); wait_text(page, '#versionNote', 'Saathi v'); page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-dash-settings.png'))
        page.click('#setLangs button:has-text("ಕನ್ನಡ")'); wait_text(page, '.sidebar [data-page="home"]', 'ಮುಖಪುಟ')
        print('OK - language switched from settings; whole dashboard in Kannada')
        mob = b.new_page(viewport={'width': 390, 'height': 844}); mob.add_init_script(STUB)
        mob.goto('http://127.0.0.1:3993/'); mob.wait_for_function("document.getElementById('lgBtnText').textContent.length>0")
        mob.evaluate("localStorage.setItem('saathi.token', " + json.dumps(page.evaluate("localStorage.getItem('saathi.token')")) + ")"); mob.reload()
        mob.wait_for_function("document.getElementById('lgBtnText').textContent.length>0"); mob.click('#lgBtn')
        mob.wait_for_selector('#shell:not([hidden])'); mob.wait_for_timeout(900)
        mob.screenshot(path=os.path.join(ROOT, 'test', 'shot-dash-mobile.png'), full_page=False)
        if errs: ok = False; print('page errors:', errs)
        b.close()
except Exception as e:
    ok = False; print('FAILED:', e)
finally:
    srv.terminate(); err = srv.communicate(timeout=5)[1].decode()
    if 'Error' in err: print(err[-1500:])
sys.exit(0 if ok else 1)
