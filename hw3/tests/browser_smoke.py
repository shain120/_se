from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    # Use injected storage when browser policy prohibits file:// navigation.
    html=(root/'docs'/'index.html').read_text(encoding='utf-8')
    page.set_content(html.replace('<script>','<script>Object.defineProperty(window,"localStorage",{configurable:true,value:{data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=v}}});</script><script>',1))
    assert page.locator('.station').count()==20
    page.locator('#step').click()
    assert '1' in page.locator('#detail').inner_text()
    page.locator('#events').fill('2000')
    page.locator('#run').click()
    assert float(page.locator('#throughput').inner_text())>0
    before=page.locator('#throughput').inner_text()
    page.locator('#save').click()
    assert page.locator('#historyRows button').count()==1
    saved=page.evaluate('localStorage.data')
    assert saved.get('wifi-lab-history-v1')
    # Rebuild page with the previously serialized data (simulated persistence).
    import json
    init='Object.defineProperty(window,"localStorage",{configurable:true,value:{data:'+json.dumps(saved)+',getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=v}}});'
    page.set_content(html.replace('<script>','<script>'+init+'</script><script>',1))
    assert page.locator('#historyRows button').count()==1
    page.locator('#historyRows button').click()
    assert page.locator('#throughput').inner_text()==before
    page.locator('#sweepEvents').fill('1000')
    page.locator('#compare').click()
    assert page.locator('#sweepRows tr').count()==9
    assert page.locator('#throughput').inner_text()==before
    with page.expect_download() as d: page.locator('#sweepCsv').click()
    assert d.value.suggested_filename=='wifi-cw-sweep.csv'
    assert 'collisionRate' in Path(d.value.path()).read_text(encoding='utf-8-sig')
    page.locator('#theme').click()
    assert page.locator('html').get_attribute('class')=='light'
    page.locator('#theme').click()
    page.evaluate('window.scrollTo(0,0)')
    page.screenshot(path=str(root/'docs'/'preview.png'),animations='disabled')
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors,errors
    print('PASS: page load, step, batch, save, simulated persistence, reproduce, sweep, CSV download, theme, mobile width, no page errors')
    browser.close()
