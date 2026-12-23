const SLOTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

function config() {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_D1_DATABASE_ID: database, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!account || !database || !token) throw new Error('D1 is not configured');
  return { account, database, token };
}

async function query(sql, params = []) {
  const { account, database, token } = config();
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${database}/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const body = await response.json();
  if (!response.ok || !body.success) throw new Error('Cloudflare D1 request failed');
  return body.result?.[0]?.results || [];
}

function send(res, status, body) {
  res.status(status).setHeader('Cache-Control', 'no-store').json(body);
}

export default async function handler(req, res) {
  try {
    await query('CREATE TABLE IF NOT EXISTS documents (slot TEXT PRIMARY KEY, content TEXT NOT NULL DEFAULT \'\', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    if (req.method === 'GET') {
      const rows = await query('SELECT slot, content FROM documents');
      const documents = Object.fromEntries(SLOTS.map(slot => [slot, '']));
      rows.forEach(row => { if (SLOTS.includes(row.slot)) documents[row.slot] = row.content; });
      return send(res, 200, { documents, empty: rows.length === 0 });
    }
    if (req.method === 'PUT') {
      const updates = req.body?.documents;
      if (!updates || typeof updates !== 'object' || Array.isArray(updates)) return send(res, 400, { error: 'Expected a documents object' });
      for (const [slot, content] of Object.entries(updates)) {
        if (!SLOTS.includes(slot) || typeof content !== 'string' || content.length > 1_000_000) return send(res, 400, { error: 'Invalid document entry' });
      }
      for (const [slot, content] of Object.entries(updates)) {
        await query('INSERT INTO documents (slot, content, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(slot) DO UPDATE SET content=excluded.content, updated_at=excluded.updated_at', [slot, content]);
      }
      return send(res, 200, { saved: Object.keys(updates).length });
    }
    res.setHeader('Allow', 'GET, PUT');
    return send(res, 405, { error: 'Method not allowed' });
  } catch (error) {
    console.error('Document API error:', error.message);
    return send(res, 503, { error: 'Document storage is unavailable. Check the server configuration.' });
  }
}

