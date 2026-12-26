"""Real Chromium tests, using PLAYWRIGHT_CHROMIUM_EXECUTABLE for nonstandard install."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parent
url=(root/'index.html').as_uri()
def run():
    with sync_playwright() as p:
        opt={'headless':True,'args':['--no-sandbox']}
        if os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'):
            opt['executable_path']=os.environ['PLAYWRIGHT_CHROMIUM_EXECUTABLE']
        browser=p.chromium.launch(**opt)
        for width,height in [(1440,1000),(390,844)]:
            context=browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
            page=context.new_page()
            network=[];errors=[]
            def intercept(route):
                network.append(route.request.url)
                route.abort()
            page.route('http://**/*',intercept)
            page.route('https://**/*',intercept)
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.goto(url)
            expect(page.locator('#status')).to_have_text('Ready for your markup.')
            page.get_by_role('button',name='Load broken example').click()
            expect(page.locator('#controls')).to_have_text('7')
            expect(page.locator('#errors')).to_have_text('10')
            expect(page.locator('#reviews')).to_have_text('6')
            expect(page.locator('#list article')).to_have_count(16)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Horizontal overflow'
            if width==1440:
                page.evaluate("window.scrollTo(0, document.getElementById('results').offsetTop-75)")
                page.screenshot(path=str(root/'dashboard.png'),full_page=False)
            page.get_by_label('Show').select_option('error')
            expect(page.locator('#list article')).to_have_count(10)
            page.get_by_role('button',name='Go to source line 3 for LABEL_TARGET').click()
            assert page.locator('#markup').evaluate('(el)=>el===document.activeElement')
            with page.expect_download() as dl: page.get_by_role('button',name='Download aggregate report').click()
            report=json.loads(Path(dl.value.path()).read_text())
            assert report['summary']['errors']==10 and len(report['findings'])==16
            page.get_by_role('button',name='Load corrected example').click()
            expect(page.locator('#errors')).to_have_text('0')
            expect(page.locator('#reviews')).to_have_text('0')
            page.locator('#markup').fill('<form><input value="PRIVATE-VALUE"><script>window.PWNED=1;</script><img src="https://example.test/untrusted"><iframe src="https://example.test/iframe"></iframe><style>@import url(https://example.test/style)</style><meta http-equiv="refresh" content="0;url=https://example.test/nav"></form>')
            expect(page.locator('#export')).to_be_disabled()
            page.get_by_role('button',name='Run preflight').click()
            expect(page.locator('#errors')).to_have_text('1')
            assert page.evaluate('typeof window.PWNED === "undefined"')
            assert page.locator('iframe,img,style').count()==1 # only the application's style
            with page.expect_download() as dl: page.get_by_role('button',name='Download aggregate report').click()
            assert 'PRIVATE-VALUE' not in Path(dl.value.path()).read_text()
            with TemporaryDirectory() as d:
                f=Path(d)/'form.html';f.write_text('<label>Name<input></label>',encoding='utf-8')
                page.locator('#file').set_input_files(str(f))
                expect(page.locator('#errors')).to_have_text('0')
                expect(page.locator('#controls')).to_have_text('1')
                f.write_bytes(b'x'*1_000_001)
                page.locator('#file').set_input_files(str(f))
                expect(page.locator('#status')).to_contain_text('1 MB')
                expect(page.locator('#export')).to_be_disabled()
            page.get_by_role('button',name='Clear').click()
            expect(page.locator('#markup')).to_have_value('')
            expect(page.locator('#results')).to_be_hidden()
            assert network==[],network
            assert errors==[],errors
            print(f'PASS {width}x{height}: demo, filters, source navigation, download, local file, size guard, clear, XSS/no outbound network')
            context.close()
        browser.close()
if __name__=='__main__': run()
