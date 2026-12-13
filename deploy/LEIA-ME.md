# Publicação segura do Crivas

1. **HTTPS é obrigatório.** Hospedagens como Cloudflare Pages, Netlify e Vercel já incluem certificado.
2. **Cabeçalhos:** Netlify/Cloudflare Pages → copie `_headers` para a raiz do site. Vercel → use `vercel.json`. Em outra hospedagem, configure os mesmos cabeçalhos no servidor.
   (O `index.html` já traz uma política CSP equivalente em `<meta>`, mas os cabeçalhos HTTP são mais fortes e cobrem `frame-ancestors`.)
3. **security.txt:** preencha `security.txt` e publique em `/.well-known/security.txt`.
4. **Antes de ligar login/pagamento:** a CSP acima bloqueia conexões externas (`connect-src 'self'`). Ao integrar um provedor
   (Stripe, Supabase, Clerk etc.), adicione SOMENTE o domínio dele em `connect-src`/`script-src`/`frame-src` — nunca use `*` nem `'unsafe-inline'` em scripts.
5. **Teste:** depois de publicar, rode o site em securityheaders.com e confira o cadeado HTTPS.
