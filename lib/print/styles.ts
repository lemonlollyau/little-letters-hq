// Print CSS. Sizes are in mm so pages print at true size (100% scale, no margins).
// Brand: espresso #493127, gold #D1AE68 (ornament only), gold ink #7E6129 (text), cream #F7F3ED.
// Fonts: Cormorant (headings), Lora (body), Caveat (handwriting), Parisienne (script names),
// Special Elite (typewriter, journal place lines and code glyphs).

export const FONT_FACES = `
@font-face{font-family:Lora;src:url(/fonts/Lora-400.ttf) format("truetype");font-weight:400}
@font-face{font-family:Lora;src:url(/fonts/Lora-600.ttf) format("truetype");font-weight:600}
@font-face{font-family:Cormorant;src:url(/fonts/Cormorant-700.ttf) format("truetype");font-weight:700}
@font-face{font-family:Caveat;src:url(/fonts/Caveat-500.ttf) format("truetype");font-weight:500}
@font-face{font-family:Caveat;src:url(/fonts/Caveat-600.ttf) format("truetype");font-weight:600}
@font-face{font-family:Parisienne;src:url(/fonts/Parisienne-400.ttf) format("truetype");font-weight:400}
@font-face{font-family:Special;src:url(/fonts/Special-400.ttf) format("truetype");font-weight:400}
`;

export const PRINT_CSS = `
:root{--dark:#493127;--esp:#4A3527;--gold:#D1AE68;--gi:#7E6129;--cream:#F7F3ED;--sage:#A8AD93;--rose:#D9B0A2}
*{box-sizing:border-box}
body{margin:0;color:var(--dark);font:12pt/1.4 Lora,serif;background:#e8e3dc}
.paper{position:relative;display:block;background:#fff;overflow:hidden;break-after:page;flex:none;margin:0 auto}
.paper:last-child{break-after:auto}
.sheet{position:relative;overflow:hidden;flex:none;background:#fffcf6;color:var(--dark);font-family:Lora,serif}
.sheet img{object-fit:contain}
.framed:before,.framed:after{position:absolute;content:"";pointer-events:none}
.framed:before{inset:8mm;border:.32mm solid var(--gold)}
.framed:after{inset:9.5mm;border:.16mm solid #d6be92}
.h{font-family:Cormorant,serif;line-height:1.02;font-weight:700}
.call{font-family:Parisienne,cursive;color:var(--gi);line-height:1.1}
.cap{font-family:Cormorant,serif;font-size:11pt;font-weight:700;line-height:1.2;letter-spacing:.36mm;color:var(--gi);text-align:center}
.hand{font-family:Caveat,cursive;font-weight:500;line-height:1.08}
.sprig{position:absolute;width:34mm;height:20.4mm;z-index:1}
.a4{width:210mm;height:297mm}

/* Letters (Christmas + monthly) */
.letter{padding:17mm 26mm 12mm;background:radial-gradient(ellipse at center,#fffdf9 50%,#f7f1e6 105%)}
.letter .crest{display:block;width:29mm;height:29mm;margin:0 auto 2.9mm}
.letter .cap{font-size:12pt;letter-spacing:.53mm;margin-top:3mm}
.letter .date{font:500 19pt/1.1 Caveat;transform:rotate(-2deg);text-align:right;margin:6mm 0 3mm}
.letter p{margin:0 0 5mm;line-height:1.58;font-size:12pt}
.letter .greeting{font-family:Cormorant;font-weight:700;font-size:19pt;line-height:1.04;margin:0 0 5.5mm}
.letter .sign{display:flex;align-items:center;margin:0 0 5mm;gap:3.5mm;color:#61452d;font-size:21pt}
.sign img{width:9mm;height:9mm;transform:rotate(14deg)}
.letter .ps{max-width:119mm;font-size:16pt;line-height:1.21}
.letter .santa{position:absolute;width:39mm;height:59mm;right:14mm;bottom:13mm}
.letter .lighthouse{position:absolute;width:58mm;height:38mm;right:12mm;bottom:12mm;opacity:.95}
.letter .sprig.a{left:13mm;top:13mm;transform:scaleY(-1)}
.letter .sprig.b{right:13mm;top:13mm;transform:scale(-1)}
.letter .footer{position:absolute;left:26mm;bottom:15mm;width:54mm;opacity:.74}
.letter .footer img{display:block;width:34mm}
.letter .footer:before{display:block;content:"";width:100%;border-top:.18mm solid var(--gold);margin-bottom:2.8mm}
.letter .compassmark{position:absolute;width:6.6mm;height:6.6mm;left:50%;margin-left:-3.3mm;bottom:11mm;opacity:.6}

/* Pip's letter for the grown-ups (A4 cover letter). Sizes inside .body are in em so the fit script can shrink them together. */
.parent{padding:15mm 22mm 12mm;background:radial-gradient(ellipse at center,#fffdf9 55%,#f7f1e6 110%)}
.parent .band{display:flex;align-items:center;justify-content:center;gap:4.5mm;padding-bottom:3mm;border-bottom:.26mm solid var(--gold)}
.parent .band .crest{width:17mm;height:17mm;flex:none}
.parent .band .call{font-size:27pt;line-height:1}
.parent .band .cap{text-align:left;font-size:10.2pt;letter-spacing:.42mm;margin-top:1.2mm;text-transform:uppercase}
.parent .kicker{font:700 10.5pt/1 Cormorant;letter-spacing:.5mm;text-transform:uppercase;color:var(--gi);text-align:right;margin:3.2mm 0 4.6mm}
.parent .body{font-size:11.5pt}
.parent .body p{margin:0 0 .72em;line-height:1.5;font-size:1em}
.parent .body p.greeting{font-family:Cormorant;font-weight:700;font-size:1.55em;line-height:1.1;margin-bottom:.55em}
.parent .body p.lead{margin-top:.9em}
.parent .qtitle,.parent .ctitle{font:600 1.45em/1.05 Caveat;color:#61452d;margin:.15em 0 .35em}
.parent .questions{list-style:none;margin:0 0 .95em;padding:0}
.parent .questions li{display:flex;gap:2.6mm;align-items:flex-start;margin:0 0 .5em;line-height:1.4}
.parent .questions b{display:flex;background:#e9dfcc;width:1.55em;height:1.55em;border-radius:50%;align-items:center;justify-content:center;flex:none;font:700 1em/1 Cormorant;margin-top:-.05em}
.parent .corner{background:#f6efe2;border:.25mm dashed #b39a74;border-radius:2mm;padding:.75em 1.05em .5em;margin:0 0 .95em}
.parent .corner ul{margin:0 0 .5em;padding-left:1.15em}
.parent .corner li{margin:0 0 .32em;line-height:1.42;font-size:.95em}
.parent .corner li::marker{color:var(--gi)}
.parent .body .corner p{font-size:.95em;line-height:1.42;margin-bottom:.45em}
.parent .corner .keep b{font-weight:600;color:#61452d}
.parent .signoff{margin-top:.6em;color:#61452d}
.parent .signoff .hand{font-size:1.7em;line-height:1.05}
.parent .signoff .pipname{display:flex;align-items:center;gap:2.5mm;font-size:2.1em}
.parent .signoff .pipname img{width:8mm;height:8mm;transform:rotate(14deg)}
.parent .signoff .title{font:700 .82em/1.3 Cormorant;letter-spacing:.35mm;text-transform:uppercase;color:var(--gi);margin-top:.5mm}
.parent .signoff .contact{font-size:.82em;color:#7a5e52}
.parent .ps{font-size:1.45em;margin-top:.55em;max-width:140mm}
.parent .activity{border-left:.6mm solid var(--gold);padding:.1em 0 .1em 1em;margin:0 0 1em}
.parent .body .activity p{margin:0}
.parent .pip{float:right;width:40mm;height:52mm;margin:-2mm 4mm 0 4mm;object-fit:contain}
.parent .end{clear:both}
.parent .compassmark{position:absolute;width:6.6mm;height:6.6mm;right:14mm;bottom:12mm;opacity:.6}

svg text{font-variant-numeric:lining-nums}
/* Great Map chart (A3) and map pieces (4 per A4 landscape) */
.chartpage{background:#fff}
.chartpage svg.chart{display:block}
.piecepage{background:#fff;position:relative}
.piecepage .piece{position:absolute;line-height:0}
.piecepage .piece svg{display:block}
.piecepage .crops{position:absolute}

/* Explorer Passport: two 7 × 4.5 in spreads per A4 side, printed both sides */
.passpage .spread{position:absolute;line-height:0}
.passpage .spread svg{display:block}
.passpage .crops{position:absolute}

/* Envelope stickers: three envelope sets per A4 sticker sheet, each in a 99 mm band */
.stickpage{width:210mm;height:297mm;background:#fff}
.stickpage .kit{position:relative;width:210mm;height:99mm}
.stickpage .kit+.kit{border-top:.15mm dashed #c9bba5}
.stickpage .stk{position:absolute;display:block;overflow:visible}
.stickpage .lab{position:absolute;font:700 7pt/1 Cormorant;letter-spacing:.3mm;text-transform:uppercase;color:#a99a86;white-space:nowrap}
.stickpage .lab.who{font:8pt/1 Lora;letter-spacing:0;text-transform:none;color:#8a7a66}

/* Finch's journal pages */
.journal{background:radial-gradient(ellipse at 43% 46%,#fffdf7 22%,#faf5e9 67%,#ecdfc7 110%);padding:16mm 21.5mm 15mm;box-shadow:inset 0 0 8mm #a7773022}
.journal .age{position:absolute;inset:0;opacity:.135;background-image:url(/brand/paper-texture.jpg);background-size:57mm;pointer-events:none;mix-blend-mode:multiply}
.journal .ring{position:absolute;width:54mm;height:53mm;top:6mm;right:9mm;border:.42mm solid #a5753730;box-shadow:inset .5mm -.4mm 1mm #bf874525,0 .2mm .75mm #d5aa733d;border-radius:48% 51% 50% 48%;transform:rotate(-15deg);mask-image:conic-gradient(#000,transparent 17%,#000 27%,#000 83%,transparent 90%,#000)}
.journal .head{height:43mm;width:100%;position:relative;display:flex;justify-content:center;flex-direction:column;margin-bottom:6.7mm;border-bottom:.26mm solid #bdaa88}
.journal .head .call{font-size:18pt}
.journal .head .h{font-size:25pt;margin:1.1mm 0 2.4mm;letter-spacing:-.22mm}
.journal .head .chapter{font:700 12pt/1 Cormorant;letter-spacing:.5mm;color:var(--gi);text-transform:uppercase;margin-bottom:1.5mm}
.journal .place{font-family:Special;font-size:10.6pt;letter-spacing:.06mm}
.journal .tower{position:absolute;right:-6mm;bottom:1.4mm;width:63mm;height:42mm}
.journal p{font-size:12pt;line-height:1.48;margin:0 0 3.8mm}
.journal.dense p{line-height:1.4;margin-bottom:3mm;font-size:11.6pt}
.journal .text{position:relative}
.journal .wheel{float:right;width:46mm;height:34mm;margin:0 -5mm 1mm 3mm;transform:rotate(8deg)}
.journal .signed{font-size:20pt;margin-top:2.8mm}
.journal .mark{position:absolute;width:6.6mm;height:6.6mm;right:10.5mm;bottom:9.5mm;opacity:.77}
.journal .edge{position:absolute;top:10mm;bottom:10mm;left:10mm;border-left:.2mm solid #cdaa8177}

/* A5 puzzle sheets, 2 per A4 landscape */
.puzzle{width:148mm;height:210mm;padding:8mm 10mm 0;background:#fffdf9}
.puzzle>.frame{position:absolute;inset:4mm 4mm 34mm;border:.27mm solid #ceb57b;pointer-events:none}
.puzzle .h{font-size:21pt;text-align:center;letter-spacing:-.15mm;margin:2mm 0 3.2mm}
.puzzle .sub{font:700 14pt/1.1 Cormorant;text-align:center;color:var(--gi);margin-bottom:3.4mm}
.puzzle .intro{font-size:11.5pt;line-height:1.35;margin:0 2mm 3mm;text-align:center}
.puzzle .step{display:flex;gap:2.5mm;align-items:flex-start;margin-top:1.85mm;font-size:12pt;line-height:1.23}
.step b{display:flex;background:#e9dfcc;width:6mm;height:6mm;border-radius:50%;text-align:center;align-items:center;justify-content:center;flex:none;font:700 12pt/1 Cormorant}
.puzzle .messages{margin-top:6mm}
.message{margin-bottom:6mm}
.message .label{display:flex;gap:3mm;justify-content:center;align-items:center;margin:0 0 2mm;text-transform:uppercase;font-size:10.4pt;line-height:1.1}
.message .label:after,.message .label:before{content:"";width:38mm;border-top:.18mm solid #d9c596}
.cipherrow{display:flex;justify-content:center;align-items:flex-start;gap:5mm;margin:2mm auto 0;flex-wrap:wrap}
.word{display:flex}
.glyph{display:flex;width:7.65mm;flex-direction:column;text-align:center;font:14pt/1.12 Special;padding:.45mm .24mm .15mm}
.glyph i{background:#fff;display:block;height:8.1mm;border:.22mm solid #af926b;margin-top:.3mm;border-radius:.65mm}
.glyph.num{width:13.5mm;font-size:13pt}
.glyph.num i{height:12mm}
.puzzle .numanswers .cipherrow{gap:9mm;margin-top:5mm}
.numcode{font:15pt/1.5 Special;text-align:center;letter-spacing:.4mm;margin:2mm 0 4mm;color:#3b2a20}
.bonus{font:12pt/1.21 Lora;position:absolute;bottom:39mm;left:10mm;right:10mm;text-align:center}
.bonus b{display:block;font:700 14pt/1.08 Cormorant;color:var(--gi);margin-bottom:1.3mm}
.hint{position:absolute;bottom:0;left:0;right:0;height:30mm;border-top:.27mm dashed #8d7662;background:#f3ecdf;padding:4mm 10mm 2mm;font:12pt/1.25 Lora;text-align:center}
.hint b{display:block;font:600 15pt/1.1 Caveat;margin-bottom:1.5mm}
.pair{width:297mm;height:210mm;display:flex;justify-content:space-between;align-items:flex-start;position:relative}
.pair:before{content:"";position:absolute;border-left:.12mm dashed #ad9e88;left:148mm;top:0;bottom:0;z-index:4}
.pair:after{content:"";position:absolute;border-left:.12mm dashed #ad9e88;left:149mm;top:0;bottom:0;z-index:3}

/* A6 cards, 4 per A4 landscape (invitations, postcards) */
.cards{width:297mm;height:210mm;display:grid;grid-template-columns:148mm 148mm;grid-template-rows:105mm 105mm;column-gap:1mm;position:relative}
.cards:before,.cards:after{content:"";pointer-events:none;position:absolute;z-index:3;border-left:.12mm dashed #ad9e88;top:0;bottom:0}
.cards:before{left:148mm;box-shadow:1mm 0 0 #ac9980}
.cards:after{left:0;right:0;bottom:auto;top:105mm;border-left:0;border-top:.12mm dashed #ad9e88}
.card{width:148mm;height:105mm;position:relative;display:flex;justify-content:center;align-items:center;flex-direction:column;background:radial-gradient(ellipse at 50% 50%,#fffcf6 43%,#f7efdf 110%)}
.card.framed:before{inset:5mm;border-radius:2mm;border-width:.39mm}
.card.framed:after{inset:6.7mm;border-radius:1mm}
.front .call{font-size:26pt;margin-bottom:2.8mm}
.front .crest{width:41mm;height:41mm}
.front .cap{font-size:17pt;color:var(--esp);letter-spacing:1.15mm;margin-top:4mm}
.card .sprig{width:23mm;height:15mm}
.tl{top:8.5mm;left:9mm;transform:scaleY(-1)}
.br{bottom:8.5mm;right:9mm;transform:scaleX(-1)}
.back{text-align:center;font-size:12pt;padding:10.4mm 11mm}
.back .name{display:block;font:700 22pt/1.08 Cormorant;margin:1.1mm 0 1.7mm;color:#67452c;white-space:nowrap;overflow:hidden}
.back .signatures{font-size:14.5pt;line-height:1.11;margin-top:3.3mm;color:#5d4933}
.back .invite-text{width:100%;line-height:1.35}
.back .courage{margin-top:4.1mm}
.back .invite-crest{width:13mm;height:13mm;margin-bottom:2.7mm}
.back.qr{display:grid;grid-template-columns:84mm 38mm;gap:3.1mm;align-items:center}
.back .prompt{font:9.2pt/1.27 Lora;align-self:end;padding-bottom:3.5mm}
.prompt svg,.qr-empty{width:25mm;height:25mm;background:#fff;display:block;margin:0 auto 2.5mm}
.qr-empty{border:.2mm dashed #8a765f;display:grid;align-content:center;font:9pt/1.18 Cormorant;color:#7E6129}
.prompt small{font-size:8pt;display:block;margin-top:1.4mm}

/* Postcards */
.pc-front{background:linear-gradient(160deg,#f6e7d2 0%,#efd2ae 55%,#d9a876 100%);color:#4a2c1c}
.pc-front .kicker{font:28pt/1 Parisienne;color:#7a4a2b}
.pc-front .place{font:700 40pt/0.95 Cormorant;letter-spacing:1.2mm;text-transform:uppercase;margin:2mm 0 3mm;text-align:center}
.pc-front .sub{font:700 11pt/1.2 Cormorant;letter-spacing:.6mm;text-transform:uppercase;color:#6b3f24}
.pc-front .hills{position:absolute;left:0;right:0;bottom:0;height:24mm;background:radial-gradient(ellipse 60mm 18mm at 20% 100%,#b8643a 98%,transparent 100%),radial-gradient(ellipse 70mm 20mm at 75% 100%,#a4532e 98%,transparent 100%);opacity:.85}
.pc-front .sparkle{position:absolute;width:4mm;height:4mm;opacity:.8}
.pc-back{display:grid;grid-template-columns:1fr .3mm 56mm;gap:0 5mm;padding:8mm 8mm 7mm;align-items:stretch;text-align:left;justify-content:stretch}
.pc-back .msg{font:500 15pt/1.1 Caveat;color:#3c2a1f;overflow:hidden}
.pc-back .msg p{margin:0 0 1.6mm}
.pc-back .msg .sig{display:flex;gap:2mm;align-items:center;font-size:15pt;margin-top:1mm}
.pc-back .msg .sig img{width:6mm;height:6mm}
.pc-back .extras{font:9pt/1.25 Lora;margin-top:2mm;border-top:.18mm solid #d9c596;padding-top:1.5mm}
.pc-back .extras b{font:700 10pt Cormorant;color:var(--gi)}
.pc-back .rule{background:#cdb68c}
.pc-back .addr{display:flex;flex-direction:column;justify-content:flex-start}
.pc-back .stamp{align-self:flex-end;width:20mm;height:24mm;border:.25mm dashed #a58d6a;display:grid;place-content:center;font:8pt/1.2 Lora;color:#8a765f;text-align:center;margin-bottom:9mm}
.pc-back .addr .line{border-bottom:.2mm solid #cdb68c;min-height:7.2mm;font:11pt/1.2 Lora;padding-top:2.2mm;white-space:nowrap;overflow:hidden}
.pc-back .addr .line.recipient{font-weight:600}
.pc-back .addr .brandline{margin-top:auto;font:700 7.6pt Cormorant;letter-spacing:.35mm;color:var(--gi);text-transform:uppercase;text-align:right}

/* Codebreaker bookmarks, 4 per A4 portrait */
.bookmarks{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(4,50mm);column-gap:0;justify-content:center;padding-top:20mm;position:relative}
.bookmark{width:50mm;height:200mm;border:.15mm dashed #ad9e88;padding:7mm 5mm;display:flex;flex-direction:column;align-items:center;background:#fffcf6;position:relative}
.bookmark .crest{width:20mm;height:20mm}
.bookmark .t{font:700 15pt/1 Cormorant;text-align:center;margin:3mm 0 1mm}
.bookmark .s{font:700 7.5pt/1.2 Cormorant;letter-spacing:.35mm;color:var(--gi);text-transform:uppercase;text-align:center;margin-bottom:3mm}
.bookmark table{border-collapse:collapse;font:11pt/1 Special;width:36mm}
.bookmark td{border-bottom:.15mm solid #e2d3b4;padding:1.05mm 0;text-align:center;width:50%}
.bookmark td.n{color:var(--gi)}
.bookmark .tip{font:500 11pt/1.05 Caveat;text-align:center;margin-top:auto}

/* Membership cards, 10 per A4 (85 x 54 mm) */
.bizpage{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(2,85mm);grid-auto-rows:54mm;column-gap:10mm;row-gap:0;padding:13.5mm 15mm;justify-content:center}
.member{width:85mm;height:54mm;position:relative;background:#493127;color:#f7f0e2;display:grid;grid-template-columns:23mm 1fr;align-items:center;gap:3mm;padding:4mm 5mm;overflow:hidden;outline:.12mm dashed #ad9e88}
.member:before{content:"";position:absolute;inset:2.2mm;border:.25mm solid #D1AE68;border-radius:1.4mm;pointer-events:none}
.member img{width:23mm;height:23mm;filter:brightness(0) invert(.86) sepia(.5) saturate(2.2) hue-rotate(-8deg)}
.member .top{font:700 8pt/1.1 Cormorant;letter-spacing:.45mm;color:#D1AE68;text-transform:uppercase}
.member .who{font:400 19pt/1.15 Parisienne;margin:1.4mm 0 .6mm;white-space:nowrap;overflow:hidden}
.member .no{font:11pt/1 Special;letter-spacing:.3mm}
.member .foot{font:700 7pt/1 Cormorant;letter-spacing:.4mm;color:#cdb68c;text-transform:uppercase;margin-top:2mm}

/* Passport ID pages, A6, 4 per A4 portrait */
.a6page{width:210mm;height:297mm;display:grid;grid-template-columns:105mm 105mm;grid-template-rows:148.5mm 148.5mm;position:relative}
.a6page:before,.a6page:after{content:"";position:absolute;pointer-events:none;border:0 dashed #ad9e88}
.a6page:before{left:105mm;top:0;bottom:0;border-left-width:.12mm}
.a6page:after{top:148.5mm;left:0;right:0;border-top-width:.12mm}
.pid{padding:9mm 9mm 8mm;position:relative;display:flex;flex-direction:column;background:#fffcf6}
.pid .hdr{display:flex;gap:3mm;align-items:center;border-bottom:.25mm solid var(--gold);padding-bottom:2.5mm}
.pid .hdr img{width:14mm;height:14mm}
.pid .hdr .h{font-size:17pt}
.pid .hdr .cap{text-align:left;font-size:8pt;letter-spacing:.3mm}
.pid .photo{width:30mm;height:36mm;border:.25mm dashed #a58d6a;display:grid;place-content:center;text-align:center;font:9pt/1.2 Lora;color:#8a765f;margin:5mm auto 3mm}
.pid .field{display:flex;align-items:flex-end;gap:2mm;margin-top:2.6mm;font:700 9pt Cormorant;letter-spacing:.3mm;text-transform:uppercase;color:var(--gi)}
.pid .field span{flex:1;border-bottom:.2mm solid #cdb68c;font:400 13pt/1.1 Lora;text-transform:none;letter-spacing:0;color:var(--dark);padding-bottom:.6mm;min-height:6mm;white-space:nowrap;overflow:hidden}
.pid .field span.script{font:400 18pt/1 Parisienne}
.pid .oath{margin-top:auto;font:500 11pt/1.1 Caveat;text-align:center;color:#5d4933}

/* Labels */
.namelabel{width:100mm;height:40mm;background:#fcf6e9;display:flex;justify-content:center;align-items:center;flex-direction:column;border-radius:4.8mm;border:.32mm solid #D1AE68;position:relative;overflow:hidden}
.namelabel:before{content:"";position:absolute;inset:1.7mm;border:.18mm solid #D1AE68;border-radius:3.5mm}
.namelabel .call{width:90%;text-align:center;white-space:nowrap;font-size:26pt;line-height:1.2;color:var(--esp);margin:2.6mm 0 1.5mm;overflow:hidden}
.namelabel .cap{font-size:8.8pt;letter-spacing:.29mm}
.namelabel .micro{width:4.4mm;height:4.4mm;position:absolute;top:3.1mm;left:47.8mm}
.namepage{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(2,100mm);grid-auto-rows:40mm;gap:3mm 2mm;padding:8.5mm 4mm}
.mailpage{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(2,99.1mm);grid-auto-rows:38.1mm;column-gap:2.5mm;padding:15.15mm 4.65mm}
.address{width:99.1mm;height:38.1mm;display:flex;align-items:flex-start;justify-content:center;flex-direction:column;padding:3mm 5mm;color:#1e1915;font:12pt/1.38 Lora;background:white;overflow:hidden;overflow-wrap:anywhere}
.address .recipient{font-weight:600}
.ret{width:65mm;height:19mm;font:9.8pt/1.27 Lora;padding-left:3.5mm}
.ret b{font:700 12pt/1.15 Cormorant;letter-spacing:.1mm}
.returnpage{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(3,65mm);grid-auto-rows:19mm;padding:15.5mm 7.5mm}
.marksheet{width:210mm;height:297mm;display:grid;grid-template-columns:repeat(3,52mm);grid-auto-rows:52mm;gap:2mm;padding:14.5mm 25mm;justify-items:center;align-items:center}
.marksheet img{max-width:50mm;height:50mm}

@page{margin:0}
@media print{
  body,html{background:white!important;margin:0!important;padding:0!important}
  .noprint{display:none!important}
  #pages{padding:0!important;gap:0!important}
  .paper{box-shadow:none!important;margin:0!important;zoom:1!important}
  *{print-color-adjust:exact;-webkit-print-color-adjust:exact}
}
@media screen{
  #pages{display:grid;gap:18px;padding:18px;justify-items:center}
  .paper{box-shadow:0 3px 15px #3f332427}
  .toolbar{position:sticky;top:0;z-index:10;background:#fffdf8;border-bottom:1px solid #d8ceb9;padding:12px 18px;font:14px/1.45 system-ui;color:#493127;display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}
  .toolbar h1{font:700 22px/1.1 Cormorant,serif;margin:0 0 4px}
  .toolbar .meta{flex:1;min-width:260px}
  .toolbar .how{color:#6d5744;font-size:13px}
  .toolbar button{font:600 14px system-ui;background:#493127;color:#fff;border:0;border-radius:6px;padding:11px 18px;cursor:pointer}
  .toolbar button:disabled{opacity:.4;cursor:default}
  .toolbar a{color:#7E6129}
  .toolbar .warn{color:#913421;font-size:13px;margin-top:6px}
  .toolbar .ok{color:#35602f;font-size:13px;margin-top:6px}
}
`;
