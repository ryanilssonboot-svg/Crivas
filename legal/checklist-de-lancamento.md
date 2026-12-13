# Checklist de lançamento (Brasil)

## Negócio
- [ ] Pesquisar a marca no INPI e o domínio no Registro.br; depositar a marca (classes de software/serviços online)
- [ ] Abrir CNPJ com contador (MEI só se o CNAE for permitido e o faturamento couber no teto; senão ME/Simples)
- [ ] Definir CNAE, enquadramento e emissão de NFS-e; ISS do município
- [ ] Registrar o programa no INPI (opcional, mas útil como prova de autoria)
- [ ] Contratos de cessão com qualquer pessoa que colabore no código ou na arte

## Jurídico
- [ ] Termos de Uso, Política de Privacidade e Política de Reembolso revisados por advogado
- [ ] Definir público (18+ ou adolescentes com responsável) e adequar ao ECA Digital
- [ ] Canal para direitos do titular (LGPD) e plano de resposta a incidentes
- [ ] Botão/fluxo de cancelamento tão fácil quanto assinar; aviso de renovação
- [ ] Se vender no exterior: GDPR e impostos de serviços digitais (considerar merchant of record)

## Técnico / segurança
- [x] Escape de HTML e validação de projetos importados (feito)
- [x] CSP no `index.html` (feito)
- [ ] Publicar com HTTPS e cabeçalhos de `deploy/`
- [ ] Login com provedor pronto (Clerk, Supabase Auth, Firebase Auth…)
- [ ] Pagamento com checkout hospedado (Stripe, Mercado Pago, Asaas, Pagar.me…) — nunca manipular cartão
- [ ] Verificação de licença/assinatura NO SERVIDOR; funções pagas dependentes do servidor
- [ ] 2FA em GitHub, domínio, hospedagem e gateway; segredos fora do repositório
- [ ] Monitoramento de erros e backups; security.txt publicado
- [ ] Testes em Chrome, Edge, Firefox, Safari e celular (exportação MP4 varia por navegador)

## Lançamento
- [ ] Beta fechado com poucos usuários
- [ ] Página de preços clara (valor em reais, renovação, cancelamento)
- [ ] Suporte em português com prazo de resposta
