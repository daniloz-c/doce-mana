// Usage: node backend/test-api.js [https://doce-mana.vercel.app]
// Health checks the server configuration; products also checks persistence.
async function main() {
  const base = new URL(process.argv[2] || 'http://localhost:3001');
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
    throw new Error('Informe uma URL HTTP(S) sem credenciais.');
  }
  for (const [path, field] of [
    ['/api/health', null],
    ['/api/products', 'products'],
    ['/api/products/categories', 'categories']
  ]) {
    try {
      const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(15000) });
      if (!(response.headers.get('content-type') || '').includes('application/json')) {
        throw new Error(`HTTP ${response.status}: resposta não JSON; confira o roteamento da API.`);
      }
      const body = await response.json();
      if (!response.ok || body.success !== true || (field && !Array.isArray(body[field]))) {
        throw new Error(`HTTP ${response.status}: resposta da API inválida ou indisponível; consulte os Runtime Logs da Vercel.`);
      }
      console.log(`${path}: HTTP ${response.status} OK${field ? ` (${body[field].length} ${field})` : ''}`);
    } catch (error) {
      console.error(`${path}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
