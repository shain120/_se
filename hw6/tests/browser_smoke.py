"""Optional UI test: uses Playwright and Chromium. Offline HTML with injected storage."""
from pathlib import Path
import json, mimetypes, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]/'docs'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
    page=context.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    html=(ROOT.parent/'DeployLog-Demo.html').read_text(encoding='utf-8')
    # Browser sandbox denies URL navigation. Inject a test storage adapter only.
    fake="<script>const mem={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>mem[k]??null,setItem:(k,v)=>mem[k]=String(v)}});</script>"
    page.set_content(html.replace('<head>','<head>'+fake));page.wait_for_selector('#records tr');assert '瀏覽器示範模式' in page.locator('#mode').inner_text();print('PASS demo mode (injected storage)')
    page.screenshot(path=str(ROOT/'preview.png'),full_page=False)
    page.locator('input[name=service]').fill('test-service');page.locator('input[name=version]').fill('v123');page.locator('textarea[name=note]').fill('<script>not executable</script>');page.locator('#create-form button').click();page.get_by_text('test-service',exact=True).wait_for();print('PASS create and text escaping')
    row=page.locator('#records tr').filter(has_text='test-service');row.locator('select').select_option('running');page.wait_for_function("[...document.querySelectorAll('#records tr')].some(r=>r.innerText.includes('test-service')&&r.innerText.includes('部署中'))");row.locator('select').select_option('success');page.wait_for_function("[...document.querySelectorAll('#records tr')].some(r=>r.innerText.includes('test-service')&&r.innerText.includes('成功'))");assert '成功' in row.inner_text();print('PASS status transition')
    assert page.evaluate("JSON.parse(localStorage.getItem('deploylog-demo-v1')).records.find(r=>r.service==='test-service').status")== 'success';print('PASS serialized state in injected storage (not a real reload)')
    page.locator('#search').fill('test-service');assert page.locator('#records tr').count()==1
    with page.expect_download() as event: page.locator('#export').click()
    assert event.value.suggested_filename=='deploylog.csv';assert 'test-service' in Path(event.value.path()).read_text(encoding='utf-8-sig');print('PASS search and CSV download')
    page.on('dialog',lambda d:d.accept());page.locator('#records tr').filter(has_text='test-service').get_by_text('刪除').click();assert '沒有符合' in page.locator('#records').inner_text();assert 'test-service' in page.locator('#events').inner_text();print('PASS delete and audit')
    page.locator('#theme').click();assert page.locator('html').evaluate("e=>e.classList.contains('light')");page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');print('PASS theme and mobile width')
    assert not errors,errors
    browser.close()
