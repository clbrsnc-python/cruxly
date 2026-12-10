import { neon } from '@neondatabase/serverless';

interface CfEnv {
  DATABASE_URL?: string;
  APP_URL?: string;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
}

interface PagesContext {
  request: Request;
  env: CfEnv;
  params: { id?: string };
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const { request, env, params } = context;
  const assetRes = await env.ASSETS.fetch(new Request(new URL('/index.html', request.url)));
  let html = await assetRes.text();

  if (env.DATABASE_URL && params.id) {
    try {
      const sql = neon(env.DATABASE_URL);
      const rows = await sql`
        SELECT headline_en, summary_en->>'brief' AS brief
        FROM stories
        WHERE id = ${params.id}::uuid AND status = 'published' AND expires_at > NOW()
        LIMIT 1
      `;
      if (rows.length > 0) {
        const row = rows[0] as { headline_en: string; brief?: string };
        const safeTitle = `${row.headline_en} — Cruxly`.replace(/"/g, '&quot;');
        const safeDesc = (row.brief || 'Read deeper. Faster.').slice(0, 200).replace(/"/g, '&quot;');
        const origin = (env.APP_URL || new URL(request.url).origin).replace(/\/+$/, '');
        const ogBlock = `<title>${safeTitle}</title>
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${origin}/story/${params.id}" />
    <meta property="og:image" content="${origin}/assets/aistudio/cruxly_logo_c586d508.jpg" />`;
        html = html.replace('<title>Cruxly — Read deeper. Faster.</title>', ogBlock);
      }
    } catch {
      // Fall through to standard SPA HTML
    }
  }

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
