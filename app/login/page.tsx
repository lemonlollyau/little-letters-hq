export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="login">
      <img src="/brand/logo.png" alt="Little Letters Club" style={{ width: 150 }} />
      <h1 style={{ marginTop: 14 }}>HQ sign in</h1>
      {sp.error === 'setup' && <p className="err">Set ADMIN_PASSWORD in Vercel environment variables first.</p>}
      {sp.error === '1' && <p className="err">That password isn’t right.</p>}
      <form method="post" action="/api/auth/login">
        <input type="hidden" name="next" value={sp.next || '/'} />
        <label className="f">Password</label>
        <input type="password" name="password" autoFocus required />
        <p><button className="btn" type="submit">Sign in</button></p>
      </form>
    </div>
  );
}
