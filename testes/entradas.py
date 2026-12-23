# Quem entra, quem continua, quem para: nomes como a banda escreve de verdade. Antes: node testes/servidor-falso.mjs
import asyncio,os,sys
from playwright.async_api import async_playwright
AQUI=os.path.dirname(os.path.abspath(__file__)); f=[0,0]
def ok(c,m): f[0 if c else 1]+=1; print(('OK   ' if c else 'FALHA ')+m)
MUSICA="""
;(()=>{const v=s=>s.split(',').filter(Boolean).map(x=>({name:x.replace('*','').trim(),top:x.includes('*')})),m=(p,s,l)=>({lyrics:l||'Linha de exemplo um\\nLinha de exemplo dois\\nLinha de exemplo três',progression:p,singers:v(s)});
BANCO.songs.unshift({id:'r1',title:'Música de Teste Real',description:'*achar divisões',created_at:9,sections:[m('Am - F - C - G','Stefane*'),m('F - C - G - Dm','Todos*'),m('Am - F - C - G','Stefane e João Vítor'),m('C - G','Arthur entra'),m('F - G','Sofia, Stefane entra'),m('F - G','Sofia, Stefane'),m('C','Joao Vítor'),m('','',''),m('F - C - G','Todos')]});
for(let i=0;i<EXTRA;i++)BANCO.songs.push({id:'x'+i,title:'Extra '+i,description:'',sections:[],created_at:0})})()"""
async def nova(b,extra=0,**k):
    c=await b.new_context(**k); await c.add_init_script("document.addEventListener('DOMContentLoaded',()=>document.getElementById('pularAbertura').click())")
    await c.route('**/lib/supabase.js',lambda r:r.fulfill(body=open(AQUI+'/banco-falso.js',encoding='utf-8').read()+MUSICA.replace('EXTRA',str(extra)),content_type='text/javascript; charset=utf-8'))
    p=await c.new_page(); p.er=[]; p.on('pageerror',lambda e:p.er.append(str(e))); await p.goto('http://127.0.0.1:8123/'); await p.wait_for_selector('.songcard'); await p.wait_for_timeout(2600); return p
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); cel=dict(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
        p=await nova(b,**cel)
        ok(not await p.is_visible('#searchInput') and await p.locator('[data-voz]').count()==0,'poucas músicas: sem busca e sem botões de nomes')
        q=await p.inner_text('[data-song=r1] .quem'); ok(q=='Stefane, João Vítor, Arthur, Sofia','cada pessoa aparece uma vez só: '+q)
        foto=lambda:p.evaluate("(()=>{const c=document.querySelector('.duna');return c.toDataURL()})()")
        a=await foto(); await p.wait_for_timeout(500); ok(a!=await foto(),'a areia está andando'); await p.screenshot(path='/tmp/n1.png')
        await p.evaluate("document.querySelector('.sectionhead').scrollIntoView()"); await p.wait_for_timeout(300); await p.screenshot(path='/tmp/n2.png')
        await p.evaluate("scrollTo(0,9999)"); await p.wait_for_timeout(400); a=await foto(); await p.wait_for_timeout(400); ok(a==await foto(),'fora da tela a areia para (não gasta bateria)')
        await p.click('[data-song=r1]'); await p.wait_for_timeout(2600); await p.screenshot(path='/tmp/n3.png')
        t=[' | '.join(x.split('\n')[1:]) for x in await p.locator('.deixa').all_inner_texts()]; [print('     ',i+1,x) for i,x in enumerate(t)]
        g=await p.locator('.deixa strong').all_inner_texts()
        ok(g==['Stefane começa','Todos entram','Agora só Stefane e João Vítor','Arthur entra','Sofia e Stefane entram','Sofia e Stefane continuam','João Vítor entra','Sem voz marcada','Todos entram'],'as frases dizem quem entra')
        ok('Cantando: Stefane, João Vítor e Arthur' in t[3],'"Arthur entra" se junta a quem já cantava'); ok('Sofia e Stefane param' in t[6] or 'Stefane e Sofia param' in t[6],'diz quem para')
        ok(await p.locator('.linha:not(.numeros)').count()==5,'mapa com 4 pessoas + Todos'); ok('.entra' and await p.locator('#trecho3 .deixa.entra').count()==1,'entrada em destaque')
        await p.click('[data-ir="3"]'); await p.wait_for_timeout(1200); fx=await p.inner_text('#faixaAgora'); ok('Agora' in fx and 'Arthur' in fx and 'Stefane entra' in fx,'faixa do topo: '+fx.replace('\n',' ')); await p.screenshot(path='/tmp/n4.png')
        await p.click('#faixaAgora button'); await p.wait_for_timeout(1200); ok('continuam' in await p.inner_text('#faixaAgora'),'tocar em Depois vai para o próximo trecho')
        await p.evaluate("scrollTo(0,0)"); await p.wait_for_timeout(500); ok(not await p.is_visible('#faixaAgora'),'no alto da página a faixa some')
        await p.click('[data-eu="joao vitor"]'); await p.wait_for_timeout(200); g=await p.locator('.deixa strong').all_inner_texts(); ok(g[2]=='Agora só você e Stefane' and g[6]=='Você entra','com o seu nome escolhido: '+g[2]+' / '+g[6]); ok(await p.locator('.mapsection.meu').count()==5,'destaca os trechos da pessoa, inclusive Todos: '+str(await p.locator('.mapsection.meu').count()))
        await p.evaluate("trecho6.scrollIntoView()"); await p.wait_for_timeout(500); await p.screenshot(path='/tmp/n5.png')
        ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),'não rola para o lado'); ok(await p.evaluate("LOG.length")==0,'nada é gravado no banco')
        # trocar o aviso à mão
        await p.click('[data-editar="3"]'); await p.wait_for_timeout(300); await p.screenshot(path='/tmp/n6.png'); ok(await p.get_attribute('[data-aviso="3"]','placeholder')=='Arthur entra' and await p.input_value('[data-aviso="3"]')=='','o campo mostra o texto automático em cinza')
        await p.fill('[data-singers="3"]','Davi entra'); ok(await p.get_attribute('[data-aviso="3"]','placeholder')=='Davi entra','mudou quem canta, muda a sugestão'); await p.fill('[data-singers="3"]','Arthur entra')
        await p.fill('[data-aviso="3"]','Arthur chega <b>baixinho</b>'); await p.fill('[data-apoio="3"]','Violão para'); await p.fill('[data-aviso="4"]','-'); await p.fill('[data-apoio="4"]','-'); await p.click('#saveSongBtn'); await p.wait_for_timeout(500)
        x=await p.inner_text('#trecho3 .deixatxt'); ok('Arthur chega <b>baixinho</b>' in x and 'Violão para' in x and 'Cantando' not in x,'aviso escrito à mão aparece'); ok((await p.inner_text('#trecho4 .deixatxt')).strip()=='','traço esconde o aviso')
        l=await p.evaluate("LOG.at(-1)[2].sections"); ok(l[3]['aviso'].startswith('Arthur chega') and 'aviso' not in l[0] and l[3]['singers']==[{'name':'Arthur entra','top':False}],'salva no banco junto do trecho, sem mexer no resto')
        await p.click('[data-editar="3"]'); await p.fill('[data-aviso="3"]',''); await p.fill('[data-apoio="3"]',''); await p.click('#saveSongBtn'); await p.wait_for_timeout(400); ok('aviso' not in await p.evaluate("LOG.at(-1)[2].sections[3]") and 'Arthur entra' in await p.inner_text('#trecho3 .deixatxt'),'apagou o texto: volta ao automático')
        await p.click('#perguntarMapa'); await p.click('#maestroIdeias button >> nth=0'); await p.wait_for_timeout(1500); s=open('/tmp/pedido.json').read(); ok('Joao' not in s and 'Arthur entra' not in s,'Maestro recebe os nomes organizados'); ok(not p.er,'sem erro '+str(p.er[:2]))
        d=await nova(b,8,viewport={'width':1280,'height':800}); ok(await d.is_visible('#searchInput'),'com 10 ou mais músicas a busca volta'); await d.fill('#searchInput','deserto'); ok(await d.locator('.songcard').count()==1,'busca também acha pela letra'); await d.fill('#searchInput','joao vitor'); ok(await d.locator('.songcard').count()==2,'busca por nome sem acento'); await d.fill('#searchInput',''); await d.screenshot(path='/tmp/d1.png'); await d.evaluate("document.querySelector('.toolbar').scrollIntoView()"); await d.wait_for_timeout(300); await d.screenshot(path='/tmp/d2.png'); await d.click('[data-song=r1]'); await d.wait_for_timeout(2600); await d.screenshot(path='/tmp/d3.png',full_page=True); ok(not d.er,'computador sem erro '+str(d.er[:2]))
        r=await nova(b,reduced_motion='reduce',**cel); foto=lambda:r.evaluate("document.querySelector('.duna').toDataURL()"); a=await foto(); await r.wait_for_timeout(700); ok(a!=await foto(),'com "reduzir movimento" a areia anda devagar')
        await b.close(); print(f); sys.exit(1 if f[1] else 0)
asyncio.run(main())
