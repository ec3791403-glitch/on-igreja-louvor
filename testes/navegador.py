import asyncio,sys,json
from playwright.async_api import async_playwright
f=[0,0]
def ok(c,m): f[0 if c else 1]+=1; print(('OK   ' if c else 'FALHA ')+m)
async def nova(b,w,h,pular=True,**k):
    c=await b.new_context(viewport={'width':w,'height':h},**k)
    if pular: await c.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.getElementById('pularAbertura').click())")
    await c.route('**/lib/supabase.js',lambda r:r.fulfill(path=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'banco-falso.js'),content_type='text/javascript'))
    p=await c.new_page(); p.er=[]; p.on('pageerror',lambda e:p.er.append(str(e))); p.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await p.goto('http://127.0.0.1:8123/'); return p
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        p=await nova(b,1280,800,False)
        for i,t in enumerate([900,900,1000,1700]): await p.wait_for_timeout(t); await p.screenshot(path=f'/tmp/a{i}.jpg',type='jpeg',quality=80)
        await p.wait_for_timeout(5000); ok(not await p.evaluate("document.documentElement.classList.contains('abrindo')"),'abertura termina sozinha')
        await p.reload(); await p.wait_for_timeout(500); ok(await p.evaluate("document.documentElement.classList.contains('abrindo')"),'atualizou a página: a abertura toca de novo'); await p.click('#pularAbertura'); await p.wait_for_timeout(900)
        await p.click('#brandIcon'); await p.wait_for_timeout(300); ok(await p.evaluate("document.documentElement.classList.contains('abrindo')"),'tocar no símbolo mostra de novo'); await p.click('#pularAbertura'); await p.wait_for_timeout(900); ok(not await p.evaluate("document.documentElement.classList.contains('abrindo')"),'Pular funciona')
        await p.screenshot(path='/tmp/casa.jpg',type='jpeg',quality=85,full_page=True)
        ok(await p.locator('.songcard').count()==4,'4 músicas na lista'); ok(await p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()")=='#8ccbee' and await p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()")=='#0c2231','cores antigas do banco viram as novas')
        ok('<b>Teste</b>' in await p.inner_text('#songGrid'),'título com código aparece como texto')
        await p.fill('#searchInput','deserto'); ok(await p.locator('.songcard').count()==1,'busca também acha pela letra'); await p.fill('#searchInput','')
        await p.click('[data-voz=dudu]'); ok(await p.locator('.songcard').count()==1,'filtro por quem canta'); await p.click('[data-voz=dudu]')
        await p.click('[data-song=m1]'); ok(await p.inner_text('.tomgrande')=='G','tom provável G')
        await p.click('[data-tom="1"]'); await p.click('[data-tom="1"]'); ok(await p.inner_text('.tomgrande')=='A' and 'A – E/G# – F#m7 – D9' in await p.inner_text('#trecho0'),'transpor +2: '+await p.inner_text('#trecho0 .progression'))
        ok(await p.evaluate("LOG.length")==0,'transpor não mexe no banco'); await p.click('[data-tom="0"]')
        await p.click('[data-eu=sofia]'); ok(await p.locator('.mapsection.meu').count()==4,'minha voz: destaca os 4 trechos da Sofia... '+str(await p.locator('.mapsection.meu').count()))
        await p.click('[data-vozes="2"]'); await p.click('[data-tocar="2"]'); await p.wait_for_timeout(500); ok(await p.locator('.soando').count()==4,'toca e acende o acorde'); await p.locator('#trecho2').scroll_into_view_if_needed(); await p.screenshot(path='/tmp/mapa.jpg',type='jpeg',quality=85,full_page=True); await p.click('[data-parar]'); ok(await p.locator('.soando').count()==0,'parar')
        await p.click('#perguntarMapa'); await p.click('#maestroIdeias button >> nth=0'); await p.wait_for_timeout(2500); await p.screenshot(path='/tmp/maestro.jpg',type='jpeg',quality=85)
        t=await p.inner_text('#maestroConversa'); ok('Sofia sozinha' in t and '<img' in t and await p.locator('#maestroConversa img').count()==0,'Maestro responde e o texto nunca vira código')
        s=json.load(open('/tmp/pedido.json'))['messages'][0]['content']; ok('Luz da Manhã' in s and 'Tom provável pelos acordes: G' in s and 'Casa de Pedra' in s,'a IA recebe o mapa aberto, as contas e a biblioteca')
        await p.click('#maestroFechar'); await p.click('[data-eu=sofia]')
        # interno: criar, editar, excluir, painel, sobre
        await p.click('#editSongBtn'); await p.fill('#editTitle','Luz da Manhã 2'); await p.screenshot(path='/tmp/editor.jpg',type='jpeg',quality=80); await p.click('#saveSongBtn'); await p.wait_for_timeout(300)
        l=await p.evaluate("LOG.at(-1)"); ok(l[1]=='update' and l[2]['title']=='Luz da Manhã 2' and l[2]['sections'][2]['singers'][0]=={'name':'Sofia','top':True} and l[2]['sections'][0]['progression']=='G – D/F# – Em7 – C9','editar salva igual ao original')
        await p.click('#createSongBtn'); await p.fill('#editTitle','Nova'); await p.fill('[data-lyrics="0"]','la'); await p.fill('[data-singers="0"]','Davi, Dudu'); await p.check('[data-top="0"]'); await p.click('#addSectionBtn'); await p.click('#saveSongBtn'); await p.wait_for_timeout(300)
        l=await p.evaluate("LOG.at(-1)"); ok(l[1]=='insert' and l[2]['sections'][0]['singers']==[{'name':'Davi','top':True},{'name':'Dudu','top':True}] and await p.locator('.songcard').count()==5,'criar mapa')
        await p.click('.songcard >> nth=0'); await p.click('#deleteSongBtn'); await p.wait_for_timeout(300); ok(await p.locator('.songcard').count()==4 and await p.evaluate("LOG.at(-1)[1]")=='delete','excluir')
        await p.click('#settingsBtn'); await p.screenshot(path='/tmp/painel.jpg',type='jpeg',quality=80); await p.fill('#heroTitleInput','Nosso som'); await p.evaluate("colorAccent.value='#7a1f3d'"); await p.click('#saveThemeBtn'); await p.wait_for_timeout(200); ok(await p.evaluate("LOG.at(-1)[2].hero_title")=='Nosso som' and await p.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--sobre').trim()")=='#f7f9f5','painel salva; cor escura ganha texto claro')
        await p.click('#adminBackBtn'); await p.click('#aboutBtn'); await p.screenshot(path='/tmp/sobre.jpg',type='jpeg',quality=80,full_page=True); ok(not p.er,'sem erro na página '+str(p.er[:2]))
        # celular
        c=await nova(b,390,844,False,device_scale_factor=2,has_touch=True,is_mobile=True); await c.wait_for_timeout(4600); await c.screenshot(path='/tmp/ca.jpg',type='jpeg',quality=80); await c.wait_for_timeout(5000); await c.screenshot(path='/tmp/c1.jpg',type='jpeg',quality=80)
        await c.click('[data-song=m1]'); await c.click('[data-vozes="0"]'); await c.wait_for_timeout(1900); await c.screenshot(path='/tmp/c2.jpg',type='jpeg',quality=80,full_page=True); await c.evaluate('scrollTo(0,0)')
        ok(await c.evaluate("document.documentElement.scrollWidth<=innerWidth"),'celular não rola para o lado'); await c.click('#perguntarMapa'); await c.wait_for_timeout(400); await c.screenshot(path='/tmp/c3.jpg',type='jpeg',quality=80); ok(not c.er,'celular sem erro '+str(c.er[:2]))
        await b.close(); print(f)
asyncio.run(main())
