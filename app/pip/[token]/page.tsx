import { notFound } from 'next/navigation';
import { voiceByToken } from '@/lib/voice';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'A message from Pip', robots: { index: false, follow: false } };

// The page a voice-message QR code or link opens: Pip's recording for one child.
// Shows only the child's first name. The token in the address is the only key.
export default async function PipVoicePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const v = await voiceByToken(token);
  if (!v) notFound();
  const css = `
    @font-face { font-family: 'Cormorant'; src: url('/fonts/Cormorant-700.ttf'); font-weight: 700; }
    @font-face { font-family: 'Lora'; src: url('/fonts/Lora-400.ttf'); }
    @font-face { font-family: 'Lora'; src: url('/fonts/Lora-400-italic.ttf'); font-style: italic; }
    @font-face { font-family: 'Parisienne'; src: url('/fonts/Parisienne-400.ttf'); }
    body { margin: 0; background: #F7F3ED; color: #493127; font-family: 'Lora', Georgia, serif; }
    .card { max-width: 520px; margin: 32px auto; padding: 32px 24px 28px; background: #FBF7EF; border: 1px solid #BE9E62; outline: 1px solid #DACAA6; outline-offset: -6px; text-align: center; }
    .card img.logo { width: 150px; height: auto; }
    .eyebrow { font-family: 'Cormorant', Georgia, serif; letter-spacing: .18em; font-size: 12px; color: #735944; margin: 18px 0 6px; }
    h1 { font-family: 'Cormorant', Georgia, serif; font-weight: 700; font-size: 40px; line-height: 1.1; margin: 4px 0 2px; }
    .for { font-style: italic; color: #735944; margin: 0 0 22px; }
    audio { width: 100%; margin: 6px 0 18px; }
    .note { font-size: 14px; line-height: 1.6; margin: 0 0 18px; }
    .sign { font-family: 'Parisienne', cursive; font-size: 40px; margin: 0; }
    .small { font-size: 12px; color: #7A5E52; margin-top: 18px; }
    img.scene { width: 100%; height: auto; margin-top: 20px; border: 1px solid #AF945F; }
  `;
  return (
    <main>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="card">
        <img className="logo" src="/brand/logo.png" alt="Little Letters Club" />
        <p className="eyebrow">A SPECIAL DELIVERY FROM LANTERN POINT</p>
        <h1>A message from Pip</h1>
        <p className="for">{v.first_name ? `for ${v.first_name}` : 'for you'}</p>
        <audio controls preload="metadata" src={`/api/public/voice/${token}`} />
        <p className="note">Press play, turn the sound up, and listen closely. Pip has something very important to tell you.</p>
        <p className="sign">Pip</p>
        <img className="scene" src="/brand/certificate-scene.jpg" alt="Pip the Postbunny sending letters into the sky" />
        <p className="small">Little Letters Club · Questions? Email pip@littlelettersclub.com.au</p>
      </div>
    </main>
  );
}
