async function testLive() {
  const url = 'https://caseopsescal-mgyhxzau.manus.space';
  const start = Date.now();
  try {
    const res = await fetch(url);
    const latency = Date.now() - start;
    const body = await res.text();
    console.log('ENDPOINT:', url);
    console.log('HTTP_STATUS:', res.status, res.statusText);
    console.log('LATENCY_MS:', latency);
    console.log('CONTENT_TYPE:', res.headers.get('content-type'));
    console.log('CACHE_CONTROL:', res.headers.get('cache-control'));
    console.log('HTML_BYTES:', Buffer.byteLength(body, 'utf-8'));
    const title = (body.match(/<title>(.*?)<\/title>/i) || [])[1];
    console.log('TITLE:', title);
    console.log('ROOT_DIV_EXISTS:', body.includes('id="root"'));
    
    // Check asset links in HTML
    const scripts = [...body.matchAll(/src="([^"]+)"/g)].map(m => m[1]);
    const stylesheets = [...body.matchAll(/href="([^"]+\.css)"/g)].map(m => m[1]);
    console.log('SCRIPTS_FOUND:', scripts);
    console.log('CSS_FOUND:', stylesheets);
    
    // Test fetching primary bundle script
    if (scripts.length > 0) {
      const scriptUrl = scripts[0].startsWith('http') ? scripts[0] : new URL(scripts[0], url).href;
      const sStart = Date.now();
      const sRes = await fetch(scriptUrl);
      console.log('ASSET_PROBE_URL:', scriptUrl);
      console.log('ASSET_HTTP_STATUS:', sRes.status);
      console.log('ASSET_LATENCY_MS:', Date.now() - sStart);
    }
  } catch (err) {
    console.error('PROBE_ERROR:', err.message);
  }
}

testLive();
