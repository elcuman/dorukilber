// Ürün sayfasından ana fotoğrafı bulur ve o fotoğrafa yönlendirir.
// Kullanım: <img src="/api/og?url=https://...urun-sayfasi">
// Vercel CDN sonucu 1 gün önbellekte tutar.
const BAD = /(logo|favicon|icon|sprite|placeholder|banner|default|kare_logo)/i;

function abs(u, base) { try { return new URL(u.replace(/&amp;/g, "&"), base).toString(); } catch (e) { return null; } }

function pick(html, base) {
  const cands = [];
  const meta = (prop) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*>`, "ig");
    let m; while ((m = re.exec(html))) { const c = m[0].match(/content=["']([^"']+)["']/i); if (c) cands.push(c[1]); }
  };
  meta("og:image"); meta("og:image:secure_url"); meta("twitter:image");
  // JSON-LD "image"
  const ld = html.match(/"image"\s*:\s*\[?\s*"([^"]+)"/i); if (ld) cands.push(ld[1]);
  const ld2 = html.match(/"image"\s*:\s*\{[^}]*"url"\s*:\s*"([^"]+)"/i); if (ld2) cands.push(ld2[1]);
  // Sayfadaki ürün görselleri
  const imgRe = /<img[^>]+(?:data-src|data-original|src)=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/ig;
  let m; while ((m = imgRe.exec(html))) { if (/(urun|product|uploads|media|cdn|images)/i.test(m[1])) cands.push(m[1]); }
  for (const c of cands) {
    const u = abs(c, base);
    if (u && /^https?:/.test(u) && !BAD.test(u) && !/Array$/.test(u)) {
      return u.replace(/mnpadding\/\d+\/\d+\//, "mnpadding/1020/1360/");
    }
  }
  return null;
}

module.exports = async function handler(req, res) {
  const url = (req.query && req.query.url) || "";
  if (!/^https?:\/\//i.test(url)) { res.status(400).send("url gerekli"); return; }
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url, {
      signal: ctrl.signal, redirect: "follow",
      headers: {
        "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "accept": "text/html,application/xhtml+xml", "accept-language": "tr-TR,tr;q=0.9"
      }
    });
    clearTimeout(t);
    const html = (await r.text()).slice(0, 1500000);
    const img = pick(html, r.url || url);
    if (req.query.debug) { res.setHeader("Cache-Control", "no-store"); res.status(200).json({ status: r.status, final: r.url, len: html.length, title: (html.match(/<title[^>]*>([^<]*)/i) || [])[1], img, head: html.slice(0, 600) }); return; }
    if (!img) { res.setHeader("Cache-Control", "public, s-maxage=3600"); res.status(404).send("görsel yok"); return; }
    res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    res.redirect(302, img);
  } catch (e) {
    res.setHeader("Cache-Control", "public, s-maxage=600");
    res.status(502).send("alınamadı");
  }
}
;
