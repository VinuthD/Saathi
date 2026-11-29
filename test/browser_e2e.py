"""Real-browser test of the voice loop: Chrome's fake microphone plays speech-like bursts,
the in-page VAD must detect them, send WAV to the server, and the app must advance.
Run: python3 test/browser_e2e.py  (starts its own server with mock providers)"""
import math, os, random, struct, subprocess, sys, tempfile, time, wave, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp()
wav = os.path.join(tmp, 'mic.wav')

# 48 kHz mono: room noise + 1.6 s "speech" bursts (amplitude-modulated harmonics) every 6 s
rate = 48000
random.seed(1)
with wave.open(wav, 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
    frames = bytearray()
    total = rate * 6
    for i in range(total):
        t = i / rate
        s = random.gauss(0, 0.003)                     # fan / room noise
        if 1.0 <= t < 2.6:                             # a spoken phrase
            env = 0.5 + 0.5 * math.sin(2 * math.pi * 4 * t)   # syllable rhythm
            f0 = 160 + 20 * math.sin(2 * math.pi * 0.7 * t)
            s += env * 0.25 * sum(math.sin(2 * math.pi * f0 * k * t) / k for k in range(1, 6))
        frames += struct.pack('<h', max(-32767, min(32767, int(s * 32767))))
    w.writeframes(bytes(frames))

env = dict(os.environ, PORT='3999', DATA_DIR=tmp, DB_FILE=os.path.join(tmp, 'e2e.db'), LLM_PROVIDER='mock', STT_PROVIDER='mock', TTS_PROVIDER='browser',
           ANTHROPIC_API_KEY='', OPENAI_API_KEY='', SARVAM_API_KEY='', ELEVENLABS_API_KEY='',
           MOCK_STT_SCRIPT='nine eight four five zero one two three four five|yes|yes|one three five seven|one three five seven|my name is Lakshmi|Talk to Saathi|my son ravi lives in pune|I made holige today|hello again')
srv = subprocess.Popen(['node', 'server/index.js'], cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
time.sleep(1.2)
ok = True
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=[
            '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', f'--use-file-for-fake-audio-capture={wav}',
            '--autoplay-policy=no-user-gesture-required'])
        page = b.new_page(viewport={'width': 390, 'height': 844})
        logs = []
        page.on('console', lambda m: logs.append(m.text))
        page.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
        # Headless Chrome has no TTS voices: make phone-voice speech finish after a short, realistic delay.
        page.add_init_script("""
          window.speechSynthesis.speak = function(u){ window.__spoken = (window.__spoken||[]); window.__spoken.push(u.text);
            setTimeout(()=>{ u.onend && u.onend(); }, window.__ttsMs || 1200); };
          window.speechSynthesis.cancel = function(){};
        """)
        page.goto('http://127.0.0.1:3999/')
        page.wait_for_function("document.getElementById('lgBtnText').textContent.length > 0")
        page.screenshot(path=os.path.join(ROOT, 'test', 'shot-login.png'))
        page.click('#lgBtn')
        # Voice login: number → confirm → create account → PIN twice, all by speaking
        for text, label in [("mobile number", 'asks for mobile number'), ("9, 8, 4, 5, 0, 1, 2, 3, 4, 5", 'reads the number back'),
                            ("create one", 'offers to create an account'), ("choose a 4-digit PIN", 'asks to choose a PIN'),
                            ("same PIN once more", 'asks to repeat the PIN')]:
            page.wait_for_function(f"document.getElementById('lgPrompt').textContent.includes({json.dumps(text)})", timeout=25000)
            print('OK - login:', label)
        page.wait_for_function("document.getElementById('lgPrompt').textContent.includes('call you')", timeout=25000)
        print('OK - login: asks their name (one question, no setup guide)')
        page.wait_for_function("document.getElementById('homeHello').textContent.includes('Lakshmi')", timeout=25000)
        print('OK - account created by voice; dashboard opened:', page.text_content('#homeHello'))
        page.wait_for_function("!document.getElementById('page-talk').hidden", timeout=25000)
        print('OK - spoken command "Talk to Saathi" opened the conversation')
        page.wait_for_function("document.getElementById('reply').textContent.includes('How are you')", timeout=15000)
        print('greeting shown:', page.text_content('#reply'))
        page.wait_for_function("document.getElementById('reply').textContent.includes('Pune') || document.getElementById('reply').textContent.includes('Tell me more')", timeout=30000)
        print('OK - spoken turn answered:', page.text_content('#reply'))
        print('spoken by phone voice:', len(page.evaluate('window.__spoken')), 'utterances')
        
        # Barge-in: make the companion talk for a long time; a new burst must interrupt it.
        page.evaluate("window.__ttsMs = 9000; window.__bargeSeen = false; setInterval(()=>{ if (window.__saathi.S.barged) window.__bargeSeen = true; }, 50)")
        page.wait_for_function("window.__bargeSeen === true", timeout=30000)
        print('OK - barge-in: user speech interrupted the companion and was recorded')
        page.wait_for_function("document.body.classList.contains('thinking') || document.getElementById('reply').textContent.includes('delicious')", timeout=20000)
        print('OK - interrupted utterance was sent as the next turn')
        errs = [l for l in logs if 'PAGEERROR' in l]
        if errs: ok = False; print('\n'.join(errs))
        b.close()
except Exception as e:
    ok = False; print('FAILED:', e)
    try: print('\n'.join(logs[-20:]))
    except Exception: pass
finally:
    srv.terminate()
    out = srv.communicate(timeout=5)[0].decode()
    print('--- server log ---\n' + out[-1500:])
sys.exit(0 if ok else 1)
