# Gravar, salvar e ouvir ensaios num navegador de verdade, com microfone de mentira. Antes: node testes/servidor-falso.mjs
import asyncio,os
from playwright.async_api import async_playwright
f=[0,0]; AQUI=os.path.dirname(os.path.abspath(__file__))
def ok(c,m): f[0 if c else 1]+=1; print(('OK   ' if c else 'FALHA ')+m)
async def nova(b,porta=8123,ctx=None,**k):
    c=ctx or await b.new_context(permissions=['microphone'],accept_downloads=True,**k)
    if not ctx:
        await c.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.getElementById('pularAbertura').click())"); await c.route('**/lib/supabase.js',lambda r:r.fulfill(path=AQUI+'/banco-falso.js',content_type='text/javascript'))
    p=await c.new_page(); p.er=[]; p.on('pageerror',lambda e:p.er.append(str(e))); p.on('dialog',lambda d:asyncio.ensure_future(d.accept())); await p.goto(f'http://127.0.0.1:{porta}/'); await p.wait_for_selector('.songcard'); await p.wait_for_timeout(900); return c,p
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
        c,p=await nova(b,viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
        await p.click('[data-song=m1]'); ok('Nenhuma gravação ainda' in await p.inner_text('#ensaios'),'começa vazio')
        await p.click('#gravarE'); await p.wait_for_selector('#barraGravar:not([hidden])'); await p.wait_for_timeout(2500); await p.evaluate("scrollTo(0,900)"); await p.wait_for_timeout(300); await p.screenshot(path='/tmp/e1.png')
        await p.click('#pausarE'); await p.wait_for_timeout(400); t=await p.inner_text('#barraTempo'); await p.wait_for_timeout(1300); ok(t==await p.inner_text('#barraTempo'),'pausar segura o tempo'); await p.click('#pausarE'); await p.wait_for_timeout(2600)
        await p.click('#backBtn'); ok(await p.is_visible('#barraGravar'),'sai da música e continua gravando'); await p.click('#pararE'); await p.wait_for_selector('[data-pend]'); ok(await p.inner_text('#songTitle')=='Luz da Manhã','parar volta para a música certa'); await p.wait_for_timeout(500); await p.screenshot(path='/tmp/e2.png')
        await p.click('[data-pend] [data-play]'); await p.wait_for_timeout(1300); ok(await p.evaluate("!somE.paused&&somE.currentTime>.4"),'ouve antes de salvar')
        # página fecha antes de salvar
        await p.reload(); await p.wait_for_timeout(1500); await p.click('[data-song=m1]'); ok('não tinha sido salva' in await p.inner_text('#ensaios'),'fechou sem salvar: a gravação volta')
        # internet cai no meio do envio
        cai=[3]
        async def queda(r):
            if cai[0]>0: cai[0]-=1; await r.abort()
            else: await r.continue_()
        await c.route('**/api/ensaios/parte*',queda); await p.fill('[data-pend] [name=nota]','Passada <b>1</b>'); await p.fill('[data-pend] [name=quem]','Dudu'); await p.click('[data-pend] .btn.primary'); await p.wait_for_selector('.ens-lista li',timeout=25000); ok(cai[0]==0,'internet oscilou e o envio insistiu')
        tx=await p.inner_text('.ens-lista'); ok('Passada <b>1</b>' in tx and 'por Dudu' in tx and 'hoje' in tx,'aparece na lista (e nome com código vira texto)'); await c.unroute('**/api/ensaios/parte*')
        # outra pessoa, outro aparelho
        c2,q=await nova(b,viewport={'width':1280,'height':800}); ok('1 gravação de ensaio' in await q.inner_text('[data-song=m1]') and await q.locator('.temensaio').count()==1,'na lista de músicas aparece quem tem gravação'); await q.click('[data-song=m1]'); await q.click('.ens-lista [data-play]'); await q.wait_for_function("!somE.paused&&somE.currentTime>.5"); ok(True,'outra pessoa ouve'); await q.screenshot(path='/tmp/e3.png')
        await q.evaluate("(()=>{const r=document.querySelector('.ens-lista input');r.value=700;r.dispatchEvent(new Event('input',{bubbles:true}))})()"); await q.wait_for_timeout(200); ok(await q.evaluate("somE.currentTime>2"),'pula para o meio do áudio: '+str(await q.evaluate("somE.currentTime"))); 
        async with q.expect_download() as d: await q.click('.ens-lista [data-baixar]')
        d=await d.value; ok(d.suggested_filename.startswith('Luz da Manhã - Passada') and os.path.getsize(await d.path())>5000,'baixar: '+d.suggested_filename)
        import subprocess; subprocess.run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i','sine=440:duration=90','-b:a','192k','/tmp/zap.mp3']); await q.set_input_files('#arquivoE','/tmp/zap.mp3'); await q.wait_for_selector('[data-pend]'); await q.click('[data-pend] .btn.primary'); await q.wait_for_function("document.querySelectorAll('.ens-lista li').length==2"); n=await q.evaluate("ensaios[0].partes"); ok(n>=4,f'áudio enviado do aparelho, em {n} pedaços'); await p.reload(); await p.wait_for_timeout(1200); await p.click('[data-song=m1]'); await p.click('.ens-lista li:first-child [data-play]'); await p.wait_for_function("!somE.paused&&somE.currentTime>.3"); ok(True,'e o outro aparelho ouve'); await p.locator('#ensaios').scroll_into_view_if_needed(); await p.screenshot(path='/tmp/e4.png')
        ok(await p.evaluate("prontosE.get(ensaios[0].id).blob.size")==os.path.getsize('/tmp/zap.mp3'),'chega igualzinho, sem perder nada')
        await q.click('.ens-lista li:first-child [data-apagar]'); ok(await q.locator('.ens-lista li').count()==2,'um toque só não apaga'); await q.click('.ens-lista li:first-child [data-apagar]'); await q.wait_for_function("document.querySelectorAll('.ens-lista li').length==1"); ok(True,'apagar em dois toques')
        r=await q.evaluate("(async()=>[(await fetch('api/ensaios',{method:'POST',body:JSON.stringify({musica:'m1',tipo:'text/html',tam:5,partes:1})})).status,(await fetch('api/ensaios',{method:'POST',body:JSON.stringify({musica:'m1',tipo:'audio/mp4',tam:9e8,partes:900})})).status,(await fetch('api/ensaios/parte?id=xx&n=0')).status])()"); ok(r==[400,413,404],'servidor recusa o que não é áudio, grande demais ou inexistente '+str(r))
        ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),'celular não rola para o lado'); ok(not p.er+q.er,'sem erro '+str((p.er+q.er)[:2]))
        # sem microfone liberado, sem banco, e com senha
        c3=await b.new_context(); 
        _,s=await nova(b,8124,None); await s.click('[data-song=m1]'); ok('ainda não foi ligado' in await s.inner_text('#ensaios') and await s.is_visible('#gravarE'),'sem o banco: avisa e ainda grava'); await s.click('#gravarE'); await s.wait_for_timeout(1500); await s.click('#pararE'); await s.click('[data-pend] .btn.primary'); await s.wait_for_timeout(500); ok('ligado' in await s.inner_text('#toast') and await s.locator('[data-pend]').count()==1,'sem o banco: não perde a gravação')
        _,z=await nova(b,8125,None); await z.click('[data-song=m1]'); await z.fill('#senhaE input','errada'); await z.click('#senhaE button'); await z.wait_for_timeout(400); ok('Senha errada' in await z.inner_text('#toast'),'senha errada não entra'); await z.fill('#senhaE input','canção'); await z.click('#senhaE button'); await z.wait_for_selector('#senhaE',state='detached'); ok('Nenhuma gravação' in await z.inner_text('#ensaios'),'senha certa entra')
        await b.close(); print(f)
asyncio.run(main())
